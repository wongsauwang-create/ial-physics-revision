/* Work, energy, power and efficiency. */

SimScenes.energy = function energy(host, topicId) {
  if (topicId === "1.18") return kineticScene(host);
  if (topicId === "1.19") return gravScene(host);
  if (topicId === "1.20") return conserveScene(host);
  return workScene(host);
};

function workScene(host) {
  const ui = SimKit.stage(host, {
    aria: "Work done by a force. Only the component along the displacement counts.",
    size: "tall",
  });
  ui.slider({ key: "force", label: "Force F", min: 0, max: 80, step: 1, value: 25, digits: 0, unit: "N" });
  ui.slider({ key: "distance", label: "Distance s", min: 0, max: 8, step: 0.1, value: 3, digits: 1, unit: "m" });
  ui.slider({ key: "angle", label: "Angle θ", min: 0, max: 180, step: 1, value: 35, digits: 0, unit: "°" });
  ui.setDraw(() => {
    const { w, h, ctx } = ui.fit2d();
    const theta = ui.state.angle * Math.PI / 180;
    const along = ui.state.force * Math.cos(theta);
    const work = along * ui.state.distance;
    const ground = h * 0.7;
    const x0 = 70;
    const x1 = x0 + Math.min(w * 0.42, ui.state.distance * 28);
    ctx.strokeStyle = SimKit.COL.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(30, ground);
    ctx.lineTo(w - 24, ground);
    ctx.stroke();
    SimKit.arrow(ctx, x0, ground - 56, x1, ground - 56, SimKit.COL.cyan, 2.4);
    SimKit.label(ctx, "s", (x0 + x1) / 2, ground - 72, SimKit.COL.cyan, "center");
    SimKit.roundRect(ctx, x1, ground - 48, 64, 44, 6);
    ctx.fillStyle = SimKit.COL.mass;
    ctx.fill();
    ctx.strokeStyle = SimKit.COL.gold;
    ctx.stroke();
    const cx = x1 + 18;
    const cy = ground - 70;
    const len = 36 + ui.state.force * 1.1;
    SimKit.arrow(ctx, cx, cy, cx + Math.cos(theta) * len, cy - Math.sin(theta) * len, SimKit.COL.amber, 2.6);
    SimKit.arrow(ctx, cx, cy, cx + along * 1.1, cy, SimKit.COL.gold, 2.2);
    SimKit.label(ctx, "F", cx + Math.cos(theta) * len + 8, cy - Math.sin(theta) * len, SimKit.COL.amber);
    SimKit.label(ctx, "F cos θ", cx + along * 1.1, cy + 16, SimKit.COL.gold, "left");
    ui.setMetrics([
      { label: "F cos θ", value: `${SimKit.num(along, 1)} N` },
      { label: "W = Fs cos θ", value: `${SimKit.num(work, 1)} J` },
      { label: "Angle", value: `${SimKit.num(ui.state.angle, 0)}°` },
    ]);
    ui.setNotice(Math.abs(ui.state.angle - 90) < 1
      ? "The force is square to the displacement, so the component along s is zero and no work is done."
      : "Work uses the component of the force along the displacement, F cos θ. At 90° that component is zero. Past 90° the work is negative because the force opposes the displacement.");
  });
  return ui;
}

