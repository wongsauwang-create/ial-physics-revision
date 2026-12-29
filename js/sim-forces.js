/* Forces, momentum and moments. */

function pauseButton(ui, play, label) {
  return function pause() {
    play.textContent = label;
    play.classList.remove("is-on");
    play.dataset.playing = "0";
    ui.stopLoop();
  };
}

SimScenes.body = function body(host) {
  const ui = SimKit.stage(host, {
    aria: "Block on a slope. Weight stays vertical and the normal stays perpendicular to the surface.",
    size: "tall",
  });
  ui.slider({ key: "mass", label: "Mass m", min: 0.5, max: 8, step: 0.1, value: 2, digits: 1, unit: "kg" });
  ui.slider({ key: "angle", label: "Slope θ", min: 0, max: 50, step: 1, value: 28, digits: 0, unit: "°" });
  ui.slider({ key: "mu", label: "Friction μ", min: 0, max: 1, step: 0.01, value: 0.25, digits: 2, unit: "" });
  ui.legend([
    { color: "#f5c15a", label: "weight" },
    { color: "#3ee0c8", label: "normal" },
    { color: "#ff7a45", label: "friction" },
    { color: "#e7eef6", label: "mg sin θ" },
  ]);
  const view = window.Sim3D && Sim3D.ok()
    ? Sim3D.attach(ui, { target: [0, 0.15, 0], radius: 4.3, yaw: 0.62, pitch: 0.28 })
    : null;

  ui.setDraw(() => {
    const theta = ui.state.angle * Math.PI / 180;
    const weight = ui.state.mass * SimKit.G;
    const normal = weight * Math.cos(theta);
    const parallel = weight * Math.sin(theta);
    const limit = ui.state.mu * normal;
    const held = parallel <= limit + 1e-6;
    const friction = held ? parallel : limit;
    const accel = held ? 0 : (parallel - friction) / ui.state.mass;
    ui.setMetrics([
      { label: "Weight mg", value: `${SimKit.num(weight, 1)} N` },
      { label: "Normal N", value: `${SimKit.num(normal, 1)} N` },
      { label: "mg sin θ", value: `${SimKit.num(parallel, 1)} N` },
      { label: "Friction f", value: `${SimKit.num(friction, 1)} N` },
      { label: "μN", value: `${SimKit.num(limit, 1)} N` },
      { label: "Acceleration", value: `${SimKit.num(accel, 2)} m s⁻²` },
    ]);
    ui.setNotice(held
      ? "Only forces on the block are drawn. Weight stays vertical. The normal is square to the surface. Friction balances mg sin θ, so the block stays. That component is part of the weight, not a new force."
      : "Only forces on the block are drawn. Weight stays vertical and the normal stays square to the surface. Friction is at its limit μN, so the block accelerates down the slope.");
    if (view) {
      const labels = Sim3D.syncBody(view, { theta, weight, normal, friction, parallel });
      const overlay = ui.fitOverlay();
      for (const item of labels) {
        const point = view.project(item.x, item.y, item.z);
        if (point.ok) SimKit.label(overlay.ctx, item.text, point.x + 6, point.y, item.color);
      }
      SimKit.label(overlay.ctx, "Drag to turn the view", 16, 22, SimKit.COL.muted);
      return;
    }
    drawBody2d(ui.fit2d(), theta, { weight, normal, friction, parallel });
  });
  return ui;
};

function drawBody2d(fit, theta, data) {
  const { w, h, ctx } = fit;
  const x0 = 64;
  const y0 = h - 58;
  const length = Math.min(360, w - 150);
  const x1 = x0 + length * Math.cos(theta);
  const y1 = y0 - length * Math.sin(theta);
  ctx.strokeStyle = SimKit.COL.muted;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  const along = 0.46 * length;
  const bx = x0 + along * Math.cos(theta);
  const by = y0 - along * Math.sin(theta);
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(-theta);
  SimKit.roundRect(ctx, -24, -40, 48, 34, 5);
  ctx.fillStyle = SimKit.COL.mass;
  ctx.fill();
  ctx.strokeStyle = SimKit.COL.cyan;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  const cx = bx + 18 * Math.sin(theta);
  const cy = by - 18 * Math.cos(theta);
  const scale = 78 / Math.max(data.weight, 1);
  SimKit.arrow(ctx, cx, cy, cx, cy + data.weight * scale, SimKit.COL.gold, 2.5);
  const nx = -Math.sin(theta);
  const ny = -Math.cos(theta);
  SimKit.arrow(ctx, cx, cy, cx + nx * data.normal * scale, cy + ny * data.normal * scale, SimKit.COL.cyan, 2.5);
  const fx = Math.cos(theta);
  const fy = -Math.sin(theta);
  SimKit.arrow(ctx, cx, cy, cx + fx * data.friction * scale, cy + fy * data.friction * scale, SimKit.COL.amber, 2.5);
  SimKit.arrow(ctx, cx, cy, cx - fx * data.parallel * scale, cy + Math.sin(theta) * data.parallel * scale, "#e7eef6", 2);
  SimKit.label(ctx, "W", cx + 8, cy + data.weight * scale, SimKit.COL.gold);
  SimKit.label(ctx, "N", cx + nx * data.normal * scale - 14, cy + ny * data.normal * scale, SimKit.COL.cyan);
  SimKit.label(ctx, "mg sin θ", cx - fx * data.parallel * scale - 54, cy + Math.sin(theta) * data.parallel * scale, SimKit.COL.ink);
}

SimScenes.newton = function newton(host, topicId) {
  if (topicId === "1.10") return weightScene(host);
  return resultantScene(host);
};

