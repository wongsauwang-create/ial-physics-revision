const Sims = {
  mount(host, kind) {
    const scenes = { hooke, suvat, graphs, vectors, body, newton, freefall, pair, carts, seesaw, energy, power, fluids, wire };
    return (scenes[kind] || hooke)(host);
  },
};

function stage(host, aria) {
  host.innerHTML = "";
  const wrap = document.createElement("div");
  wrap.className = "sim";
  const canvas = document.createElement("canvas");
  canvas.className = "sim-canvas";
  canvas.setAttribute("aria-label", aria);
  const readout = document.createElement("div");
  readout.className = "sim-readout";
  wrap.append(canvas, readout);
  host.append(wrap);
  const ctx = canvas.getContext("2d");
  let alive = true;
  function fit() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, rect.width || 640);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(340 * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return w;
  }
  const observer = new ResizeObserver(() => draw());
  observer.observe(canvas);
  let draw = () => {};
  function setDraw(fn) { draw = () => { if (alive) fn(fit()); }; }
  function lines(rows) {
    readout.replaceChildren();
    for (const row of rows) {
      const line = document.createElement("div");
      line.className = "step";
      const math = document.createElement("div");
      try {
        if (window.katex) katex.render(String(row.tex), math, { throwOnError: false, displayMode: false });
        else math.textContent = row.tex;
      } catch {
        math.textContent = row.tex;
      }
      const note = document.createElement("p");
      note.className = "step-note";
      note.textContent = row.note;
      line.append(math, note);
      readout.append(line);
    }
  }
  return {
    canvas, ctx, setDraw, lines, redraw() { draw(); },
    destroy() { alive = false; observer.disconnect(); },
  };
}

function hooke(host) {
  const ui = stage(host, "Drag the load to stretch the spring. The working updates beside the graph.");
  let k = 40;
  let x = 0.04;
  let drag = false;
  const limit = 0.08;
  ui.canvas.addEventListener("pointerdown", (event) => { drag = true; ui.canvas.setPointerCapture(event.pointerId); setX(event); });
  ui.canvas.addEventListener("pointermove", (event) => { if (drag) setX(event); });
  ui.canvas.addEventListener("pointerup", () => { drag = false; });
  function setX(event) {
    const rect = ui.canvas.getBoundingClientRect();
    const y = event.clientY - rect.top;
    x = Math.max(0, Math.min(0.12, (y - 150) / 900));
    ui.redraw();
  }
  ui.setDraw((w) => {
    const { ctx } = ui;
    ctx.clearRect(0, 0, w, 340);
    const force = k * Math.min(x, limit);
    const past = x > limit;
    const energy = past ? 0.5 * k * limit * limit + k * limit * (x - limit) : 0.5 * force * x;
    const top = 36;
    const natural = 110;
    const end = top + natural + x * 900;
    ctx.strokeStyle = "#8ea3b8";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(28, top);
    ctx.lineTo(w * 0.42, top);
    ctx.stroke();
    ctx.strokeStyle = past ? "#ff7a45" : "#3ee0c8";
    ctx.lineWidth = 2;
    const springX = w * 0.22;
    const steps = 24;
    ctx.beginPath();
    for (let i = 0; i <= steps; i += 1) {
      const y = top + ((end - top) * i) / steps;
      const side = i === 0 || i === steps ? 0 : i % 2 ? 1 : -1;
      const px = springX + side * 16;
      if (i === 0) ctx.moveTo(px, y);
      else ctx.lineTo(px, y);
    }
    ctx.stroke();
    ctx.fillStyle = "#243246";
    ctx.strokeStyle = "#f5c15a";
    ctx.lineWidth = 2;
    ctx.fillRect(springX - 32, end, 64, 36);
    ctx.strokeRect(springX - 32, end, 64, 36);
    ctx.fillStyle = "#e7eef6";
    ctx.font = "14px Literata, serif";
    ctx.textAlign = "center";
    ctx.fillText("drag", springX, end + 23);
    const plotL = w * 0.55;
    const plotB = 280;
    const plotT = 40;
    const plotR = w - 24;
    ctx.strokeStyle = "#93a4b8";
    ctx.beginPath();
    ctx.moveTo(plotL, plotT);
    ctx.lineTo(plotL, plotB);
    ctx.lineTo(plotR, plotB);
    ctx.stroke();
    const px = (metres) => plotL + (metres / 0.12) * (plotR - plotL);
    const py = (newtons) => plotB - (newtons / 6) * (plotB - plotT);
    ctx.fillStyle = "rgba(245,193,90,0.28)";
    ctx.beginPath();
    ctx.moveTo(px(0), py(0));
    ctx.lineTo(px(Math.min(x, limit)), py(0));
    ctx.lineTo(px(Math.min(x, limit)), py(k * Math.min(x, limit)));
    ctx.fill();
    ctx.strokeStyle = "#3ee0c8";
    ctx.beginPath();
    ctx.moveTo(px(0), py(0));
    ctx.lineTo(px(limit), py(k * limit));
    if (past) {
      ctx.stroke();
      ctx.strokeStyle = "#ff7a45";
      ctx.beginPath();
      ctx.moveTo(px(limit), py(k * limit));
      ctx.lineTo(px(x), py(k * limit));
    }
    ctx.stroke();
    ctx.fillStyle = "#f5c15a";
    ctx.beginPath();
    ctx.arc(px(x), py(past ? k * limit : force), 5, 0, Math.PI * 2);
    ctx.fill();
    const shown = Math.min(x, limit);
    ui.lines([
      { tex: "F = kx", note: past ? "Past the limit, k is no longer the whole story." : "The spring is still on the straight line." },
      { tex: `x = ${x.toFixed(3)}\\,\\mathrm{m}`, note: "This is only the extra length, from the unstretched end." },
      { tex: `F = ${k} \\times ${shown.toFixed(3)} = ${(k * shown).toFixed(2)}\\,\\mathrm{N}`, note: "Multiply stiffness by extension." },
      { tex: `E_{\\mathrm{el}} = ${energy.toFixed(3)}\\,\\mathrm{J}`, note: past ? "After the limit, add the rectangle as well as the triangle." : "The gold triangle is 1/2 F x." },
    ]);
  });
  ui.redraw();
  return ui;
}