function kineticScene(host) {
  const ui = SimKit.stage(host, {
    aria: "Kinetic energy is one half m v squared. Doubling speed multiplies the energy by four.",
    size: "tall",
  });
  ui.slider({ key: "mass", label: "Mass m", min: 0.2, max: 12, step: 0.1, value: 2, digits: 1, unit: "kg" });
  ui.slider({ key: "speed", label: "Speed v", min: 0, max: 16, step: 0.1, value: 4, digits: 1, unit: "m s⁻¹" });
  ui.setDraw(() => {
    const { w, h, ctx } = ui.fit2d();
    const ke = 0.5 * ui.state.mass * ui.state.speed * ui.state.speed;
    const doubled = 0.5 * ui.state.mass * (2 * ui.state.speed) ** 2;
    const ground = h * 0.72;
    const x = 80 + ui.state.speed * 8;
    ctx.strokeStyle = SimKit.COL.line;
    ctx.beginPath();
    ctx.moveTo(24, ground);
    ctx.lineTo(w * 0.5, ground);
    ctx.stroke();
    SimKit.roundRect(ctx, x, ground - 36, 62, 32, 6);
    ctx.fillStyle = SimKit.COL.mass;
    ctx.fill();
    ctx.strokeStyle = SimKit.COL.cyan;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (ui.state.speed > 0) {
      SimKit.arrow(ctx, x + 62, ground - 48, x + 62 + ui.state.speed * 6, ground - 48, SimKit.COL.cyan, 2.4);
    }
    drawBars(ctx, w * 0.62, 40, h - 70, [
      { label: "this speed", value: ke, color: SimKit.COL.cyan },
      { label: "double speed", value: doubled, color: SimKit.COL.gold },
    ]);
    ui.setMetrics([
      { label: "Eₖ = ½mv²", value: `${SimKit.num(ke, 1)} J` },
      { label: "At 2v", value: `${SimKit.num(doubled, 1)} J` },
      { label: "Ratio", value: ui.state.speed === 0 ? "—" : SimKit.num(doubled / ke, 2) },
    ]);
    ui.setNotice("Kinetic energy depends on the speed squared. Doubling the speed multiplies the energy by four. The direction of the velocity does not appear, because kinetic energy is a scalar.");
  });
  return ui;
}

function gravScene(host) {
  const ui = SimKit.stage(host, {
    aria: "Change in gravitational potential energy is m g delta h.",
    size: "tall",
  });
  ui.slider({ key: "mass", label: "Mass m", min: 0.2, max: 10, step: 0.1, value: 2, digits: 1, unit: "kg" });
  ui.slider({ key: "height", label: "Height change Δh", min: -4, max: 4, step: 0.05, value: 1.5, digits: 2, unit: "m" });
  ui.setDraw(() => {
    const { w, h, ctx } = ui.fit2d();
    const energy = ui.state.mass * SimKit.G * ui.state.height;
    const base = h * 0.78;
    const scale = Math.min(28, (base - 50) / 4);
    const y0 = base - 1.2 * scale;
    const y1 = y0 - ui.state.height * scale;
    ctx.strokeStyle = SimKit.COL.line;
    ctx.beginPath();
    ctx.moveTo(40, base);
    ctx.lineTo(w * 0.55, base);
    ctx.stroke();
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(70, y0);
    ctx.lineTo(w * 0.5, y0);
    ctx.stroke();
    ctx.setLineDash([]);
    SimKit.label(ctx, "start", 76, y0 - 10, SimKit.COL.muted);
    SimKit.roundRect(ctx, 120, y1 - 28, 56, 28, 5);
    ctx.fillStyle = SimKit.COL.mass;
    ctx.fill();
    ctx.strokeStyle = SimKit.COL.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
    SimKit.arrow(ctx, 210, y0, 210, y1, SimKit.COL.cyan, 2.4);
    SimKit.label(ctx, "Δh", 222, (y0 + y1) / 2, SimKit.COL.cyan);
    ui.setMetrics([
      { label: "Δh", value: `${SimKit.num(ui.state.height, 2)} m` },
      { label: "mgΔh", value: `${SimKit.num(energy, 1)} J` },
      { label: "g", value: "9.81 N kg⁻¹" },
    ]);
    ui.setNotice(ui.state.height >= 0
      ? "ΔEgrav = mgΔh. Δh is the change in height. Lifting the mass increases the gravitational store."
      : "ΔEgrav = mgΔh. A negative height change means the mass has gone down, so the gravitational store decreases.");
  });
  return ui;
}