function resultantScene(host) {
  const ui = SimKit.stage(host, {
    aria: "Resultant force and acceleration. F in F = ma is the resultant.",
    size: "tall",
  });
  ui.slider({ key: "mass", label: "Mass m", min: 0.5, max: 10, step: 0.1, value: 3, digits: 1, unit: "kg" });
  ui.slider({ key: "forward", label: "Forward force", min: 0, max: 40, step: 0.5, value: 18, digits: 1, unit: "N" });
  ui.slider({ key: "resist", label: "Resistive force", min: 0, max: 30, step: 0.5, value: 6, digits: 1, unit: "N" });
  let velocity = 0;
  let place = 0.3;
  let playing = false;
  const play = ui.button("Play", (button) => {
    playing = !playing;
    button.textContent = playing ? "Pause" : "Play";
    button.classList.toggle("is-on", playing);
    if (playing) ui.loop(step);
    else ui.stopLoop();
  });
  ui.button("Reset", () => {
    playing = false;
    play.textContent = "Play";
    play.classList.remove("is-on");
    ui.stopLoop();
    velocity = 0;
    place = 0.3;
    ui.requestDraw();
  });
  ui.legend([
    { color: "#3ee0c8", label: "forward force" },
    { color: "#ff7a45", label: "resistive force" },
    { color: "#f5c15a", label: "acceleration" },
  ]);

  function step(dt) {
    const resultant = ui.state.forward - ui.state.resist;
    const accel = resultant / ui.state.mass;
    velocity += accel * dt;
    place += velocity * dt * 0.08;
    place = ((place % 1) + 1) % 1;
    ui.requestDraw();
  }

  ui.setDraw(() => {
    const { w, h, ctx } = ui.fit2d();
    const resultant = ui.state.forward - ui.state.resist;
    const accel = resultant / ui.state.mass;
    const ground = h * 0.68;
    ctx.strokeStyle = SimKit.COL.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, ground);
    ctx.lineTo(w - 24, ground);
    ctx.stroke();
    const x = 40 + place * (w - 120);
    SimKit.roundRect(ctx, x, ground - 48, 72, 44, 6);
    ctx.fillStyle = SimKit.COL.mass;
    ctx.fill();
    ctx.strokeStyle = SimKit.COL.cyan;
    ctx.lineWidth = 2;
    ctx.stroke();
    const mid = ground - 26;
    const scale = 3.2;
    SimKit.arrow(ctx, x + 72, mid - 10, x + 72 + ui.state.forward * scale, mid - 10, SimKit.COL.cyan, 2.6);
    SimKit.arrow(ctx, x, mid + 10, x - ui.state.resist * scale, mid + 10, SimKit.COL.amber, 2.6);
    SimKit.arrow(ctx, x + 36, ground - 70, x + 36 + accel * 18, ground - 70, SimKit.COL.gold, 2.4);
    SimKit.label(ctx, "F", x + 78 + ui.state.forward * scale, mid - 10, SimKit.COL.cyan);
    SimKit.label(ctx, "a", x + 36 + accel * 18 + 8, ground - 70, SimKit.COL.gold);
    ui.setMetrics([
      { label: "Resultant", value: `${SimKit.num(resultant, 1)} N` },
      { label: "a = F / m", value: `${SimKit.num(accel, 2)} m s⁻²` },
      { label: "Velocity", value: `${SimKit.num(velocity, 2)} m s⁻¹` },
      { label: "Mass", value: `${SimKit.num(ui.state.mass, 1)} kg` },
    ]);
    ui.setNotice("F in F = ma is the resultant force, after the forward and resistive forces have been combined. A larger mass gives a smaller acceleration for the same resultant.");
  });
  return ui;
}

function weightScene(host) {
  const ui = SimKit.stage(host, {
    aria: "Mass stays the same. Weight is mg and changes with g.",
    size: "tall",
  });
  ui.choice({
    key: "planet",
    label: "Location",
    value: "earth",
    options: [
      { id: "earth", label: "Earth 9.81" },
      { id: "moon", label: "Moon 1.62" },
      { id: "mars", label: "Mars 3.71" },
      { id: "jupiter", label: "Jupiter 24.8" },
    ],
  });
  ui.slider({ key: "mass", label: "Mass m", min: 0.5, max: 20, step: 0.1, value: 4, digits: 1, unit: "kg" });
  const gOf = {
    earth: 9.81,
    moon: 1.62,
    mars: 3.71,
    jupiter: 24.79,
  };
  ui.setDraw(() => {
    const { w, h, ctx } = ui.fit2d();
    const g = gOf[ui.state.planet] || 9.81;
    const weight = ui.state.mass * g;
    const ground = h * 0.78;
    const x = w * 0.34;
    ctx.strokeStyle = SimKit.COL.line;
    ctx.beginPath();
    ctx.moveTo(40, ground);
    ctx.lineTo(w * 0.62, ground);
    ctx.stroke();
    SimKit.roundRect(ctx, x - 36, ground - 64, 72, 60, 8);
    ctx.fillStyle = SimKit.COL.mass;
    ctx.fill();
    ctx.strokeStyle = SimKit.COL.cyan;
    ctx.lineWidth = 2;
    ctx.stroke();
    SimKit.label(ctx, `${SimKit.num(ui.state.mass, 1)} kg`, x, ground - 32, SimKit.COL.ink, "center");
    const arrow = Math.min(150, 28 + weight * 1.1);
    SimKit.arrow(ctx, x + 58, ground - 70, x + 58, ground - 70 + arrow, SimKit.COL.gold, 3);
    SimKit.label(ctx, "W", x + 70, ground - 70 + arrow * 0.5, SimKit.COL.gold);
    const panelX = w * 0.68;
    SimKit.roundRect(ctx, panelX, 48, Math.min(180, w - panelX - 20), 150, 10);
    ctx.strokeStyle = SimKit.COL.line;
    ctx.stroke();
    SimKit.label(ctx, "spring scale", panelX + 16, 72, SimKit.COL.muted, "left");
    SimKit.label(ctx, `${SimKit.num(weight, 1)} N`, panelX + 16, 104, SimKit.COL.gold, "left");
    SimKit.label(ctx, "mass label", panelX + 16, 140, SimKit.COL.muted, "left");
    SimKit.label(ctx, `${SimKit.num(ui.state.mass, 1)} kg`, panelX + 16, 166, SimKit.COL.cyan, "left");
    ui.setMetrics([
      { label: "Mass", value: `${SimKit.num(ui.state.mass, 1)} kg` },
      { label: "g", value: `${SimKit.num(g, 2)} N kg⁻¹` },
      { label: "Weight mg", value: `${SimKit.num(weight, 1)} N` },
    ]);
    ui.setNotice("Mass is the amount of matter and does not change with location. Weight is the force W = mg, so the same mass weighs more where g is larger.");
  });
  return ui;
}