function suvat(host) {
  const ui = stage(host, "Play the journey. The three equations update for the same motion.");
  let t = 0;
  let playing = false;
  const u = 0;
  const a = 1.4;
  const accelFor = 8;
  let timer = 0;
  ui.canvas.addEventListener("pointerdown", () => {
    playing = !playing;
    if (playing) timer = requestAnimationFrame(tick);
  });
  function tick(now) {
    if (!playing) return;
    t = Math.min(14, t + 0.016);
    if (t >= 14) playing = false;
    ui.redraw();
    if (playing) timer = requestAnimationFrame(tick);
  }
  ui.setDraw((w) => {
    const { ctx } = ui;
    ctx.clearRect(0, 0, w, 300);
    const v = t < accelFor ? u + a * t : u + a * accelFor;
    const s = t < accelFor ? u * t + 0.5 * a * t * t : u * accelFor + 0.5 * a * accelFor * accelFor + v * (t - accelFor);
    ctx.fillStyle = "#18222e";
    ctx.fillRect(0, 0, w, 300);
    ctx.strokeStyle = "#8ea3b8";
    ctx.beginPath();
    ctx.moveTo(20, 180);
    ctx.lineTo(w - 20, 180);
    ctx.stroke();
    const car = 30 + Math.min(w - 80, s * 4);
    ctx.fillStyle = "#243246";
    ctx.strokeStyle = "#3ee0c8";
    ctx.lineWidth = 2;
    ctx.fillRect(car, 146, 48, 34);
    ctx.strokeRect(car, 146, 48, 34);
    ctx.fillStyle = "#f5c15a";
    ctx.font = "14px Literata, serif";
    ctx.fillText(playing ? "click to pause" : "click to play", 24, 40);
    ui.lines([
      { tex: "v = u + at", note: "Use this when you know the start speed, the acceleration and the time." },
      { tex: `v = 0 + 1.4 \\times ${Math.min(t, accelFor).toFixed(1)} = ${v.toFixed(1)}\\,\\mathrm{m\\,s^{-1}}`, note: "The cyclist started from rest, so u is 0." },
      { tex: "s = ut + \\tfrac{1}{2}at^{2}", note: "Distance while the acceleration stays constant." },
      { tex: `s = ${s.toFixed(1)}\\,\\mathrm{m}`, note: "After 8 s the speed is steady, so later distance is just speed times time." },
    ]);
  });
  ui.redraw();
  return { destroy() { playing = false; cancelAnimationFrame(timer); ui.destroy(); } };
}