function conserveScene(host) {
  const ui = SimKit.stage(host, {
    aria: "Energy transfers down a ramp. The total stays the same.",
    size: "tall",
  });
  ui.slider({ key: "mass", label: "Mass m", min: 0.2, max: 8, step: 0.1, value: 1.5, digits: 1, unit: "kg" });
  ui.slider({ key: "h0", label: "Start height", min: 0.4, max: 5, step: 0.1, value: 2.5, digits: 1, unit: "m" });
  ui.slider({ key: "progress", label: "Position down", min: 0, max: 1, step: 0.01, value: 0.35, digits: 2, unit: "" });
  ui.slider({ key: "waste", label: "Wasted fraction", min: 0, max: 0.6, step: 0.01, value: 0, digits: 2, unit: "" });
  ui.pointer({
    down(_event, point) { ui.setKey("progress", Math.max(0, Math.min(1, point.x / point.w))); ui.requestDraw(); },
    move(_event, point, _el, held) {
      if (!held) return;
      ui.setKey("progress", Math.max(0, Math.min(1, point.x / point.w)));
      ui.requestDraw();
    },
  });
  ui.setDraw(() => {
    const { w, h, ctx } = ui.fit2d();
    const height = ui.state.h0 * (1 - ui.state.progress);
    const lost = ui.state.mass * SimKit.G * (ui.state.h0 - height);
    const thermal = ui.state.waste * lost;
    const kinetic = lost - thermal;
    const grav = ui.state.mass * SimKit.G * height;
    const total = grav + kinetic + thermal;
    const speed = ui.state.mass > 0 ? Math.sqrt(Math.max(0, 2 * kinetic / ui.state.mass)) : 0;
    const x0 = 46;
    const x1 = w * 0.58;
    const yTop = 42;
    const yBot = h * 0.7;
    ctx.strokeStyle = SimKit.COL.muted;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x0, yTop);
    ctx.lineTo(x1, yBot);
    ctx.lineTo(w * 0.72, yBot);
    ctx.stroke();
    const x = x0 + (x1 - x0) * ui.state.progress;
    const y = yTop + (yBot - yTop) * ui.state.progress;
    SimKit.roundRect(ctx, x - 16, y - 28, 32, 22, 4);
    ctx.fillStyle = SimKit.COL.mass;
    ctx.fill();
    ctx.strokeStyle = SimKit.COL.cyan;
    ctx.stroke();
    drawBars(ctx, w * 0.76, 36, h * 0.62, [
      { label: "grav", value: grav, color: SimKit.COL.gold },
      { label: "kinetic", value: kinetic, color: SimKit.COL.cyan },
      { label: "thermal", value: thermal, color: SimKit.COL.amber },
    ]);
    ui.setMetrics([
      { label: "Height", value: `${SimKit.num(height, 2)} m` },
      { label: "Gravitational", value: `${SimKit.num(grav, 1)} J` },
      { label: "Kinetic", value: `${SimKit.num(kinetic, 1)} J` },
      { label: "Thermal", value: `${SimKit.num(thermal, 1)} J` },
      { label: "Total", value: `${SimKit.num(total, 1)} J` },
      { label: "Speed", value: `${SimKit.num(speed, 2)} m s⁻¹` },
    ]);
    ui.setNotice(ui.state.waste === 0
      ? "The total stays the same. With no waste, the gravitational store lost becomes kinetic energy, and the speed is the square root of 2gΔh."
      : "The total still stays the same. Some of the gravitational store has moved to the thermal store, so the kinetic gain is smaller.");
  });
  return ui;
}

function drawBars(ctx, x, y, height, items) {
  const max = Math.max(1, ...items.map((item) => item.value));
  const gap = 16;
  const width = 36;
  items.forEach((item, index) => {
    const bx = x + index * (width + gap);
    const bh = (Math.max(0, item.value) / max) * (height - 28);
    ctx.fillStyle = item.color;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(bx, y + height - bh, width, bh);
    ctx.globalAlpha = 1;
    SimKit.label(ctx, item.label, bx + width / 2, y + height + 8, SimKit.COL.muted, "center", "top");
  });
}

SimScenes.power = function power(host, topicId) {
  if (topicId === "1.22") return efficiencyScene(host);
  return powerScene(host);
};