SimScenes.freefall = function freefall(host) {
  const ui = SimKit.stage(host, {
    aria: "Ball released from rest. Time the fall and check g = 2h / t².",
    size: "xtall",
  });
  ui.slider({ key: "h", label: "Height h", min: 0.2, max: 1.4, step: 0.01, value: 0.8, digits: 2, unit: "m" });
  let elapsed = 0;
  let playing = false;
  const play = ui.button("Drop", (button) => {
    if (!playing) {
      elapsed = 0;
      playing = true;
      button.textContent = "Dropping";
      button.classList.add("is-on");
      ui.loop(step);
    }
  });
  ui.button("Reset", () => {
    playing = false;
    elapsed = 0;
    play.textContent = "Drop";
    play.classList.remove("is-on");
    ui.stopLoop();
    ui.requestDraw();
  });

  function step(dt) {
    const flight = Math.sqrt((2 * ui.state.h) / SimKit.G);
    elapsed = Math.min(flight, elapsed + dt);
    if (elapsed >= flight - 1e-4) {
      playing = false;
      play.textContent = "Drop";
      play.classList.remove("is-on");
      ui.stopLoop();
    }
    ui.requestDraw();
  }

  ui.setDraw(() => {
    const { w, h, ctx } = ui.fit2d();
    const height = ui.state.h;
    const flight = Math.sqrt((2 * height) / SimKit.G);
    const t = Math.min(elapsed, flight);
    const fallen = Math.min(height, 0.5 * SimKit.G * t * t);
    const speed = SimKit.G * t;
    const gCalc = t > 0.05 ? (2 * fallen) / (t * t) : SimKit.G;
    const top = 36;
    const bottom = h - 28;
    const standX = w < 640 ? 78 : 110;
    const yOf = (metres) => top + (metres / 1.5) * (bottom - top - 20);
    ctx.strokeStyle = SimKit.COL.muted;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(standX - 46, yOf(0));
    ctx.lineTo(standX + 34, yOf(0));
    ctx.moveTo(standX, yOf(0));
    ctx.lineTo(standX, bottom);
    ctx.stroke();
    ctx.fillStyle = "#2a3544";
    ctx.fillRect(standX - 16, yOf(0) + 8, 32, 14);
    SimKit.label(ctx, "release", standX + 22, yOf(0) + 16, SimKit.COL.muted);
    const trap = yOf(height);
    ctx.strokeStyle = SimKit.COL.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(standX + 18, trap);
    ctx.lineTo(standX + 58, trap);
    ctx.stroke();
    SimKit.label(ctx, "trapdoor", standX + 64, trap, SimKit.COL.gold);
    ctx.fillStyle = SimKit.COL.cyan;
    ctx.beginPath();
    ctx.arc(standX + 36, yOf(fallen), 8, 0, Math.PI * 2);
    ctx.fill();
    const box = { l: Math.max(standX + 120, w * 0.48), t: 36, r: w - 22, b: h * 0.62 };
    if (box.r - box.l > 80) {
      frameBoxSafe(ctx, box, "t² / s²", "s / m");
      const t2Max = flight * flight;
      const X = (value) => SimKit.mapRange(value, 0, t2Max, box.l, box.r);
      const Y = (value) => SimKit.mapRange(value, 0, height, box.b, box.t);
      ctx.strokeStyle = SimKit.COL.cyan;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(X(0), Y(0));
      ctx.lineTo(X(t2Max), Y(height));
      ctx.stroke();
      ctx.fillStyle = SimKit.COL.gold;
      ctx.beginPath();
      ctx.arc(X(t * t), Y(fallen), 4.5, 0, Math.PI * 2);
      ctx.fill();
      SimKit.label(ctx, "gradient = g/2", box.l + 8, box.t + 18, SimKit.COL.muted);
    }
    ui.setMetrics([
      { label: "t", value: `${SimKit.num(t, 3)} s` },
      { label: "s = ½gt²", value: `${SimKit.num(fallen, 3)} m` },
      { label: "v = gt", value: `${SimKit.num(speed, 2)} m s⁻¹` },
      { label: "g = 2h/t²", value: `${SimKit.num(gCalc, 2)} m s⁻²` },
    ]);
    ui.setNotice("The ball is released from rest, so u = 0. Distance grows with time squared. On the s–t² graph the gradient is g/2, which rearranges to g = 2h/t².");
  });
  return ui;
};