function graphs(host) {
  const ui = stage(host, "Drag the corner of the velocity-time graph. Slope is acceleration. Area is distance.");
  let corner = 0.45;
  let drag = false;
  ui.canvas.addEventListener("pointerdown", (event) => { drag = true; move(event); });
  ui.canvas.addEventListener("pointermove", (event) => { if (drag) move(event); });
  ui.canvas.addEventListener("pointerup", () => { drag = false; });
  function move(event) {
    const rect = ui.canvas.getBoundingClientRect();
    corner = Math.max(0.15, Math.min(0.85, (event.clientX - rect.left) / rect.width));
    ui.redraw();
  }
  ui.setDraw((w) => {
    const { ctx } = ui;
    ctx.clearRect(0, 0, w, 280);
    const left = 50;
    const bottom = 220;
    const top = 40;
    const right = w - 30;
    const mid = left + corner * (right - left);
    ctx.strokeStyle = "#93a4b8";
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.lineTo(left, bottom);
    ctx.lineTo(right, bottom);
    ctx.stroke();
    ctx.fillStyle = "rgba(245,193,90,0.3)";
    ctx.beginPath();
    ctx.moveTo(left, bottom);
    ctx.lineTo(mid, top + 20);
    ctx.lineTo(mid, bottom);
    ctx.fill();
    ctx.strokeStyle = "#3ee0c8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(left, bottom);
    ctx.lineTo(mid, top + 20);
    ctx.lineTo(right, top + 20);
    ctx.stroke();
    const dt = 4 * corner / 0.5;
    const v = 12;
    const accel = v / dt;
    const distance = 0.5 * v * dt;
    ui.lines([
      { tex: "a = \\dfrac{\\Delta v}{\\Delta t}", note: "The slope of a velocity-time graph is the acceleration." },
      { tex: `a = \\dfrac{${v}}{${dt.toFixed(1)}} = ${accel.toFixed(1)}\\,\\mathrm{m\\,s^{-2}}`, note: "Rise over run on the sloping part." },
      { tex: "s = \\text{area}", note: "The gold triangle is the distance while speeding up." },
      { tex: `s = \\tfrac{1}{2} \\times ${dt.toFixed(1)} \\times ${v} = ${distance.toFixed(1)}\\,\\mathrm{m}`, note: "A triangle is half the box around it." },
    ]);
  });
  ui.redraw();
  return ui;
}

