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
    const ground = h * 0.92;
    const blockW = Math.min(360, w * 0.5);
    const blockH = Math.min(214, h * 0.5);
    const travel = (ui.state.distance / Math.max(ui.state.distance, 3)) * (w * 0.42);
    const x0 = 36;
    const x1 = Math.min(Math.max(72, x0 + travel * 0.35), w * 0.28);
    ctx.fillStyle = "#121922";
    ctx.fillRect(0, ground, w, h - ground);
    ctx.strokeStyle = SimKit.COL.line;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(20, ground);
    ctx.lineTo(w - 20, ground);
    ctx.stroke();
    SimKit.roundRect(ctx, x1, ground - blockH, blockW, blockH, 10);
    ctx.fillStyle = SimKit.COL.mass;
    ctx.fill();
    ctx.strokeStyle = SimKit.COL.gold;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    const cx = x1 + blockW * 0.42;
    const cy = ground - blockH;
    const sY = Math.max(96, cy - 86);
    const sEnd = Math.max(x0 + 120, Math.min(w * 0.7, x1 + blockW * 0.72));
    SimKit.arrow(ctx, x0, sY, sEnd, sY, SimKit.COL.cyan, 3.2);
    SimKit.label(ctx, "s", (x0 + sEnd) / 2, sY - 16, SimKit.COL.cyan, "center");
    let len = Math.max(h * 0.36, (ui.state.force / 80) * h * 0.62);
    const plateLeft = w - 176;
    const plateBottom = 96;
    for (let guard = 0; guard < 10; guard += 1) {
      const tx = cx + Math.cos(theta) * len;
      const ty = cy - Math.sin(theta) * len;
      const hitsPlate = tx > plateLeft && ty < plateBottom;
      const off = tx < 20 || tx > w - 28 || ty < 18 || ty > ground - 12;
      if (!hitsPlate && !off) break;
      len *= 0.84;
    }
    const tipX = cx + Math.cos(theta) * len;
    const tipY = cy - Math.sin(theta) * len;
    SimKit.arrow(ctx, cx, cy, tipX, tipY, SimKit.COL.amber, 3.4);
    const alongLen = Math.max(-blockW * 0.7, Math.min(blockW * 0.7, (along / 80) * blockW));
    const compY = cy - 40;
    SimKit.arrow(ctx, cx, compY, cx + alongLen, compY, SimKit.COL.gold, 3);
    const offX = -Math.sin(theta) * 18;
    const offY = -Math.cos(theta) * 18;
    SimKit.label(ctx, "F", Math.max(16, Math.min(w - 24, tipX + offX)), Math.max(20, Math.min(h - 20, tipY + offY)), SimKit.COL.amber, "left");
    const compLabel = `F cos θ  ${SimKit.num(along, 1)} N`;
    const compX = cx + alongLen + (alongLen >= 0 ? 10 : -10);
    SimKit.label(ctx, compLabel, Math.max(12, Math.min(w - 12, compX)), compY + 18, SimKit.COL.gold, alongLen >= 0 ? "left" : "right");
    SimKit.plate(ctx, [
      `W = Fs cos θ`,
      `${SimKit.num(work, 1)} J`,
      `θ  ${SimKit.num(ui.state.angle, 0)}°`,
    ], w - 16, 16, "right");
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
    const bars = drawBars(ctx, w, 28, h - 44, [
      { label: "this speed", value: ke, color: SimKit.COL.cyan },
      { label: "double speed", value: doubled, color: SimKit.COL.gold },
    ]);
    const ground = h * 0.72;
    const blockW = Math.min(132, Math.max(88, (bars.left - 48) * 0.55));
    const blockH = Math.min(76, h * 0.2);
    const run = Math.max(24, bars.left - blockW - 70);
    const x = 36 + (ui.state.speed / 16) * run;
    ctx.fillStyle = "#121922";
    ctx.fillRect(0, ground, bars.left - 8, h - ground);
    ctx.strokeStyle = SimKit.COL.line;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(20, ground);
    ctx.lineTo(bars.left - 12, ground);
    ctx.stroke();
    SimKit.roundRect(ctx, x, ground - blockH, blockW, blockH, 8);
    ctx.fillStyle = SimKit.COL.mass;
    ctx.fill();
    ctx.strokeStyle = SimKit.COL.cyan;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    if (ui.state.speed > 0) {
      const reach = Math.min(bars.left - 24, x + blockW + 16 + ui.state.speed * 10);
      SimKit.arrow(ctx, x + blockW, ground - blockH - 16, reach, ground - blockH - 16, SimKit.COL.cyan, 3);
      SimKit.label(ctx, `${SimKit.num(ui.state.speed, 1)} m s⁻¹`, Math.min(bars.left - 16, reach + 8), ground - blockH - 34, SimKit.COL.cyan, reach > bars.left - 90 ? "right" : "left");
    }
    SimKit.label(ctx, `${SimKit.num(ui.state.mass, 1)} kg`, x + blockW / 2, ground - blockH / 2, SimKit.COL.ink, "center");
    SimKit.plate(ctx, [
      `Eₖ = ½mv²`,
      `${SimKit.num(ke, 1)} J`,
      `at 2v  ${SimKit.num(doubled, 1)} J`,
    ], 16, 16);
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
    const blockW = Math.min(400, w * 0.5);
    const blockH = Math.min(176, h * 0.42);
    const blockX = w * 0.05;
    const topPad = 76;
    const botPad = 26;
    const extent = Math.max(0.6, Math.abs(ui.state.height) * 1.05);
    const usable = Math.max(120, h - topPad - botPad - blockH);
    const pxPerM = usable / extent;
    const y0 = ui.state.height >= 0 ? h - botPad : topPad + blockH;
    const y1 = y0 - ui.state.height * pxPerM;
    const scaleX = Math.min(w * 0.72, w - 168);
    const arrowX = Math.min(scaleX - 56, blockX + blockW + 48);
    ctx.strokeStyle = SimKit.COL.line;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(28, h - botPad);
    ctx.lineTo(scaleX + 28, h - botPad);
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(36, y0);
    ctx.lineTo(arrowX - 14, y0);
    ctx.stroke();
    ctx.restore();
    SimKit.label(ctx, "start", 44, y0 - 14, SimKit.COL.muted);
    const blockTop = Math.max(topPad, Math.min(h - botPad - blockH, y1 - blockH));
    SimKit.roundRect(ctx, blockX, blockTop, blockW, blockH, 10);
    ctx.fillStyle = SimKit.COL.mass;
    ctx.fill();
    ctx.strokeStyle = SimKit.COL.gold;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    SimKit.arrow(ctx, arrowX, y0, arrowX, y1, SimKit.COL.cyan, 3.4);
    const labelY = (y0 + y1) / 2;
    const labelX = arrowX + 12 < scaleX - 8 ? arrowX + 12 : arrowX - 8;
    SimKit.label(ctx, `Δh  ${SimKit.num(ui.state.height, 2)} m`, labelX, labelY, SimKit.COL.cyan, labelX < arrowX ? "right" : "left");
    drawHeightScale(ctx, scaleX, y0, pxPerM, ui.state.height, topPad, h - botPad);
    SimKit.plate(ctx, [
      `mgΔh`,
      `${SimKit.num(energy, 1)} J`,
      `g  9.81 N kg⁻¹`,
    ], w - 16, 16, "right");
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
    const bars = drawBars(ctx, w, 24, h - 36, [
      { label: "grav", value: grav, color: SimKit.COL.gold },
      { label: "kinetic", value: kinetic, color: SimKit.COL.cyan },
      { label: "thermal", value: thermal, color: SimKit.COL.amber },
    ]);
    const x0 = 36;
    const x1 = Math.max(x0 + 90, bars.left - 28);
    const yTop = 48;
    const yBot = h - 52;
    ctx.strokeStyle = SimKit.COL.muted;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x0, yTop);
    ctx.lineTo(x1, yBot);
    ctx.lineTo(Math.min(x1 + 48, bars.left - 8), yBot);
    ctx.stroke();
    const x = x0 + (x1 - x0) * ui.state.progress;
    const y = yTop + (yBot - yTop) * ui.state.progress;
    SimKit.roundRect(ctx, x - 26, y - 40, 52, 32, 6);
    ctx.fillStyle = SimKit.COL.mass;
    ctx.fill();
    ctx.strokeStyle = SimKit.COL.cyan;
    ctx.lineWidth = 2.2;
    ctx.stroke();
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