function frameBoxSafe(ctx, box, xLabel, yLabel) {
  SimKit.axes(ctx, box);
  SimKit.label(ctx, yLabel, box.l + 6, box.t + 2, SimKit.COL.muted, "left", "top");
  SimKit.label(ctx, xLabel, box.r, box.b + 12, SimKit.COL.muted, "right", "top");
}

SimScenes.pair = function pair(host) {
  const ui = SimKit.stage(host, {
    aria: "Two skaters push apart. The forces are equal and opposite, on different people.",
    size: "tall",
  });
  ui.slider({ key: "mA", label: "Mass of A", min: 20, max: 100, step: 1, value: 50, digits: 0, unit: "kg" });
  ui.slider({ key: "mB", label: "Mass of B", min: 20, max: 100, step: 1, value: 70, digits: 0, unit: "kg" });
  ui.slider({ key: "force", label: "Push F", min: 10, max: 120, step: 1, value: 60, digits: 0, unit: "N" });
  const contact = 0.3;
  let t = 0;
  let playing = false;
  const play = ui.button("Push", (button) => {
    playing = !playing;
    if (playing) {
      if (t > 1.4) t = 0;
      button.textContent = "Pause";
      button.classList.add("is-on");
      ui.loop(step);
    } else {
      button.textContent = "Push";
      button.classList.remove("is-on");
      ui.stopLoop();
    }
  });
  ui.button("Reset", () => {
    playing = false;
    t = 0;
    play.textContent = "Push";
    play.classList.remove("is-on");
    ui.stopLoop();
    ui.requestDraw();
  });

  function step(dt) {
    t = Math.min(1.6, t + dt);
    if (t >= 1.6) {
      playing = false;
      play.textContent = "Push";
      play.classList.remove("is-on");
      ui.stopLoop();
    }
    ui.requestDraw();
  }

  ui.setDraw(() => {
    const { w, h, ctx } = ui.fit2d();
    const pushing = t < contact;
    const pushTime = Math.min(t, contact);
    const impulse = ui.state.force * pushTime;
    const vA = -impulse / ui.state.mA;
    const vB = impulse / ui.state.mB;
    const coast = Math.max(0, t - contact);
    let xA = w * 0.4 + (pushing ? 0 : vA * coast * 46);
    let xB = w * 0.58 + (pushing ? 0 : vB * coast * 46);
    const y = h * 0.58;
    ctx.strokeStyle = SimKit.COL.line;
    ctx.beginPath();
    ctx.moveTo(20, y + 28);
    ctx.lineTo(w - 20, y + 28);
    ctx.stroke();
    drawPerson(ctx, xA, y, SimKit.COL.cyan, "A");
    drawPerson(ctx, xB, y, SimKit.COL.gold, "B");
    if (pushing) {
      const len = 18 + ui.state.force * 0.45;
      SimKit.arrow(ctx, xA + 16, y - 10, xA + 16 - len, y - 10, SimKit.COL.amber, 2.6);
      SimKit.arrow(ctx, xB - 16, y - 10, xB - 16 + len, y - 10, SimKit.COL.amber, 2.6);
      SimKit.label(ctx, "on A", xA - len, y - 28, SimKit.COL.amber, "center");
      SimKit.label(ctx, "on B", xB + len, y - 28, SimKit.COL.amber, "center");
    }
    ui.setMetrics([
      { label: "Force on A", value: `${SimKit.num(pushing || t === 0 ? -ui.state.force : 0, 0)} N` },
      { label: "Force on B", value: `${SimKit.num(pushing || t === 0 ? ui.state.force : 0, 0)} N` },
      { label: "v of A", value: `${SimKit.num(vA, 2)} m s⁻¹` },
      { label: "v of B", value: `${SimKit.num(vB, 2)} m s⁻¹` },
      { label: "Total momentum", value: `${SimKit.num(ui.state.mA * vA + ui.state.mB * vB, 2)} kg m s⁻¹` },
    ]);
    ui.setNotice("The push of A on B and the push of B on A are equal and opposite, and they act on different objects. They do not cancel on one free-body diagram. The lighter person gains more speed.");
  });
  return ui;
};

function drawPerson(ctx, x, y, color, name) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y - 28, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - 18);
  ctx.lineTo(x, y + 8);
  ctx.moveTo(x, y - 8);
  ctx.lineTo(x - 12, y + 2);
  ctx.moveTo(x, y - 8);
  ctx.lineTo(x + 12, y + 2);
  ctx.moveTo(x, y + 8);
  ctx.lineTo(x - 10, y + 26);
  ctx.moveTo(x, y + 8);
  ctx.lineTo(x + 10, y + 26);
  ctx.stroke();
  SimKit.label(ctx, name, x, y + 40, color, "center");
}

function elasticVelocities(m1, u1, m2, u2) {
  const total = m1 + m2;
  return [
    ((m1 - m2) / total) * u1 + ((2 * m2) / total) * u2,
    ((2 * m1) / total) * u1 + ((m2 - m1) / total) * u2,
  ];
}

SimScenes.carts = function carts(host, topicId) {
  if (topicId === "1.14") return collisionScene(host);
  return momentumScene(host);
};