function vectors(host) {
  const ui = stage(host, "Drag the tip of the vector. The two components update.");
  let angle = 35;
  const size = 80;
  let drag = false;
  ui.canvas.addEventListener("pointerdown", (event) => { drag = true; move(event); });
  ui.canvas.addEventListener("pointermove", (event) => { if (drag) move(event); });
  ui.canvas.addEventListener("pointerup", () => { drag = false; });
  function move(event) {
    const rect = ui.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left - 80;
    const y = 180 - (event.clientY - rect.top);
    angle = Math.max(5, Math.min(80, Math.atan2(y, x) * 180 / Math.PI));
    ui.redraw();
  }
  ui.setDraw((w) => {
    const { ctx } = ui;
    ctx.clearRect(0, 0, w, 280);
    const rad = angle * Math.PI / 180;
    const ox = 80;
    const oy = 200;
    const tx = ox + size * Math.cos(rad);
    const ty = oy - size * Math.sin(rad);
    ctx.strokeStyle = "#ff7a45";
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(tx, oy);
    ctx.stroke();
    ctx.strokeStyle = "#f5c15a";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(tx, oy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "#3ee0c8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    const horiz = size * Math.cos(rad);
    const vert = size * Math.sin(rad);
    ui.lines([
      { tex: "F_x = F \\cos\\theta", note: "The adjacent side. Cosine is used when the angle is next to that component." },
      { tex: `F_x = ${size} \\cos ${angle.toFixed(0)}^\\circ = ${horiz.toFixed(1)}`, note: "Drag the tip. A bigger angle makes the horizontal part smaller." },
      { tex: "F_y = F \\sin\\theta", note: "The opposite side." },
      { tex: `F_y = ${size} \\sin ${angle.toFixed(0)}^\\circ = ${vert.toFixed(1)}`, note: "The two components and the original arrow make a right-angled triangle." },
    ]);
  });
  ui.redraw();
  return ui;
}

function body(host) {
  const ui = stage(host, "Drag to change the slope. Weight stays straight down. The normal stays square to the surface.");
  let slope = 20;
  let drag = false;
  ui.canvas.addEventListener("pointerdown", (event) => { drag = true; move(event); });
  ui.canvas.addEventListener("pointermove", (event) => { if (drag) move(event); });
  ui.canvas.addEventListener("pointerup", () => { drag = false; });
  function move(event) {
    const rect = ui.canvas.getBoundingClientRect();
    slope = Math.max(5, Math.min(50, (event.clientX - rect.left) / rect.width * 60));
    ui.redraw();
  }
  ui.setDraw((w) => {
    const { ctx } = ui;
    ctx.clearRect(0, 0, w, 260);
    const rad = slope * Math.PI / 180;
    ctx.strokeStyle = "#8ea3b8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(30, 200);
    ctx.lineTo(30 + 260 * Math.cos(rad), 200 - 260 * Math.sin(rad));
    ctx.stroke();
    const px = 120;
    const py = 200 - px * Math.tan(rad);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-rad);
    ctx.fillStyle = "#243246";
    ctx.strokeStyle = "#3ee0c8";
    ctx.fillRect(-16, -28, 32, 28);
    ctx.strokeRect(-16, -28, 32, 28);
    ctx.restore();
    const parallel = (20 * Math.sin(rad)).toFixed(1);
    ui.lines([
      { tex: "W = mg", note: "Weight always acts straight down, from the centre of gravity." },
      { tex: "N \\perp \\text{surface}", note: "The normal is the push of the slope, square to the surface." },
      { tex: `mg\\sin\\theta = 20 \\sin ${slope.toFixed(0)}^\\circ = ${parallel}\\,\\mathrm{N}`, note: "This is the part of the weight down the slope. It is not a new force." },
    ]);
  });
  ui.redraw();
  return ui;
}

function newton(host) {
  const ui = stage(host, "Drag sideways to change the resultant force. The acceleration arrow matches F = ma.");
  let force = 12;
  const mass = 3;
  let drag = false;
  ui.canvas.addEventListener("pointerdown", (event) => { drag = true; move(event); });
  ui.canvas.addEventListener("pointermove", (event) => { if (drag) move(event); });
  ui.canvas.addEventListener("pointerup", () => { drag = false; });
  function move(event) {
    const rect = ui.canvas.getBoundingClientRect();
    force = Math.max(0, Math.min(30, (event.clientX - rect.left - 80) / 8));
    ui.redraw();
  }
  ui.setDraw((w) => {
    const { ctx } = ui;
    ctx.clearRect(0, 0, w, 220);
    ctx.fillStyle = "#243246";
    ctx.strokeStyle = "#3ee0c8";
    ctx.lineWidth = 2;
    ctx.fillRect(70, 80, 70, 44);
    ctx.strokeRect(70, 80, 70, 44);
    ctx.strokeStyle = "#ff7a45";
    ctx.beginPath();
    ctx.moveTo(150, 102);
    ctx.lineTo(150 + force * 6, 102);
    ctx.stroke();
    const accel = force / mass;
    ui.lines([
      { tex: "F = ma", note: "F must be the resultant force, in newtons. m is in kilograms." },
      { tex: `a = \\dfrac{F}{m} = \\dfrac{${force.toFixed(1)}}{${mass}}`, note: "Rearrange before you substitute." },
      { tex: `a = ${accel.toFixed(2)}\\,\\mathrm{m\\,s^{-2}}`, note: "A bigger pull on the same mass gives a bigger acceleration." },
    ]);
  });
  ui.redraw();
  return ui;
}

