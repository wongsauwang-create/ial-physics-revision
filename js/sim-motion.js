/* Motion simulations: suvat, graphs, vectors, and projectile components. */
const SimScenes = window.SimScenes || (window.SimScenes = {});

function motionJourney(p) {
  const tA = Math.max(0.4, p.tA);
  const tB = Math.max(0, p.tB);
  const tC = Math.max(0.4, p.tC);
  const v1 = p.v1;
  const v2 = p.v2;
  const aA = v1 / tA;
  const aC = (v2 - v1) / tC;
  const sA = 0.5 * aA * tA * tA;
  const sB = sA + v1 * tB;
  const T = tA + tB + tC;
  function at(time) {
    const t = Math.max(0, Math.min(T, time));
    if (t <= tA) {
      return { t, s: 0.5 * aA * t * t, v: aA * t, a: aA, phase: "speeding up" };
    }
    if (t <= tA + tB) {
      const tau = t - tA;
      return { t, s: sA + v1 * tau, v: v1, a: 0, phase: "steady speed" };
    }
    const tau = t - tA - tB;
    return {
      t,
      s: sB + v1 * tau + 0.5 * aC * tau * tau,
      v: v1 + aC * tau,
      a: aC,
      phase: "velocity changing",
    };
  }
  return { tA, tB, tC, v1, v2, aA, aC, T, at };
}

function signedParts(t0, v0, t1, v1) {
  const dt = t1 - t0;
  if (dt <= 0) return { pos: 0, neg: 0 };
  if (v0 * v1 < 0) {
    const frac = v0 / (v0 - v1);
    const mid = t0 + dt * frac;
    const left = signedParts(t0, v0, mid, 0);
    const right = signedParts(mid, 0, t1, v1);
    return { pos: left.pos + right.pos, neg: left.neg + right.neg };
  }
  const area = 0.5 * (v0 + v1) * dt;
  return area >= 0 ? { pos: area, neg: 0 } : { pos: 0, neg: area };
}

function areaUntil(model, time) {
  const t = Math.max(0, Math.min(model.T, time));
  let pos = 0;
  let neg = 0;
  function add(t0, v0, t1, vEnd) {
    const parts = signedParts(t0, v0, t1, vEnd);
    pos += parts.pos;
    neg += parts.neg;
  }
  if (t > 0) add(0, 0, Math.min(t, model.tA), model.aA * Math.min(t, model.tA));
  if (t > model.tA) add(model.tA, model.v1, Math.min(t, model.tA + model.tB), model.v1);
  if (t > model.tA + model.tB) {
    const start = model.tA + model.tB;
    const end = Math.min(t, model.T);
    add(start, model.v1, end, model.v1 + model.aC * (end - start));
  }
  return { pos, neg, net: pos + neg };
}

function fillVelocity(ctx, xOf, yOf, t0, v0, t1, v1) {
  if (t1 <= t0) return;
  if (v0 * v1 < 0) {
    const mid = t0 + (t1 - t0) * (v0 / (v0 - v1));
    fillVelocity(ctx, xOf, yOf, t0, v0, mid, 0);
    fillVelocity(ctx, xOf, yOf, mid, 0, t1, v1);
    return;
  }
  ctx.fillStyle = (v0 + v1) >= 0 ? "rgba(245,193,90,0.38)" : "rgba(255,122,69,0.38)";
  ctx.beginPath();
  ctx.moveTo(xOf(t0), yOf(0));
  ctx.lineTo(xOf(t0), yOf(v0));
  ctx.lineTo(xOf(t1), yOf(v1));
  ctx.lineTo(xOf(t1), yOf(0));
  ctx.fill();
}