function momentumScene(host) {
  const ui = SimKit.stage(host, {
    aria: "Momentum of one cart. p = mv, in the direction of the velocity.",
    size: "tall",
  });
  ui.slider({ key: "mass", label: "Mass m", min: 0.5, max: 8, step: 0.1, value: 2, digits: 1, unit: "kg" });
  ui.slider({ key: "velocity", label: "Velocity v", min: -8, max: 8, step: 0.1, value: 3, digits: 1, unit: "m s⁻¹" });
  ui.setDraw(() => {
    const { w, h, ctx } = ui.fit2d();
    const momentum = ui.state.mass * ui.state.velocity;
    const ground = h * 0.62;
    ctx.strokeStyle = SimKit.COL.line;
    ctx.beginPath();
    ctx.moveTo(24, ground);
    ctx.lineTo(w - 24, ground);
    ctx.stroke();
    const x = w * 0.32;
    SimKit.roundRect(ctx, x, ground - 46, 78, 40, 6);
    ctx.fillStyle = SimKit.COL.mass;
    ctx.fill();
    ctx.strokeStyle = SimKit.COL.cyan;
    ctx.lineWidth = 2;
    ctx.stroke();
    SimKit.label(ctx, `${SimKit.num(ui.state.mass, 1)} kg`, x + 39, ground - 24, SimKit.COL.ink, "center");
    const vLen = ui.state.velocity * 16;
    SimKit.arrow(ctx, x + 39, ground - 68, x + 39 + vLen, ground - 68, SimKit.COL.cyan, 2.6);
    SimKit.label(ctx, "v", x + 39 + vLen + Math.sign(vLen || 1) * 12, ground - 68, SimKit.COL.cyan, "center");
    const barX = w * 0.62;
    const barW = Math.min(220, w - barX - 30);
    const mid = ground - 20;
    ctx.strokeStyle = SimKit.COL.line;
    ctx.beginPath();
    ctx.moveTo(barX, mid - 70);
    ctx.lineTo(barX, mid + 70);
    ctx.moveTo(barX, mid);
    ctx.lineTo(barX + barW, mid);
    ctx.stroke();
    const pScale = (barW * 0.45) / 40;
    ctx.fillStyle = momentum >= 0 ? "rgba(62,224,200,0.85)" : "rgba(255,122,69,0.85)";
    const px = momentum >= 0 ? barX : barX + momentum * pScale;
    ctx.fillRect(px, mid - 16, Math.abs(momentum) * pScale, 32);
    SimKit.label(ctx, "momentum", barX, mid - 86, SimKit.COL.muted);
    ui.setMetrics([
      { label: "p = mv", value: `${SimKit.num(momentum, 2)} kg m s⁻¹` },
      { label: "Direction", value: momentum === 0 ? "none" : momentum > 0 ? "to the right" : "to the left" },
      { label: "If v doubles", value: `${SimKit.num(2 * momentum, 2)} kg m s⁻¹` },
    ]);
    ui.setNotice("Momentum is mass times velocity. It is a vector in the direction of the velocity. A cart at rest has zero momentum, whatever its mass.");
  });
  return ui;
}

function collisionScene(host) {
  const ui = SimKit.stage(host, {
    aria: "Two carts collide. Total momentum stays the same if no outside force acts along the line.",
    size: "xtall",
  });
  ui.choice({
    key: "mode",
    value: "stick",
    label: "Collision",
    options: [
      { id: "stick", label: "They stick" },
      { id: "elastic", label: "Elastic" },
    ],
    onPick() { reset(true); },
  });
  ui.slider({ key: "m1", label: "Mass 1", min: 0.5, max: 6, step: 0.1, value: 2, digits: 1, unit: "kg", onInput: reset });
  ui.slider({ key: "u1", label: "Start v₁", min: -4, max: 6, step: 0.1, value: 3, digits: 1, unit: "m s⁻¹", onInput: reset });
  ui.slider({ key: "m2", label: "Mass 2", min: 0.5, max: 6, step: 0.1, value: 1, digits: 1, unit: "kg", onInput: reset });
  ui.slider({ key: "u2", label: "Start v₂", min: -4, max: 6, step: 0.1, value: 0, digits: 1, unit: "m s⁻¹", onInput: reset });
  let x1 = 0.55;
  let x2 = 2.55;
  let v1 = 3;
  let v2 = 0;
  let collided = false;
  let playing = false;
  const play = ui.button("Run", (button) => {
    playing = !playing;
    button.textContent = playing ? "Pause" : "Run";
    button.classList.toggle("is-on", playing);
    if (playing) ui.loop(step);
    else ui.stopLoop();
  });
  ui.button("Reset", () => reset(true));

  function reset(redraw) {
    playing = false;
    play.textContent = "Run";
    play.classList.remove("is-on");
    ui.stopLoop();
    x1 = 0.55;
    x2 = 2.55;
    v1 = ui.state.u1;
    v2 = ui.state.u2;
    collided = false;
    if (redraw) ui.requestDraw();
  }

  function afterSpeeds() {
    if (ui.state.mode === "elastic") return elasticVelocities(ui.state.m1, ui.state.u1, ui.state.m2, ui.state.u2);
    const shared = (ui.state.m1 * ui.state.u1 + ui.state.m2 * ui.state.u2) / (ui.state.m1 + ui.state.m2);
    return [shared, shared];
  }

  function step(dt) {
    if (!collided && x2 - x1 <= 0.46 && v1 > v2) {
      [v1, v2] = afterSpeeds();
      collided = true;
      x1 = x2 - 0.46;
    }
    x1 += v1 * dt;
    x2 += v2 * dt;
    if (x1 < -0.4 || x2 > 4.2) {
      playing = false;
      play.textContent = "Run";
      play.classList.remove("is-on");
      ui.stopLoop();
    }
    ui.requestDraw();
  }

  ui.setDraw(() => {
    const { w, h, ctx } = ui.fit2d();
    if (!playing && !collided) {
      v1 = ui.state.u1;
      v2 = ui.state.u2;
    }
    const beforeP = ui.state.m1 * ui.state.u1 + ui.state.m2 * ui.state.u2;
    const after = afterSpeeds();
    const afterP = ui.state.m1 * after[0] + ui.state.m2 * after[1];
    const keBefore = 0.5 * ui.state.m1 * ui.state.u1 ** 2 + 0.5 * ui.state.m2 * ui.state.u2 ** 2;
    const keNow = 0.5 * ui.state.m1 * v1 ** 2 + 0.5 * ui.state.m2 * v2 ** 2;
    const ground = h * 0.58;
    const X = (metres) => 30 + (metres / 3.6) * (w - 70);
    ctx.strokeStyle = SimKit.COL.line;
    ctx.beginPath();
    ctx.moveTo(20, ground);
    ctx.lineTo(w - 20, ground);
    ctx.stroke();
    drawCart(ctx, X(x1), ground, SimKit.COL.cyan, "1");
    drawCart(ctx, X(x2), ground, SimKit.COL.gold, "2");
    const barTop = ground + 28;
    drawMomentumBars(ctx, 36, barTop, w - 72, [
      { label: "p₁", value: ui.state.m1 * v1 },
      { label: "p₂", value: ui.state.m2 * v2 },
      { label: "total", value: beforeP },
    ]);
    const meet = ui.state.u1 > ui.state.u2;
    ui.setMetrics([
      { label: "p before", value: `${SimKit.num(beforeP, 2)} kg m s⁻¹` },
      { label: "p after", value: `${SimKit.num(afterP, 2)} kg m s⁻¹` },
      { label: "KE before", value: `${SimKit.num(keBefore, 2)} J` },
      { label: "KE now", value: `${SimKit.num(keNow, 2)} J` },
      { label: "v₁ now", value: `${SimKit.num(v1, 2)} m s⁻¹` },
      { label: "v₂ now", value: `${SimKit.num(v2, 2)} m s⁻¹` },
    ]);
    const elastic = ui.state.mode === "elastic";
    ui.setNotice(!meet
      ? "They are not approaching, so there is no collision. Each momentum stays as it is, and the total was already constant."
      : elastic
        ? "No outside force acts along the line, so total momentum stays the same. In this elastic collision the kinetic energy stays the same as well."
        : "No outside force acts along the line, so total momentum stays the same. They stick and share one velocity. Kinetic energy is smaller afterwards because the collision is not elastic.");
  });
  return ui;
}