function drawHeightScale(ctx, x, y0, pxPerM, height, topLimit, bottomLimit) {
  const sign = height >= 0 ? 1 : -1;
  const reach = Math.max(Math.abs(height) * pxPerM, 40);
  const yEnd = y0 - sign * reach;
  ctx.save();
  ctx.strokeStyle = "rgba(147,164,184,0.55)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, Math.max(topLimit, Math.min(y0, yEnd)));
  ctx.lineTo(x, Math.min(bottomLimit, Math.max(y0, yEnd)));
  ctx.stroke();
  const step = Math.abs(height) > 3 ? 1 : Math.abs(height) > 1.2 ? 0.5 : 0.25;
  const last = sign * Math.ceil((Math.abs(height) - 1e-6) / step) * step;
  for (let mark = 0; sign > 0 ? mark <= last + 1e-6 : mark >= last - 1e-6; mark += sign * step) {
    const y = y0 - mark * pxPerM;
    if (y < topLimit - 4 || y > bottomLimit + 4) continue;
    ctx.beginPath();
    ctx.moveTo(x - 7, y);
    ctx.lineTo(x + 7, y);
    ctx.stroke();
    SimKit.label(ctx, `${SimKit.num(mark, step < 1 ? 2 : 1)} m`, x + 12, y, mark === 0 ? SimKit.COL.gold : SimKit.COL.ink, "left");
  }
  ctx.restore();
}