function freefall(host) {
  const ui = stage(host, "Click to drop the ball from rest. g is 9.81.");
  let t = 0;
  let playing = false;
  ui.canvas.addEventListener("pointerdown", () => {
    if (t > 0.8) t = 0;
    playing = true;
    requestAnimationFrame(tick);
  });
  let last = 0;
  function tick(now) {
    if (!playing) return;
    if (!last) last = now;
    t += (now - last) / 1000;
    last = now;
    const s = 0.5 * 9.81 * t * t;
    if (s > 2) playing = false;
    ui.redraw();
    if (playing) requestAnimationFrame(tick);
  }
  ui.setDraw(() => {
    const s = Math.min(2, 0.5 * 9.81 * t * t);
    const v = 9.81 * t;
    ui.lines([
      { tex: "u = 0", note: "Released from rest. Do not put a start speed in unless the question gives one." },
      { tex: "s = ut + \\tfrac{1}{2}gt^{2}", note: "Downwards is positive here, so g is +9.81." },
      { tex: `s = 0 + \\tfrac{1}{2}(9.81)(${t.toFixed(2)})^{2} = ${s.toFixed(2)}\\,\\mathrm{m}`, note: "Click the picture to drop the ball again." },
      { tex: `v = gt = ${(Math.min(v, Math.sqrt(2 * 9.81 * 2))).toFixed(2)}\\,\\mathrm{m\\,s^{-1}}`, note: "Speed grows steadily. Distance does not." },
    ]);
  });
  ui.redraw();
  return ui;
}

function pair(host) {
  const ui = stage(host, "Click to push. The two forces are equal and opposite, on different skaters.");
  let push = 40;
  ui.canvas.addEventListener("pointerdown", (event) => {
    const rect = ui.canvas.getBoundingClientRect();
    push = 20 + (event.clientX - rect.left) / rect.width * 60;
    ui.redraw();
  });
  ui.setDraw((w) => {
    const { ctx } = ui;
    ctx.clearRect(0, 0, w, 200);
    ctx.strokeStyle = "#3ee0c8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w * 0.35, 80, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#f5c15a";
    ctx.beginPath();
    ctx.arc(w * 0.62, 80, 22, 0, Math.PI * 2);
    ctx.stroke();
    ui.lines([
      { tex: "F_{\\text{on A}} = - F_{\\text{on B}}", note: "Same size, opposite direction, same type of force." },
      { tex: `F = ${push.toFixed(0)}\\,\\mathrm{N}`, note: "Click further right for a harder push. Both forces grow together." },
      { tex: "\\text{not on the same object}", note: "A's push on B and B's push on A never cancel on one free-body diagram." },
    ]);
  });
  ui.redraw();
  return ui;
}

function carts(host) {
  const ui = stage(host, "Click to run the collision. Total momentum stays the same.");
  let t = 0;
  let playing = false;
  ui.canvas.addEventListener("pointerdown", () => { t = 0; playing = true; requestAnimationFrame(tick); });
  function tick() {
    if (!playing) return;
    t = Math.min(1, t + 0.02);
    if (t >= 1) playing = false;
    ui.redraw();
    if (playing) requestAnimationFrame(tick);
  }
  ui.setDraw(() => {
    const before = t < 0.45;
    ui.lines(before ? [
      { tex: "p = mv", note: "Cart A is 2 kg at 3 m/s. Cart B is 1 kg and still." },
      { tex: "p_A = 2 \\times 3 = 6\\,\\mathrm{kg\\,m\\,s^{-1}}", note: "To the right is positive." },
      { tex: "p_B = 0", note: "A cart at rest has no momentum." },
      { tex: "p_{\\text{total}} = 6", note: "No outside horizontal force, so this total must still be 6 after the hit." },
    ] : [
      { tex: "2v_A + 1v_B = 6", note: "They stick. Both move at the same speed v." },
      { tex: "3v = 6", note: "Total mass is 3 kg." },
      { tex: "v = 2.0\\,\\mathrm{m\\,s^{-1}}", note: "Click to run it again. The total momentum bar does not change." },
    ]);
  });
  ui.redraw();
  return ui;
}