function drawMomentumBars(ctx, x, y, width, items) {
  const max = Math.max(4, ...items.map((item) => Math.abs(item.value)));
  items.forEach((item, index) => {
    const row = y + index * 34;
    SimKit.label(ctx, item.label, x, row + 10, SimKit.COL.muted, "left", "middle");
    const origin = x + 70;
    const span = Math.max(40, width - 90);
    const len = (item.value / max) * span * 0.48;
    ctx.fillStyle = item.value >= 0 ? "rgba(62,224,200,0.9)" : "rgba(255,122,69,0.9)";
    ctx.fillRect(len >= 0 ? origin : origin + len, row, Math.abs(len), 18);
    ctx.strokeStyle = SimKit.COL.line;
    ctx.beginPath();
    ctx.moveTo(origin, row - 3);
    ctx.lineTo(origin, row + 22);
    ctx.stroke();
    SimKit.label(ctx, SimKit.num(item.value, 2), origin + span * 0.5 + 8, row + 9, SimKit.COL.ink, "left", "middle");
  });
}

function drawCart(ctx, x, ground, color, name) {
  SimKit.roundRect(ctx, x - 28, ground - 36, 56, 30, 5);
  ctx.fillStyle = SimKit.COL.mass;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  SimKit.label(ctx, name, x, ground - 18, SimKit.COL.ink, "center");
}

SimScenes.seesaw = function seesaw(host, topicId) {
  if (topicId === "1.16") return balanceScene(host);
  return momentScene(host);
};