function drawBars(ctx, right, top, height, items) {
  const pad = 12;
  ctx.save();
  ctx.font = "600 13px Literata, Georgia, serif";
  const slots = items.map((item) => {
    const labelW = ctx.measureText(item.label).width;
    const valueW = ctx.measureText(SimKit.num(Math.max(0, item.value), 1)).width;
    return Math.max(40, labelW + 8, valueW + 8);
  });
  ctx.restore();
  let gap = 14;
  let used = slots.reduce((sum, slot) => sum + slot, 0) + gap * Math.max(0, items.length - 1);
  while (used > right - pad * 2 && gap > 6) {
    gap -= 2;
    used = slots.reduce((sum, slot) => sum + slot, 0) + gap * Math.max(0, items.length - 1);
  }
  let x = Math.max(pad, right - pad - used);
  const left = x;
  const max = Math.max(1, ...items.map((item) => item.value));
  const barBottom = top + height - 22;
  const barSpan = Math.max(24, barBottom - (top + 18));
  items.forEach((item, index) => {
    const slot = slots[index];
    const barW = Math.min(52, Math.max(22, slot - 10));
    const bx = x + (slot - barW) / 2;
    const bh = (Math.max(0, item.value) / max) * barSpan;
    ctx.fillStyle = item.color;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(bx, barBottom - bh, barW, Math.max(0, bh));
    ctx.globalAlpha = 1;
    SimKit.label(ctx, SimKit.num(item.value, 1), x + slot / 2, barBottom - bh - 6, item.color, "center", "bottom");
    SimKit.label(ctx, item.label, x + slot / 2, barBottom + 6, SimKit.COL.muted, "center", "top");
    x += slot + gap;
  });
  return { left };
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
    const blockW = Math.min(560, Math.max(240, w - 210));
    const blockH = Math.min(200, h * 0.42);
    const railX = 36 + blockW / 2;
    const top = 58;
    const bottom = h - 22;
    const travelRoom = Math.max(36, (bottom - top - blockH) * 0.45);
    const y = bottom - blockH - 16 - ((lifted % 2.2) / 2.2) * travelRoom;
    ctx.strokeStyle = "rgba(147,164,184,0.35)";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(railX, top);
    ctx.lineTo(railX, bottom);
    ctx.stroke();
    SimKit.roundRect(ctx, railX - blockW / 2, y, blockW, blockH, 10);
    ctx.fillStyle = SimKit.COL.mass;
    ctx.fill();
    ctx.strokeStyle = SimKit.COL.gold;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    const room = Math.max(80, y - top - 16);
    const fLen = Math.min(room, Math.max(room * 0.78, (ui.state.force / 400) * room));
    SimKit.arrow(ctx, railX, y + 6, railX, y + 6 - fLen, SimKit.COL.cyan, 3.4);
    SimKit.label(ctx, `F  ${SimKit.num(ui.state.force, 0)} N`, railX + 18, y + 6 - fLen * 0.55, SimKit.COL.cyan);
    SimKit.label(ctx, `v  ${SimKit.num(ui.state.speed, 1)} m s⁻¹`, railX + 18, top + 2, SimKit.COL.muted, "left", "top");
    SimKit.plate(ctx, [
      `P = Fv  ${SimKit.num(power, 1)} W`,
      `t  ${SimKit.num(time, 1)} s`,
      `E = Pt  ${SimKit.num(energy, 0)} J`,
    ], w - 16, 16, "right");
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
    const y = 72;
    const width = Math.min(260, w - 180);
    const scale = (h - y - 20) / Math.max(input, 1);
    ctx.fillStyle = SimKit.COL.cyan;
    ctx.fillRect(x, y, width, useful * scale);
    ctx.fillStyle = SimKit.COL.amber;
    ctx.fillRect(x, y + useful * scale, width * 0.62, wasted * scale);
    ctx.strokeStyle = SimKit.COL.line;
    ctx.strokeRect(x, y, width, input * scale);
    SimKit.label(ctx, `useful  ${SimKit.num(useful, 0)} W`, x + width + 10, y + Math.max(10, useful * scale * 0.5), SimKit.COL.cyan);
    SimKit.label(ctx, `wasted  ${SimKit.num(wasted, 0)} W`, x + width * 0.62 + 10, y + useful * scale + Math.max(8, wasted * scale * 0.5), SimKit.COL.amber);
    SimKit.plate(ctx, [
      `efficiency  ${SimKit.num(efficiency, 3)}`,
      `input  ${SimKit.num(input, 0)} W`,
    ], w - 16, 16, "right");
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