function seesaw(host) {
  const ui = stage(host, "Drag a weight along the beam. The moments balance when the two sides match.");
  let left = 0.4;
  let drag = false;
  ui.canvas.addEventListener("pointerdown", (event) => { drag = true; move(event); });
  ui.canvas.addEventListener("pointermove", (event) => { if (drag) move(event); });
  ui.canvas.addEventListener("pointerup", () => { drag = false; });
  function move(event) {
    const rect = ui.canvas.getBoundingClientRect();
    left = Math.max(0.1, Math.min(0.9, (event.clientX - rect.left) / rect.width));
    ui.redraw();
  }
  ui.setDraw(() => {
    const d1 = left * 0.8;
    const w1 = 40;
    const w2 = 20;
    const d2 = (w1 * d1) / w2;
    ui.lines([
      { tex: "\\text{moment} = Fx", note: "x is the perpendicular distance from the pivot, in metres." },
      { tex: `40 \\times ${d1.toFixed(2)} = ${(40 * d1).toFixed(1)}\\,\\mathrm{N\\,m}`, note: "Clockwise moment from the 40 N weight. Drag it closer to the pivot to make this smaller." },
      { tex: "F_1 x_1 = F_2 x_2", note: "For balance, the anticlockwise moment must match." },
      { tex: `x_2 = \\dfrac{${(40 * d1).toFixed(1)}}{20} = ${(d2).toFixed(2)}\\,\\mathrm{m}`, note: "The lighter weight must sit further from the pivot." },
    ]);
  });
  ui.redraw();
  return ui;
}

function energy(host) {
  const ui = stage(host, "Drag the height. GPE and KE trade, and the total stays the same if nothing is wasted.");
  let h = 2;
  let drag = false;
  ui.canvas.addEventListener("pointerdown", (event) => { drag = true; move(event); });
  ui.canvas.addEventListener("pointermove", (event) => { if (drag) move(event); });
  ui.canvas.addEventListener("pointerup", () => { drag = false; });
  function move(event) {
    const rect = ui.canvas.getBoundingClientRect();
    h = Math.max(0, Math.min(4, (1 - (event.clientY - rect.top) / rect.height) * 4));
    ui.redraw();
  }
  ui.setDraw(() => {
    const m = 2;
    const gpe = m * 9.81 * h;
    const ke = m * 9.81 * (4 - h);
    ui.lines([
      { tex: "\\Delta E_{\\mathrm{grav}} = mg\\Delta h", note: "Booklet line. h is the change in height, not always the height above the floor." },
      { tex: `\\Delta E_{\\mathrm{grav}} = 2 \\times 9.81 \\times ${h.toFixed(2)} = ${gpe.toFixed(1)}\\,\\mathrm{J}`, note: "Drag the mass down. This store gets smaller." },
      { tex: `E_k = ${ke.toFixed(1)}\\,\\mathrm{J}`, note: "If no energy is wasted, the lost GPE becomes kinetic energy." },
      { tex: `E_{\\text{total}} = ${(gpe + ke).toFixed(1)}\\,\\mathrm{J}`, note: "The total of these two stores stays the same." },
    ]);
  });
  ui.redraw();
  return ui;
}