function momentScene(host) {
  const ui = SimKit.stage(host, {
    aria: "Moment of a force. The distance is the perpendicular distance from the pivot to the line of the force.",
    size: "tall",
  });
  ui.slider({ key: "force", label: "Force F", min: 5, max: 80, step: 1, value: 30, digits: 0, unit: "N" });
  ui.slider({ key: "distance", label: "Distance along beam", min: 0.15, max: 1.4, step: 0.01, value: 0.8, digits: 2, unit: "m" });
  ui.slider({ key: "angle", label: "Angle to beam θ", min: 0, max: 180, step: 1, value: 90, digits: 0, unit: "°" });
  ui.pointer({
    down(_event, point) { aim(point); },
    move(_event, point, _el, held) { if (held) aim(point); },
  });

  function aim(point) {
    const pivot = { x: 90, y: point.h * 0.58 };
    const scale = Math.min(220, (point.w - 180) / 1.5);
    const ax = pivot.x + ui.state.distance * scale;
    const angle = Math.atan2(point.y - pivot.y, point.x - ax);
    let degrees = angle * 180 / Math.PI;
    if (degrees < 0) degrees += 360;
    ui.setKey("angle", Math.max(0, Math.min(180, degrees)));
    ui.requestDraw();
  }

  ui.setDraw(() => {
    const { w, h, ctx } = ui.fit2d();
    const theta = ui.state.angle * Math.PI / 180;
    const perp = ui.state.distance * Math.sin(theta);
    const moment = ui.state.force * perp;
    const pivot = { x: 92, y: h * 0.6 };
    const scale = Math.min(230, (w - 200) / 1.5);
    const ax = pivot.x + ui.state.distance * scale;
    const ay = pivot.y;
    ctx.strokeStyle = SimKit.COL.muted;
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.lineTo(pivot.x + 1.5 * scale, pivot.y);
    ctx.stroke();
    ctx.fillStyle = SimKit.COL.gold;
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y + 8);
    ctx.lineTo(pivot.x - 12, pivot.y + 28);
    ctx.lineTo(pivot.x + 12, pivot.y + 28);
    ctx.fill();
    const ux = Math.cos(theta);
    const uy = Math.sin(theta);
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = "rgba(231,238,246,0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ax - ux * 80, ay - uy * 80);
    ctx.lineTo(ax + ux * 160, ay + uy * 160);
    ctx.stroke();
    ctx.restore();
    SimKit.arrow(ctx, ax, ay, ax + ux * (36 + ui.state.force), ay + uy * (36 + ui.state.force), SimKit.COL.amber, 2.6);
    const hx = pivot.x + ui.state.distance * scale * Math.sin(theta) * Math.sin(theta);
    const hy = pivot.y - ui.state.distance * scale * Math.sin(theta) * Math.cos(theta);
    ctx.strokeStyle = SimKit.COL.cyan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    SimKit.label(ctx, "x", (pivot.x + hx) / 2, (pivot.y + hy) / 2 - 12, SimKit.COL.cyan, "center");
    SimKit.label(ctx, "pivot", pivot.x, pivot.y + 42, SimKit.COL.gold, "center");
    SimKit.label(ctx, "F", ax + ux * (48 + ui.state.force), ay + uy * (48 + ui.state.force), SimKit.COL.amber, "center");
    ui.setMetrics([
      { label: "Perpendicular x", value: `${SimKit.num(perp, 3)} m` },
      { label: "Moment Fx", value: `${SimKit.num(moment, 2)} N m` },
      { label: "Sense", value: moment < 0.05 ? "none" : "clockwise" },
    ]);
    ui.setNotice("The moment is F times the perpendicular distance from the pivot to the line of the force. When the force points along the beam, that distance is zero and the moment is zero.");
  });
  return ui;
}

function balanceScene(host) {
  const ui = SimKit.stage(host, {
    aria: "A beam in balance, and a block that topples when the weight falls outside the base.",
    size: "tall",
  });
  ui.choice({
    key: "mode",
    value: "balance",
    label: "Model",
    options: [
      { id: "balance", label: "Moments" },
      { id: "topple", label: "Toppling" },
    ],
  });
  ui.slider({ key: "pivot", label: "Pivot from left", min: 0.3, max: 0.9, step: 0.01, value: 0.6, digits: 2, unit: "m" });
  ui.slider({ key: "w1", label: "Left weight", min: 2, max: 60, step: 1, value: 24, digits: 0, unit: "N" });
  ui.slider({ key: "x1", label: "Left position", min: 0.05, max: 0.55, step: 0.01, value: 0.15, digits: 2, unit: "m" });
  ui.slider({ key: "w2", label: "Right weight", min: 2, max: 60, step: 1, value: 16, digits: 0, unit: "N" });
  ui.slider({ key: "x2", label: "Right position", min: 0.65, max: 1.15, step: 0.01, value: 1.05, digits: 2, unit: "m" });
  ui.slider({ key: "wb", label: "Beam weight", min: 4, max: 40, step: 1, value: 18, digits: 0, unit: "N" });
  ui.slider({ key: "width", label: "Block width", min: 0.2, max: 1.2, step: 0.01, value: 0.5, digits: 2, unit: "m" });
  ui.slider({ key: "height", label: "Block height", min: 0.2, max: 1.4, step: 0.01, value: 0.8, digits: 2, unit: "m" });
  ui.slider({ key: "tilt", label: "Tilt", min: 0, max: 50, step: 1, value: 18, digits: 0, unit: "°" });
  const L = 1.2;
  let theta = 0;
  let omega = 0;
  const view = window.Sim3D && Sim3D.ok()
    ? Sim3D.attach(ui, { target: [0, 0.15, 0], radius: 4.5, yaw: 0.4, pitch: 0.24 })
    : null;
  ui.loop((dt) => {
    if (ui.state.mode !== "balance") {
      ui.requestDraw();
      return;
    }
    const net = momentNet(ui.state, L);
    omega = (omega + (net / 0.45) * dt) * 0.88;
    theta += omega * dt;
    theta = Math.max(-0.22, Math.min(0.22, theta));
    if (Math.abs(net) < 0.35) {
      theta *= 0.86;
      omega *= 0.7;
    }
    ui.requestDraw();
  });

  ui.setDraw(() => {
    const balanceKeys = new Set(["pivot", "w1", "x1", "w2", "x2", "wb"]);
    host.querySelectorAll(".sim-slider").forEach((row) => {
      const key = row.dataset.key;
      if (!key) return;
      row.hidden = ui.state.mode === "balance" ? !balanceKeys.has(key) : balanceKeys.has(key);
    });
    if (ui.state.mode === "topple") {
      const tilt = ui.state.tilt * Math.PI / 180;
      const critical = Math.atan(ui.state.width / ui.state.height);
      const toppling = tilt > critical + 1e-4;
      ui.setMetrics([
        { label: "Tilt", value: `${SimKit.num(ui.state.tilt, 0)}°` },
        { label: "Critical angle", value: `${SimKit.num(critical * 180 / Math.PI, 1)}°` },
        { label: "Centre of gravity", value: toppling ? "outside the base" : "inside the base" },
      ]);
      ui.setNotice("The whole weight acts through the centre of gravity. The block topples when the vertical line from that point falls outside the base.");
      if (view) {
        Sim3D.syncSeesaw(view, {
          mode: "topple",
          width: ui.state.width,
          height: ui.state.height,
          tilt,
          toppling,
        });
        const overlay = ui.fitOverlay();
        SimKit.label(overlay.ctx, "Drag to turn the view", 16, 22, SimKit.COL.muted);
        return;
      }
      drawTopple2d(ui.fit2d(), ui.state, critical, toppling);
      return;
    }
    const x1 = Math.min(ui.state.x1, ui.state.pivot - 0.04);
    const x2 = Math.max(ui.state.x2, ui.state.pivot + 0.04);
    const state = { ...ui.state, x1, x2 };
    const parts = momentParts(state, L);
    ui.setMetrics([
      { label: "Anticlockwise", value: `${SimKit.num(parts.acw, 2)} N m` },
      { label: "Clockwise", value: `${SimKit.num(parts.cw, 2)} N m` },
      { label: "Difference", value: `${SimKit.num(parts.cw - parts.acw, 2)} N m` },
      { label: "Beam centre", value: `${SimKit.num(L / 2, 2)} m` },
    ]);
    ui.setNotice(Math.abs(parts.cw - parts.acw) < 0.4
      ? "The beam's weight acts at the centre of gravity. Clockwise and anticlockwise moments about the pivot match, so the beam stays level."
      : "The beam's weight acts at the centre of gravity. For balance, the clockwise total has to equal the anticlockwise total about the same pivot.");
    if (view) {
      Sim3D.syncSeesaw(view, {
        mode: "beam",
        L,
        p: state.pivot,
        x1,
        x2,
        W1: state.w1,
        W2: state.w2,
        Wb: state.wb,
        theta,
      });
      return;
    }
    drawBeam2d(ui.fit2d(), state, L, parts, theta);
  });
  return ui;
}