function strokeSeries(ctx, points, color) {
  if (points.length < 2) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineJoin = "round";
  ctx.beginPath();
  points.forEach((point, index) => {
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.stroke();
  ctx.restore();
}

function frameBox(ctx, box, xLabel, yLabel) {
  SimKit.axes(ctx, box);
  SimKit.label(ctx, yLabel, box.l + 6, box.t + 4, SimKit.COL.muted, "left", "top");
  SimKit.label(ctx, xLabel, box.r, box.b + 14, SimKit.COL.muted, "right", "top");
}

SimScenes.suvat = function suvat(host) {
  const ui = SimKit.stage(host, {
    aria: "Constant acceleration journey. Change the start speed, acceleration and time.",
    size: "tall",
  });
  ui.slider({ key: "u", label: "Start speed u", min: -8, max: 20, step: 0.1, value: 0, digits: 1, unit: "m s⁻¹" });
  ui.slider({ key: "a", label: "Acceleration a", min: -4, max: 4, step: 0.1, value: 1.5, digits: 1, unit: "m s⁻²" });
  const time = ui.slider({
    key: "t",
    label: "Time t",
    min: 0,
    max: 12,
    step: 0.01,
    value: 0,
    digits: 2,
    unit: "s",
    onInput() { pause(); },
  });
  let playing = false;
  const play = ui.button("Play", (button) => {
    playing = !playing;
    button.textContent = playing ? "Pause" : "Play";
    button.classList.toggle("is-on", playing);
    if (playing) {
      if (ui.state.t >= 12) ui.setKey("t", 0);
      ui.loop(step);
    } else ui.stopLoop();
  });
  ui.button("Reset", () => {
    pause();
    ui.setKey("t", 0);
    ui.requestDraw();
  });

  function pause() {
    playing = false;
    play.textContent = "Play";
    play.classList.remove("is-on");
    ui.stopLoop();
  }

  function step(dt) {
    const next = Math.min(12, ui.state.t + dt);
    ui.setKey("t", next);
    if (next >= 12) pause();
    ui.requestDraw();
  }

  ui.setDraw(() => {
    const { w, h, ctx } = ui.fit2d();
    const u = ui.state.u;
    const a = ui.state.a;
    const t = ui.state.t;
    const v = u + a * t;
    const s = u * t + 0.5 * a * t * t;
    const roadTop = h * 0.84;
    const roadBot = Math.min(h - 12, roadTop + 46);
    const span = 36;
    const left = s - span * 0.38;
    const xOf = (metres) => 36 + ((metres - left) / span) * (w - 72);
    ctx.fillStyle = "#121922";
    ctx.fillRect(0, roadTop, w, roadBot - roadTop);
    ctx.strokeStyle = SimKit.COL.line;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(16, roadTop);
    ctx.lineTo(w - 16, roadTop);
    ctx.moveTo(16, roadBot);
    ctx.lineTo(w - 16, roadBot);
    ctx.stroke();
    ctx.save();
    ctx.setLineDash([14, 12]);
    ctx.strokeStyle = "rgba(147,164,184,0.45)";
    ctx.beginPath();
    ctx.moveTo(16, (roadTop + roadBot) / 2);
    ctx.lineTo(w - 16, (roadTop + roadBot) / 2);
    ctx.stroke();
    ctx.restore();
    ctx.font = "600 12px Literata, Georgia, serif";
    const firstTick = Math.ceil(left / 5) * 5;
    for (let mark = firstTick; mark < left + span; mark += 5) {
      const x = xOf(mark);
      ctx.strokeStyle = "rgba(231,238,246,0.45)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, roadTop);
      ctx.lineTo(x, roadTop + 16);
      ctx.stroke();
      SimKit.label(ctx, `${mark} m`, x, roadTop + 22, SimKit.COL.ink, "center", "top");
    }
    const originX = xOf(0);
    if (originX > 20 && originX < w - 20) {
      ctx.fillStyle = SimKit.COL.gold;
      ctx.fillRect(originX - 2, roadTop, 4, 20);
    }
    const carX = xOf(s);
    const carH = Math.min(196, h * 0.48);
    const carW = Math.min(w * 0.4, Math.max(168, carH * 1.62));
    drawVehicle(ctx, carX, roadTop, carW, carH, v);
    const roof = roadTop - carH;
    const arrowLen = Math.max(-w * 0.16, Math.min(w * 0.16, v * 8));
    const arrowY = roof - 28;
    if (Math.abs(v) > 0.05) SimKit.arrow(ctx, carX, arrowY, carX + arrowLen, arrowY, SimKit.COL.cyan, 3);
    const labelX = carX < 210 && arrowY < 96 ? carX + carW * 0.42 : carX;
    SimKit.label(ctx, `v = ${SimKit.num(v, 2)} m s⁻¹`, labelX, arrowY - 14, SimKit.COL.cyan, "center");
    SimKit.label(ctx, `s = ${SimKit.num(s, 2)} m`, labelX, arrowY - 32, SimKit.COL.gold, "center");
    SimKit.label(ctx, "positive →", w - 28, 28, SimKit.COL.muted, "right");
    SimKit.plate(ctx, [
      `u  ${SimKit.num(u, 1)} m s⁻¹`,
      `a  ${SimKit.num(a, 2)} m s⁻²`,
      `t  ${SimKit.num(t, 2)} s`,
    ], 16, 16);
    ui.setMetrics([
      { label: "v = u + at", value: `${SimKit.num(v, 2)} m s⁻¹` },
      { label: "s = ut + ½at²", value: `${SimKit.num(s, 2)} m` },
      { label: "v²", value: `${SimKit.num(v * v, 1)} m² s⁻²` },
      { label: "u² + 2as", value: `${SimKit.num(u * u + 2 * a * s, 1)} m² s⁻²` },
    ]);
    ui.setNotice("While the acceleration stays constant, the equations describe one journey. v² matches u² + 2as, which is the check that leaves out time.");
  });
  time.dataset.ready = "1";
  return ui;
};

function drawVehicle(ctx, x, roadY, carW, carH, velocity) {
  const wheelR = Math.max(12, carH * 0.13);
  const bodyH = carH * 0.4;
  const bodyBottom = -wheelR * 0.72;
  const bodyTop = bodyBottom - bodyH;
  const roof = -carH;
  ctx.save();
  ctx.translate(x, roadY);
  if (velocity < 0) ctx.scale(-1, 1);
  const tail = -carW / 2;
  const nose = carW / 2;
  ctx.fillStyle = SimKit.COL.mass;
  ctx.strokeStyle = SimKit.COL.cyan;
  ctx.lineWidth = 2.4;
  SimKit.roundRect(ctx, tail, bodyTop, carW, bodyBottom - bodyTop, 10);
  ctx.fill();
  ctx.stroke();
  const cabinL = tail + carW * 0.28;
  const cabinR = nose - carW * 0.16;
  const cabinTop = roof + wheelR * 0.15;
  SimKit.roundRect(ctx, cabinL, cabinTop, cabinR - cabinL, bodyTop - cabinTop + 2, 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(62,224,200,0.28)";
  const winPad = Math.max(6, carW * 0.03);
  SimKit.roundRect(ctx, cabinL + winPad, cabinTop + winPad, cabinR - cabinL - winPad * 2, (bodyTop - cabinTop) * 0.62, 6);
  ctx.fill();
  ctx.strokeStyle = SimKit.COL.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = SimKit.COL.gold;
  ctx.beginPath();
  ctx.arc(nose - carW * 0.06, bodyTop + bodyH * 0.42, Math.max(4, wheelR * 0.28), 0, Math.PI * 2);
  ctx.fill();
  for (const wx of [tail + carW * 0.24, nose - carW * 0.22]) {
    ctx.beginPath();
    ctx.arc(wx, -wheelR * 0.15, wheelR, 0, Math.PI * 2);
    ctx.fillStyle = "#1b2430";
    ctx.fill();
    ctx.strokeStyle = SimKit.COL.muted;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(wx, -wheelR * 0.15, wheelR * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = SimKit.COL.gold;
    ctx.fill();
  }
  ctx.restore();
}

SimScenes.graphs = function graphs(host, topicId) {
  const focusArea = topicId === "1.3";
  const ui = SimKit.stage(host, {
    aria: focusArea
      ? "Velocity-time graph. Slope is acceleration and area is displacement."
      : "Linked displacement, velocity and acceleration graphs for one journey.",
    size: "xtall",
  });
  ui.slider({ key: "tA", label: "Speed-up time", min: 1, max: 6, step: 0.1, value: 4, digits: 1, unit: "s" });
  ui.slider({ key: "v1", label: "Steady speed", min: 2, max: 16, step: 0.1, value: 12, digits: 1, unit: "m s⁻¹" });
  ui.slider({ key: "tB", label: "Steady time", min: 0, max: 6, step: 0.1, value: 3, digits: 1, unit: "s" });
  ui.slider({ key: "tC", label: "Final change", min: 1, max: 6, step: 0.1, value: 3, digits: 1, unit: "s" });
  ui.slider({ key: "v2", label: "Final velocity", min: -10, max: 16, step: 0.1, value: 0, digits: 1, unit: "m s⁻¹" });
  const cursor = ui.slider({
    key: "t",
    label: "Cursor t",
    min: 0,
    max: 18,
    step: 0.05,
    value: 2,
    digits: 2,
    unit: "s",
    onInput() { pause(); },
  });
  let playing = false;
  const play = ui.button("Play", (button) => {
    playing = !playing;
    button.textContent = playing ? "Pause" : "Play";
    button.classList.toggle("is-on", playing);
    if (playing) ui.loop(step);
    else ui.stopLoop();
  });
  ui.button("Reset", () => {
    pause();
    ui.setKey("t", 0);
    ui.requestDraw();
  });

  function pause() {
    playing = false;
    play.textContent = "Play";
    play.classList.remove("is-on");
    ui.stopLoop();
  }

  function step(dt) {
    const model = motionJourney(ui.state);
    const next = ui.state.t + dt;
    if (next >= model.T) {
      ui.setKey("t", model.T);
      pause();
    } else ui.setKey("t", next);
    ui.requestDraw();
  }

  ui.setDraw(() => {
    const model = motionJourney(ui.state);
    const limit = Number(model.T.toFixed(2));
    if (Math.abs(Number(cursor.max) - limit) > 0.001) cursor.max = String(limit);
    if (ui.state.t > limit) ui.setKey("t", limit);
    const now = model.at(Math.min(ui.state.t, model.T));
    const area = areaUntil(model, now.t);
    const { w, h, ctx } = ui.fit2d();
    const samples = [];
    for (let i = 0; i <= 80; i += 1) samples.push(model.at((model.T * i) / 80));
    let sMin = 0;
    let sMax = 1;
    let vMin = 0;
    let vMax = 1;
    let aMin = 0;
    let aMax = 1;
    for (const sample of samples) {
      sMin = Math.min(sMin, sample.s);
      sMax = Math.max(sMax, sample.s);
      vMin = Math.min(vMin, sample.v);
      vMax = Math.max(vMax, sample.v);
      aMin = Math.min(aMin, sample.a);
      aMax = Math.max(aMax, sample.a);
    }
    const pad = (min, max) => {
      const span = Math.max(1, max - min);
      return [min - span * 0.12, max + span * 0.18];
    };
    [sMin, sMax] = pad(sMin, sMax);
    [vMin, vMax] = pad(vMin, vMax);
    [aMin, aMax] = pad(aMin, aMax);

    function plot(box, min, max) {
      return {
        x: (t) => SimKit.mapRange(t, 0, model.T, box.l, box.r),
        y: (value) => SimKit.mapRange(value, min, max, box.b, box.t),
      };
    }

    function cursor(box, y) {
      const x = SimKit.mapRange(now.t, 0, model.T, box.l, box.r);
      ctx.save();
      ctx.strokeStyle = "rgba(62,224,200,0.8)";
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(x, box.t);
      ctx.lineTo(x, box.b);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = SimKit.COL.cyan;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    if (focusArea) {
      const box = { l: 54, t: 28, r: w - 24, b: h - 36 };
      const scale = plot(box, vMin, vMax);
      fillVelocity(ctx, scale.x, scale.y, 0, 0, model.tA, model.v1);
      fillVelocity(ctx, scale.x, scale.y, model.tA, model.v1, model.tA + model.tB, model.v1);
      fillVelocity(ctx, scale.x, scale.y, model.tA + model.tB, model.v1, model.T, model.v2);
      frameBox(ctx, box, "t / s", "v / m s⁻¹");
      const zero = scale.y(0);
      ctx.save();
      ctx.strokeStyle = "rgba(231,238,246,0.35)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(box.l, zero);
      ctx.lineTo(box.r, zero);
      ctx.stroke();
      ctx.restore();
      strokeSeries(ctx, samples.map((sample) => ({ x: scale.x(sample.t), y: scale.y(sample.v) })), SimKit.COL.cyan);
      cursor(box, scale.y(now.v));
      SimKit.label(ctx, "gold area is positive", box.l + 8, box.t + 22, SimKit.COL.gold, "left");
      SimKit.label(ctx, "amber area is negative", box.l + 8, box.t + 40, SimKit.COL.amber, "left");
      SimKit.plate(ctx, [
        `t  ${SimKit.num(now.t, 2)} s`,
        `v  ${SimKit.num(now.v, 2)} m s⁻¹`,
        `a  ${SimKit.num(now.a, 2)} m s⁻²`,
        `s  ${SimKit.num(area.net, 2)} m`,
      ], box.r, 12, "right");
    } else {
      const gap = 18;
      const top = 16;
      const bottom = h - 8;
      const boxH = (bottom - top - gap * 2) / 3;
      const boxes = [0, 1, 2].map((index) => ({
        l: 52,
        r: w - 18,
        t: top + index * (boxH + gap),
        b: top + index * (boxH + gap) + boxH - 16,
      }));
      const series = [
        { box: boxes[0], min: sMin, max: sMax, key: "s", color: SimKit.COL.gold, yLabel: "s / m" },
        { box: boxes[1], min: vMin, max: vMax, key: "v", color: SimKit.COL.cyan, yLabel: "v / m s⁻¹" },
        { box: boxes[2], min: aMin, max: aMax, key: "a", color: SimKit.COL.amber, yLabel: "a / m s⁻²" },
      ];
      for (const item of series) {
        const scale = plot(item.box, item.min, item.max);
        frameBox(ctx, item.box, "t / s", item.yLabel);
        strokeSeries(ctx, samples.map((sample) => ({ x: scale.x(sample.t), y: scale.y(sample[item.key]) })), item.color);
        cursor(item.box, scale.y(now[item.key]));
      }
      SimKit.plate(ctx, [
        `t  ${SimKit.num(now.t, 2)} s`,
        `s  ${SimKit.num(now.s, 2)} m`,
        `v  ${SimKit.num(now.v, 2)} m s⁻¹`,
        `a  ${SimKit.num(now.a, 2)} m s⁻²`,
      ], w - 12, 8, "right");
    }

    ui.setMetrics([
      { label: "Phase", value: now.phase },
      { label: "Velocity", value: `${SimKit.num(now.v, 2)} m s⁻¹` },
      { label: "Acceleration", value: `${SimKit.num(now.a, 2)} m s⁻²` },
      { label: "Displacement", value: `${SimKit.num(area.net, 2)} m` },
      { label: "Area above", value: `${SimKit.num(area.pos, 2)} m` },
      { label: "Area below", value: `${SimKit.num(area.neg, 2)} m` },
    ]);
    ui.setNotice(focusArea
      ? "On a velocity-time graph the slope is acceleration, rise over run, sign included. Area above the time axis is positive displacement. Area below it is negative."
      : "Name the axes first. The slope of an s–t graph is velocity. The slope of a v–t graph is acceleration. A horizontal v–t line is steady velocity, not a stop.");
  });
  return ui;
};

function vectorParts(force, angleDeg) {
  const angle = angleDeg * Math.PI / 180;
  return { x: force * Math.cos(angle), y: force * Math.sin(angle) };
}

function directionText(x, y) {
  if (Math.hypot(x, y) < 1e-6) return "no direction";
  const angle = Math.atan2(y, x) * 180 / Math.PI;
  return `${SimKit.num(angle, 1)}° from +x`;
}

SimScenes.vectors = function vectors(host, topicId) {
  const id = topicId || "1.5";
  if (id === "1.7") return SimScenes.projectile(host);
  const adding = id === "1.6";
  const intro = id === "1.4";
  const ui = SimKit.stage(host, {
    aria: intro
      ? "A vector arrow. Length is size and the angle is direction."
      : adding
        ? "Two forces added by components."
        : "One force resolved into perpendicular components.",
    size: "tall",
  });
  if (adding) {
    ui.slider({ key: "f1", label: "Force F₁", min: 5, max: 80, step: 1, value: 40, digits: 0, unit: "N" });
    ui.slider({ key: "a1", label: "Angle θ₁", min: 0, max: 180, step: 1, value: 30, digits: 0, unit: "°" });
    ui.slider({ key: "f2", label: "Force F₂", min: 5, max: 80, step: 1, value: 30, digits: 0, unit: "N" });
    ui.slider({ key: "a2", label: "Angle θ₂", min: 0, max: 180, step: 1, value: 110, digits: 0, unit: "°" });
    ui.legend([
      { color: "#e7eef6", label: "F₁" },
      { color: "#f5c15a", label: "F₂" },
      { color: "#3ee0c8", label: "resultant" },
    ]);
  } else {
    ui.slider({ key: "f", label: intro ? "Size" : "Force F", min: 5, max: 80, step: 1, value: 50, digits: 0, unit: intro ? "" : "N" });
    ui.slider({ key: "a", label: "Direction θ", min: 0, max: 180, step: 1, value: 40, digits: 0, unit: "°" });
    if (!intro) {
      ui.legend([
        { color: "#e7eef6", label: "F" },
        { color: "#ff7a45", label: "Fₓ = F cos θ" },
        { color: "#f5c15a", label: "Fᵧ = F sin θ" },
      ]);
    }
  }

  const use3d = window.Sim3D && Sim3D.ok();
  const view = use3d ? Sim3D.attach(ui, { target: [0.4, 0.45, 0], radius: 3.1, yaw: 0.72, pitch: 0.38 }) : null;
  const world = 0.03;

  if (!use3d) {
    ui.pointer({
      move(_event, point, _el, held) {
        if (!held) return;
        const { w, h } = { w: point.w, h: point.h };
        const ox = adding ? w * 0.28 : w * 0.22;
        const oy = h * 0.72;
        const angle = Math.atan2(oy - point.y, point.x - ox) * 180 / Math.PI;
        ui.setKey(adding ? "a1" : "a", Math.max(0, Math.min(180, angle)));
        ui.requestDraw();
      },
      down(_event, point) {
        const ox = adding ? point.w * 0.28 : point.w * 0.22;
        const oy = point.h * 0.72;
        const angle = Math.atan2(oy - point.y, point.x - ox) * 180 / Math.PI;
        ui.setKey(adding ? "a1" : "a", Math.max(0, Math.min(180, angle)));
        ui.requestDraw();
      },
    });
  }

  ui.setDraw(() => {
    const spec = buildVectors(ui.state, id, world);
    ui.setMetrics(spec.metrics);
    ui.setNotice(spec.notice);
    if (view) {
      let minX = 0;
      let minY = 0;
      let maxX = 0;
      let maxY = 0;
      for (const arrow of spec.arrows) {
        const x2 = arrow.from[0] + arrow.vec[0];
        const y2 = arrow.from[1] + arrow.vec[1];
        minX = Math.min(minX, arrow.from[0], x2);
        maxX = Math.max(maxX, arrow.from[0], x2);
        minY = Math.min(minY, arrow.from[1], y2);
        maxY = Math.max(maxY, arrow.from[1], y2);
      }
      maxX = Math.max(maxX, 1.45);
      maxY = Math.max(maxY, 1.45);
      const reach = Math.max(1.2, maxX - minX, maxY - minY);
      view.frame([(minX + maxX) / 2, (minY + maxY) / 2, 0], Math.max(2.75, reach * 2.08));
      Sim3D.syncVectors(view, spec);
      const overlay = ui.fitOverlay();
      const items = spec.labels.map((item) => ({
        text: item.text,
        color: item.color,
        x: item.at[0],
        y: item.at[1],
        z: item.at[2],
      }));
      items.push(
        { text: "x", color: "#ff7a45", x: 1.22, y: 0, z: 0 },
        { text: "y", color: "#f5c15a", x: 0, y: 1.22, z: 0 },
        { text: "z", color: "#3ee0c8", x: 0, y: 0, z: 1.22 },
      );
      Sim3D.placeLabels(overlay.ctx, view, items, overlay.w, overlay.h);
      SimKit.label(overlay.ctx, "Drag to turn the view", 16, 22, SimKit.COL.muted, "left");
      return;
    }
    drawVectors2d(ui, spec);
  });
  return ui;
};

function buildVectors(state, id, world) {
  if (id === "1.6") {
    const p1 = vectorParts(state.f1, state.a1);
    const p2 = vectorParts(state.f2, state.a2);
    const rx = p1.x + p2.x;
    const ry = p1.y + p2.y;
    const magnitude = Math.hypot(rx, ry);
    return {
      arrows: [
        { from: [0, 0, 0], vec: [p1.x * world, p1.y * world, 0], color: 0xe7eef6 },
        { from: [p1.x * world, p1.y * world, 0], vec: [p2.x * world, p2.y * world, 0], color: 0xf5c15a },
        { from: [0, 0, 0], vec: [rx * world, ry * world, 0], color: 0x3ee0c8 },
      ],
      lines: [
        { a: [p1.x * world, 0, 0], b: [p1.x * world, p1.y * world, 0], color: 0x93a4b8 },
        { a: [rx * world, 0, 0], b: [rx * world, ry * world, 0], color: 0x93a4b8 },
      ],
      labels: [
        { text: `F₁  ${SimKit.num(state.f1, 0)} N`, at: [p1.x * world, p1.y * world, 0], color: "#e7eef6" },
        { text: `F₂  ${SimKit.num(state.f2, 0)} N`, at: [(p1.x + p2.x) * world, (p1.y + p2.y) * world, 0], color: "#f5c15a" },
        { text: `R  ${SimKit.num(magnitude, 1)} N`, at: [rx * world * 0.55, ry * world * 0.55, 0], color: "#3ee0c8" },
      ],
      world,
      flat: { p1, p2, rx, ry },
      metrics: [
        { label: "Rₓ", value: `${SimKit.num(rx, 1)} N` },
        { label: "Rᵧ", value: `${SimKit.num(ry, 1)} N` },
        { label: "R", value: `${SimKit.num(magnitude, 1)} N` },
        { label: "Direction", value: directionText(rx, ry) },
      ],
      notice: "Add by components. Rₓ is F₁ₓ + F₂ₓ and Rᵧ is F₁ᵧ + F₂ᵧ. The resultant replaces the two forces, so give its size and its direction.",
    };
  }
  const force = state.f;
  const parts = vectorParts(force, state.a);
  const rebuilt = Math.hypot(parts.x, parts.y);
  const arrows = [{ from: [0, 0, 0], vec: [parts.x * world, parts.y * world, 0], color: 0xe7eef6 }];
  const lines = [];
  const labels = [{
    text: id === "1.4" ? `vector  ${SimKit.num(force, 0)}` : `F  ${SimKit.num(force, 0)} N`,
    at: [parts.x * world, parts.y * world, 0],
    color: "#e7eef6",
  }];
  if (id !== "1.4") {
    arrows.push(
      { from: [0, 0, 0], vec: [parts.x * world, 0, 0], color: 0xff7a45 },
      { from: [parts.x * world, 0, 0], vec: [0, parts.y * world, 0], color: 0xf5c15a },
    );
    lines.push({ a: [parts.x * world, 0, 0], b: [parts.x * world, parts.y * world, 0], color: 0xf5c15a });
    labels.push(
      { text: `Fₓ  ${SimKit.num(parts.x, 1)} N`, at: [parts.x * world * 0.5, 0, 0], color: "#ff7a45" },
      { text: `Fᵧ  ${SimKit.num(parts.y, 1)} N`, at: [parts.x * world, parts.y * world * 0.5, 0], color: "#f5c15a" },
    );
  }
  const metrics = id === "1.4"
    ? [
      { label: "Size", value: `${SimKit.num(force, 0)}` },
      { label: "Direction", value: `${SimKit.num(state.a, 0)}°` },
      { label: "x part", value: SimKit.num(parts.x, 1) },
      { label: "y part", value: SimKit.num(parts.y, 1) },
    ]
    : [
      { label: "Fₓ = F cos θ", value: `${SimKit.num(parts.x, 1)} N` },
      { label: "Fᵧ = F sin θ", value: `${SimKit.num(parts.y, 1)} N` },
      { label: "√(Fₓ² + Fᵧ²)", value: `${SimKit.num(rebuilt, 1)} N` },
      { label: "Angle θ", value: `${SimKit.num(state.a, 0)}°` },
    ];
  return {
    arrows,
    lines,
    labels,
    world,
    flat: { force, parts },
    metrics,
    notice: id === "1.4"
      ? "A vector needs size and direction. Turning the arrow changes the vector even when the length stays the same. A scalar would be the number on its own."
      : "The force is the hypotenuse. Cosine gives the component next to the angle. Sine gives the opposite component. Together they rebuild F.",
  };
}

function drawVectors2d(ui, spec) {
  const { w, h, ctx } = ui.fit2d();
  const ox = w * 0.22;
  const oy = h * 0.76;
  const toNewtons = 1 / (spec.world || 0.03);
  let maxReach = 20;
  for (const arrow of spec.arrows) {
    const tipX = (arrow.from[0] + arrow.vec[0]) * toNewtons;
    const tipY = (arrow.from[1] + arrow.vec[1]) * toNewtons;
    maxReach = Math.max(maxReach, Math.abs(tipX), Math.abs(tipY));
  }
  const scale = Math.min((w - ox - 48) / maxReach, (oy - 48) / maxReach);
  const X = (newtons) => ox + newtons * scale;
  const Y = (newtons) => oy - newtons * scale;
  ctx.strokeStyle = "rgba(147,164,184,0.35)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(28, oy);
  ctx.lineTo(w - 16, oy);
  ctx.moveTo(ox, h - 16);
  ctx.lineTo(ox, 18);
  ctx.stroke();
  SimKit.label(ctx, "+x", w - 20, oy + 16, SimKit.COL.amber, "right");
  SimKit.label(ctx, "+y", ox + 12, 22, SimKit.COL.gold);
  for (const arrow of spec.arrows) {
    const color = `#${arrow.color.toString(16).padStart(6, "0")}`;
    const x1 = arrow.from[0] * toNewtons;
    const y1 = arrow.from[1] * toNewtons;
    const x2 = (arrow.from[0] + arrow.vec[0]) * toNewtons;
    const y2 = (arrow.from[1] + arrow.vec[1]) * toNewtons;
    SimKit.arrow(ctx, X(x1), Y(y1), X(x2), Y(y2), color, 2.6);
  }
  for (const item of spec.labels || []) {
    SimKit.label(ctx, item.text, X(item.at[0] * toNewtons) + 8, Y(item.at[1] * toNewtons), item.color);
  }
}

SimScenes.projectile = function projectile(host) {
  const ui = SimKit.stage(host, {
    aria: "Projectile. Horizontal velocity stays constant and vertical velocity changes at g.",
    size: "tall",
  });
  ui.slider({ key: "u", label: "Launch speed u", min: 6, max: 32, step: 0.1, value: 18, digits: 1, unit: "m s⁻¹" });
  ui.slider({
    key: "angle",
    label: "Launch angle θ",
    min: 15,
    max: 75,
    step: 1,
    value: 40,
    digits: 0,
    unit: "°",
  });
  ui.slider({
    key: "t",
    label: "Time t",
    min: 0,
    max: 8,
    step: 0.01,
    value: 0,
    digits: 2,
    unit: "s",
    onInput() { pause(); },
  });
  ui.legend([
    { color: "#3ee0c8", label: "horizontal velocity" },
    { color: "#f5c15a", label: "vertical velocity" },
  ]);
  let playing = false;
  const play = ui.button("Launch", (button) => {
    playing = !playing;
    button.textContent = playing ? "Pause" : "Launch";
    button.classList.toggle("is-on", playing);
    if (playing) {
      if (ui.state.t >= flightOf(ui.state) - 0.02) ui.setKey("t", 0);
      ui.loop(step);
    } else ui.stopLoop();
  });

  function pause() {
    playing = false;
    play.textContent = "Launch";
    play.classList.remove("is-on");
    ui.stopLoop();
  }

  function flightOf(state) {
    const angle = state.angle * Math.PI / 180;
    const uy = state.u * Math.sin(angle);
    return Math.max(0.2, (2 * uy) / SimKit.G);
  }

  function step(dt) {
    const flight = flightOf(ui.state);
    const next = ui.state.t + dt;
    if (next >= flight) {
      ui.setKey("t", flight);
      pause();
    } else ui.setKey("t", next);
    ui.requestDraw();
  }

  ui.setDraw(() => {
    const { w, h, ctx } = ui.fit2d();
    const angle = ui.state.angle * Math.PI / 180;
    const ux = ui.state.u * Math.cos(angle);
    const uy = ui.state.u * Math.sin(angle);
    const flight = (2 * uy) / SimKit.G;
    const range = ux * flight;
    const peak = (uy * uy) / (2 * SimKit.G);
    const t = Math.max(0, Math.min(flight, ui.state.t));
    const x = ux * t;
    const y = uy * t - 0.5 * SimKit.G * t * t;
    const vy = uy - SimKit.G * t;
    const ground = h - 42;
    const left = 48;
    const scale = Math.min((w - left - 28) / Math.max(range, 1), (ground - 28) / Math.max(peak, 1));
    const X = (metres) => left + metres * scale;
    const Y = (metres) => ground - metres * scale;
    ctx.strokeStyle = SimKit.COL.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, ground);
    ctx.lineTo(w - 16, ground);
    ctx.stroke();
    ctx.beginPath();
    ctx.strokeStyle = "rgba(62,224,200,0.85)";
    ctx.lineWidth = 2;
    for (let i = 0; i <= 60; i += 1) {
      const time = (flight * i) / 60;
      const px = X(ux * time);
      const py = Y(uy * time - 0.5 * SimKit.G * time * time);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    const bx = X(x);
    const by = Y(Math.max(0, y));
    ctx.fillStyle = SimKit.COL.gold;
    ctx.beginPath();
    ctx.arc(bx, by, 7, 0, Math.PI * 2);
    ctx.fill();
    const arrowScale = 3.2;
    SimKit.arrow(ctx, bx, by, bx + ux * arrowScale, by, SimKit.COL.cyan, 2.4);
    SimKit.arrow(ctx, bx, by, bx, by - vy * arrowScale, Math.abs(vy) < 0.05 ? SimKit.COL.muted : SimKit.COL.gold, 2.4);
    SimKit.label(ctx, `vₓ  ${SimKit.num(ux, 2)} m s⁻¹`, bx + ux * arrowScale + 8, by, SimKit.COL.cyan);
    SimKit.label(ctx, `vᵧ  ${SimKit.num(vy, 2)} m s⁻¹`, bx + 8, by - vy * arrowScale, SimKit.COL.gold);
    SimKit.plate(ctx, [
      `x  ${SimKit.num(x, 2)} m`,
      `y  ${SimKit.num(Math.max(0, y), 2)} m`,
      `range  ${SimKit.num(range, 2)} m`,
    ], 16, 16);
    ui.setMetrics([
      { label: "uₓ = u cos θ", value: `${SimKit.num(ux, 2)} m s⁻¹` },
      { label: "uᵧ = u sin θ", value: `${SimKit.num(uy, 2)} m s⁻¹` },
      { label: "vᵧ now", value: `${SimKit.num(vy, 2)} m s⁻¹` },
      { label: "x", value: `${SimKit.num(x, 2)} m` },
      { label: "y", value: `${SimKit.num(Math.max(0, y), 2)} m` },
      { label: "Range", value: `${SimKit.num(range, 2)} m` },
    ]);
    ui.setNotice("With air resistance ignored, the horizontal velocity stays constant. The vertical velocity changes at g. Time links the two motions. Up is positive, so aᵧ = −9.81 m s⁻².");
  });
  return ui;
};