function power(host) {
  const ui = stage(host, "Click to run the motor for one second at a time. Power is energy per second.");
  let time = 0;
  const useful = 240;
  const wasted = 60;
  ui.canvas.addEventListener("pointerdown", () => { time += 1; ui.redraw(); });
  ui.setDraw(() => {
    const eUseful = useful * time;
    const eTotal = (useful + wasted) * time;
    ui.lines([
      { tex: "P = \\dfrac{E}{t}", note: "This is the booklet line. P = Fv is derived from it." },
      { tex: `E_{\\text{useful}} = 240 \\times ${time} = ${eUseful}\\,\\mathrm{J}`, note: "Click once for each extra second." },
      { tex: `P_{\\text{useful}} = 240\\,\\mathrm{W}`, note: "The useful power does not change just because more time has passed." },
      { tex: `\\text{efficiency} = \\dfrac{${eUseful}}{${eTotal || 1}} = ${eTotal ? (eUseful / eTotal).toFixed(2) : "0.80"}`, note: "Useful divided by total. This motor wastes 60 J each second, so efficiency stays 0.80." },
    ]);
  });
  ui.redraw();
  return ui;
}

function fluids(host) {
  const ui = stage(host, "Drag to change the density of the liquid. Watch the upthrust change.");
  let density = 1000;
  let drag = false;
  ui.canvas.addEventListener("pointerdown", (event) => { drag = true; move(event); });
  ui.canvas.addEventListener("pointermove", (event) => { if (drag) move(event); });
  ui.canvas.addEventListener("pointerup", () => { drag = false; });
  function move(event) {
    const rect = ui.canvas.getBoundingClientRect();
    density = 400 + (event.clientX - rect.left) / rect.width * 1200;
    ui.redraw();
  }
  ui.setDraw(() => {
    const volume = 0.002;
    const upthrust = density * volume * 9.81;
    const weight = 12;
    ui.lines([
      { tex: "\\rho = \\dfrac{m}{V}", note: "Density is mass divided by volume." },
      { tex: `U = \\rho V g = ${density.toFixed(0)} \\times 0.002 \\times 9.81`, note: "Upthrust equals the weight of the liquid pushed aside." },
      { tex: `U = ${upthrust.toFixed(1)}\\,\\mathrm{N}`, note: upthrust > weight ? "Upthrust is bigger than the weight, so the object rises." : "The weight is bigger, so the object sinks." },
      { tex: "F = 6\\pi\\eta rv", note: "Stokes' law is only for a slow, smooth sphere. It is not for a fast or a large object." },
    ]);
  });
  ui.redraw();
  return ui;
}

function wire(host) {
  const ui = stage(host, "Drag to stretch the wire. Stress, strain and the Young modulus use the original length.");
  let extension = 0.002;
  let drag = false;
  const length = 2.0;
  const area = 1.2e-7;
  const young = 1.1e11;
  ui.canvas.addEventListener("pointerdown", (event) => { drag = true; move(event); });
  ui.canvas.addEventListener("pointermove", (event) => { if (drag) move(event); });
  ui.canvas.addEventListener("pointerup", () => { drag = false; });
  function move(event) {
    const rect = ui.canvas.getBoundingClientRect();
    extension = Math.max(0, Math.min(0.008, (event.clientY - rect.top) / rect.height * 0.008));
    ui.redraw();
  }
  ui.setDraw(() => {
    const strain = extension / length;
    const stress = young * strain;
    const force = stress * area;
    ui.lines([
      { tex: "\\text{strain} = \\dfrac{\\Delta x}{x}", note: "Here x is the original length, 2.00 m. It is not the extension." },
      { tex: `\\text{strain} = \\dfrac{${extension.toFixed(4)}}{2.00} = ${strain.toExponential(2)}`, note: "Strain has no unit." },
      { tex: "\\text{stress} = \\dfrac{F}{A}", note: "A is the cross-sectional area, in m squared." },
      { tex: `E = \\dfrac{\\text{stress}}{\\text{strain}} = ${young.toExponential(2)}\\,\\mathrm{Pa}`, note: "On the straight region the Young modulus is constant. It belongs to the material, not to this one wire." },
      { tex: `F = ${force.toFixed(1)}\\,\\mathrm{N}`, note: "Drag down to stretch the wire more." },
    ]);
  });
  ui.redraw();
  return ui;
}