function momentParts(state, length) {
  const centre = length / 2;
  const leftArm = Math.max(0, state.pivot - state.x1);
  const rightArm = Math.max(0, state.x2 - state.pivot);
  let acw = state.w1 * leftArm;
  let cw = state.w2 * rightArm;
  if (centre < state.pivot) acw += state.wb * (state.pivot - centre);
  else cw += state.wb * (centre - state.pivot);
  return { acw, cw };
}

function momentNet(state, length) {
  const x1 = Math.min(state.x1, state.pivot - 0.04);
  const x2 = Math.max(state.x2, state.pivot + 0.04);
  const parts = momentParts({ ...state, x1, x2 }, length);
  return parts.cw - parts.acw;
}

function drawBeam2d(fit, state, length, parts, theta) {
  const { w, h, ctx } = fit;
  const y = h * 0.48;
  const left = 50;
  const scale = (w - 100) / length;
  const pivotX = left + state.pivot * scale;
  ctx.save();
  ctx.translate(pivotX, y);
  ctx.rotate(theta);
  ctx.strokeStyle = SimKit.COL.muted;
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-state.pivot * scale, 0);
  ctx.lineTo((length - state.pivot) * scale, 0);
  ctx.stroke();
  ctx.fillStyle = SimKit.COL.gold;
  ctx.beginPath();
  ctx.arc((length / 2 - state.pivot) * scale, -10, 5, 0, Math.PI * 2);
  ctx.fill();
  hang(ctx, (state.x1 - state.pivot) * scale, SimKit.COL.cyan);
  hang(ctx, (state.x2 - state.pivot) * scale, SimKit.COL.amber);
  ctx.restore();
  ctx.fillStyle = SimKit.COL.gold;
  ctx.beginPath();
  ctx.moveTo(pivotX, y + 6);
  ctx.lineTo(pivotX - 12, y + 30);
  ctx.lineTo(pivotX + 12, y + 30);
  ctx.fill();
  SimKit.label(ctx, "centre of gravity", left + (length / 2) * scale, y - 36, SimKit.COL.gold, "center");
  SimKit.label(ctx, `anticlockwise ${SimKit.num(parts.acw, 1)} N m`, 20, h - 28, SimKit.COL.cyan);
  SimKit.label(ctx, `clockwise ${SimKit.num(parts.cw, 1)} N m`, w - 20, h - 28, SimKit.COL.amber, "right");
}

function hang(ctx, x, color) {
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x, 28);
  ctx.stroke();
  SimKit.roundRect(ctx, x - 12, 28, 24, 18, 3);
  ctx.fillStyle = SimKit.COL.mass;
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTopple2d(fit, state, critical, toppling) {
  const { w, h, ctx } = fit;
  const tilt = state.tilt * Math.PI / 180;
  const cx = w * 0.42;
  const cy = h * 0.72;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(tilt);
  ctx.strokeStyle = SimKit.COL.muted;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-160, 0);
  ctx.lineTo(170, 0);
  ctx.stroke();
  const bw = 70 + state.width * 50;
  const bh = 50 + state.height * 70;
  ctx.save();
  if (toppling) ctx.rotate(0.35);
  SimKit.roundRect(ctx, -bw / 2, -bh, bw, bh, 4);
  ctx.fillStyle = SimKit.COL.mass;
  ctx.fill();
  ctx.strokeStyle = toppling ? SimKit.COL.amber : SimKit.COL.cyan;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = SimKit.COL.gold;
  ctx.beginPath();
  ctx.arc(0, -bh / 2, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
  SimKit.label(ctx, toppling ? "outside the base" : "inside the base", cx, 36, toppling ? SimKit.COL.amber : SimKit.COL.gold, "center");
  SimKit.label(ctx, `critical ${SimKit.num(critical * 180 / Math.PI, 1)}°`, cx, 56, SimKit.COL.muted, "center");
}