function powerScene(host) {
  const ui = SimKit.stage(host, {
    aria: "Power is energy transferred each second. For a steady force at steady speed, P = Fv.",
    size: "tall",
  });
  ui.slider({ key: "force", label: "Force F", min: 0, max: 400, step: 5, value: 120, digits: 0, unit: "N" });
  ui.slider({ key: "speed", label: "Speed v", min: 0, max: 8, step: 0.1, value: 2, digits: 1, unit: "m s⁻¹" });
  let time = 0;
  let playing = false;
  const play = ui.button("Run", (button) => {
    playing = !playing;
    button.textContent = playing ? "Pause" : "Run";
    button.classList.toggle("is-on", playing);
    if (playing) ui.loop(step);
    else ui.stopLoop();
  });
  ui.button("Reset time", () => {
    time = 0;
    ui.requestDraw();
  });

  function step(dt) {
    time += dt;
    ui.requestDraw();
  }

  ui.setDraw(() => {
    const { w, h, ctx } = ui.fit2d();
    const power = ui.state.force * ui.state.speed;
    const energy = power * time;
    const lifted = ui.state.speed * time;
    const ground = h * 0.78;
    const x = w * 0.28;
    const y = ground - 30 - (lifted % 2.2) * 40;
    ctx.strokeStyle = SimKit.COL.muted;
    ctx.beginPath();
    ctx.moveTo(x + 28, 30);
    ctx.lineTo(x + 28, y);
    ctx.stroke();
    SimKit.roundRect(ctx, x, y, 56, 36, 5);
    ctx.fillStyle = SimKit.COL.mass;
    ctx.fill();
    ctx.strokeStyle = SimKit.COL.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
    SimKit.arrow(ctx, x + 28, y + 8, x + 28, y - 36, SimKit.COL.cyan, 2.6);
    SimKit.label(ctx, "F", x + 40, y - 20, SimKit.COL.cyan);
    SimKit.label(ctx, "load rising at v", x - 10, 28, SimKit.COL.muted);
    ui.setMetrics([
      { label: "P = Fv", value: `${SimKit.num(power, 1)} W` },
      { label: "Time", value: `${SimKit.num(time, 1)} s` },
      { label: "E = Pt", value: `${SimKit.num(energy, 0)} J` },
      { label: "Height gained", value: `${SimKit.num(lifted, 2)} m` },
    ]);
    ui.setNotice("Power is the energy transferred each second. Here the force and the velocity stay constant and point the same way, so P = Fv as well as P = E/t.");
  });
  return ui;
}

function efficiencyScene(host) {
  const ui = SimKit.stage(host, {
    aria: "Efficiency is useful output divided by total input. It cannot exceed 1.",
    size: "tall",
  });
  ui.slider({ key: "input", label: "Input power", min: 20, max: 500, step: 5, value: 300, digits: 0, unit: "W" });
  ui.slider({ key: "useful", label: "Useful power", min: 0, max: 500, step: 5, value: 240, digits: 0, unit: "W" });
  let time = 0;
  let playing = false;
  const play = ui.button("Run", (button) => {
    playing = !playing;
    button.textContent = playing ? "Pause" : "Run";
    button.classList.toggle("is-on", playing);
    if (playing) ui.loop((dt) => { time += dt; ui.requestDraw(); });
    else ui.stopLoop();
  });
  ui.button("Reset time", () => { time = 0; ui.requestDraw(); });
  ui.setDraw(() => {
    if (ui.state.useful > ui.state.input) ui.setKey("useful", ui.state.input);
    const input = ui.state.input;
    const useful = Math.min(ui.state.useful, input);
    const wasted = input - useful;
    const efficiency = input > 0 ? useful / input : 0;
    const { w, h, ctx } = ui.fit2d();
    const x = 70;
    const y = 70;
    const width = Math.min(280, w - 160);
    const scale = (h * 0.45) / Math.max(input, 1);
    ctx.fillStyle = SimKit.COL.cyan;
    ctx.fillRect(x, y, width, useful * scale);
    ctx.fillStyle = SimKit.COL.amber;
    ctx.fillRect(x, y + useful * scale, width * 0.62, wasted * scale);
    ctx.strokeStyle = SimKit.COL.line;
    ctx.strokeRect(x, y, width, input * scale);
    SimKit.label(ctx, "useful", x + width + 10, y + Math.max(10, useful * scale * 0.5), SimKit.COL.cyan);
    SimKit.label(ctx, "wasted", x + width * 0.62 + 10, y + useful * scale + Math.max(8, wasted * scale * 0.5), SimKit.COL.amber);
    ui.setMetrics([
      { label: "Input", value: `${SimKit.num(input, 0)} W` },
      { label: "Useful", value: `${SimKit.num(useful, 0)} W` },
      { label: "Wasted", value: `${SimKit.num(wasted, 0)} W` },
      { label: "Efficiency", value: SimKit.num(efficiency, 3) },
      { label: "Useful energy", value: `${SimKit.num(useful * time, 0)} J` },
      { label: "Input energy", value: `${SimKit.num(input * time, 0)} J` },
    ]);
    ui.setNotice("Efficiency is useful output divided by total input. It has no unit and cannot exceed 1. While both powers stay steady, the ratio stays the same as time passes.");
  });
  return ui;
}
