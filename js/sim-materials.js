/* Fluids, Hooke's law and the Young modulus. */

SimScenes.fluids = function fluids(host, topicId) {
  const id = topicId || "1.24";
  const viscous = id === "1.25" || id === "1.26";
  const ui = SimKit.stage(host, {
    aria: viscous
      ? "A sphere falling through a viscous liquid, with weight, upthrust and Stokes drag."
      : "An object in a liquid. Density and upthrust decide whether it floats.",
    size: "xtall",
  });
  if (!viscous) {
    ui.slider({ key: "mass", label: "Object mass", min: 0.2, max: 5, step: 0.05, value: 0.8, digits: 2, unit: "kg" });
    ui.slider({ key: "litres", label: "Object volume", min: 0.2, max: 4, step: 0.05, value: 1, digits: 2, unit: "L" });
    ui.slider({ key: "liquid", label: "Liquid density", min: 400, max: 2000, step: 10, value: 1000, digits: 0, unit: "kg m⁻³" });
  } else {
    ui.slider({ key: "radius", label: "Radius r", min: 0.5, max: 4, step: 0.1, value: 1.5, digits: 1, unit: "mm" });
    ui.slider({ key: "eta", label: "Viscosity η", min: 0.05, max: 1.5, step: 0.01, value: 0.4, digits: 2, unit: "Pa s" });
    ui.slider({ key: "rhoS", label: "Sphere density", min: 2000, max: 9000, step: 50, value: 7800, digits: 0, unit: "kg m⁻³" });
    ui.slider({ key: "rhoF", label: "Liquid density", min: 700, max: 1600, step: 10, value: 900, digits: 0, unit: "kg m⁻³" });
    if (id === "1.26") {
      ui.slider({ key: "marks", label: "Mark distance", min: 0.1, max: 0.45, step: 0.01, value: 0.25, digits: 2, unit: "m" });
    }
  }
  ui.legend([
    { color: "#f5c15a", label: "weight" },
    { color: "#3ee0c8", label: "upthrust" },
    { color: "#ff7a45", label: "drag" },
  ]);
  const view = window.Sim3D && Sim3D.ok()
    ? Sim3D.attach(ui, { target: [0, 0.9, 0], radius: 3.5, yaw: 0.75, pitch: 0.38 })
    : null;

  let y = 1.35;
  let vy = 0;
  let timing = false;
  let crossed = 0;
  let measured = null;

  ui.loop((dt) => {
    if (!viscous) {
      ui.requestDraw();
      return;
    }
    const model = viscousModel(ui.state);
    const mass = model.mass;
    const dragCoeff = 6 * Math.PI * model.eta * model.radius;
    const accel = ((model.upthrust - model.weight) / mass) - (dragCoeff / mass) * vy;
    vy += accel * dt;
    y += vy * dt;
    const lower = model.radius + 0.08;
    if (y < lower) {
      y = 1.45;
      measured = null;
      timing = false;
    }
    if (id === "1.26") {
      const top = 1.2;
      const bottom = top - ui.state.marks;
      if (!timing && y < top && vy < 0) {
        timing = true;
        crossed = 0;
      }
      if (timing) crossed += dt;
      if (timing && y <= bottom) {
        measured = { time: crossed, speed: ui.state.marks / Math.max(crossed, 1e-4) };
        timing = false;
      }
    }
    ui.requestDraw();
  });

  ui.setDraw(() => {
    const data = viscous ? viscousPicture(ui.state, y, vy, id) : blockPicture(ui.state, id);
    const overlayNote = data.notice;
    ui.setMetrics(data.metrics);
    ui.setNotice(id === "1.26" && measured
      ? `${overlayNote} Between the marks the time was ${SimKit.num(measured.time, 2)} s, so the speed was ${SimKit.num(measured.speed, 3)} m s⁻¹.`
      : overlayNote);
    if (view) {
      Sim3D.syncFluids(view, data.view);
      const layer = ui.fitOverlay();
      SimKit.label(layer.ctx, "Drag to turn the view", 16, 22, SimKit.COL.muted);
      return;
    }
    drawFluid2d(ui.fit2d(), data);
  });
  return ui;
};

function blockPicture(state, id) {
  const volume = state.litres / 1000;
  const density = state.mass / volume;
  const weight = state.mass * SimKit.G;
  const maxUpthrust = state.liquid * volume * SimKit.G;
  const floats = weight <= maxUpthrust;
  const displaced = floats ? state.mass / state.liquid : volume;
  const upthrust = state.liquid * displaced * SimKit.G;
  const side = Math.cbrt(volume);
  const draft = floats ? displaced / volume : 1;
  const surface = 1.35;
  const centerY = floats
    ? surface - draft * side + side / 2
    : side / 2 + 0.04;
  return {
    notice: id === "1.23"
      ? (floats
        ? "Density is mass divided by volume. This object's average density is less than the liquid, so it floats."
        : "Density is mass divided by volume. This object's average density is greater than the liquid, so it sinks.")
      : (floats
        ? "Upthrust equals the weight of liquid displaced. Here the object floats, so the upthrust has matched the weight and only part of the volume is under the surface."
        : "Upthrust equals the weight of liquid displaced. The object is fully under the surface and the upthrust is still smaller than the weight, so it sinks."),
    metrics: [
      { label: "Density m/V", value: `${SimKit.num(density, 0)} kg m⁻³` },
      { label: "Liquid density", value: `${SimKit.num(state.liquid, 0)} kg m⁻³` },
      { label: "Weight", value: `${SimKit.num(weight, 2)} N` },
      { label: "Upthrust ρVg", value: `${SimKit.num(upthrust, 2)} N` },
      { label: "Submerged", value: `${SimKit.num(draft * 100, 0)}%` },
    ],
    view: {
      shape: "cube",
      surface,
      side: side * 2.2,
      centerY: Math.max(0.12, Math.min(1.7, centerY)),
      weight,
      upthrust,
      drag: 0,
      velocityY: 0,
      radius: 0.01,
    },
    floats,
    draft,
  };
}

function viscousModel(state) {
  const radius = state.radius / 1000;
  const volume = (4 / 3) * Math.PI * radius ** 3;
  const mass = state.rhoS * volume;
  const weight = mass * SimKit.G;
  const upthrust = state.rhoF * volume * SimKit.G;
  return { radius, volume, mass, weight, upthrust, eta: state.eta, rhoF: state.rhoF, rhoS: state.rhoS };
}

function viscousPicture(state, y, vy, id) {
  const model = viscousModel(state);
  const drag = 6 * Math.PI * model.eta * model.radius * Math.abs(vy);
  const terminal = (2 / 9) * model.radius ** 2 * (model.rhoS - model.rhoF) * SimKit.G / model.eta;
  const reynolds = model.rhoF * Math.abs(vy) * (2 * model.radius) / model.eta;
  const slow = reynolds <= 1;
  const marks = state.marks ? [1.2, 1.2 - state.marks] : null;
  return {
    notice: (id === "1.26"
      ? "Time the sphere between the gold marks only after the speed has levelled off. "
      : "") + (slow
      ? "Stokes' drag on a slow, smooth sphere is 6πηrv. At terminal velocity the drag and the upthrust together balance the weight, so the acceleration is zero."
      : "Stokes' drag is 6πηrv only for a slow, smooth sphere. This speed is high for that law. Use a smaller radius or a more viscous liquid to bring it back to the slow case."),
    metrics: [
      { label: "Weight", value: `${SimKit.num(model.weight, 4)} N` },
      { label: "Upthrust", value: `${SimKit.num(model.upthrust, 4)} N` },
      { label: "Drag 6πηrv", value: `${SimKit.num(drag, 4)} N` },
      { label: "Speed", value: `${SimKit.num(Math.abs(vy), 3)} m s⁻¹` },
      { label: "Terminal v", value: `${SimKit.num(Math.abs(terminal), 3)} m s⁻¹` },
      { label: "Reynolds", value: SimKit.num(reynolds, 2) },
    ],
    view: {
      shape: "sphere",
      surface: 1.7,
      centerY: y,
      radius: model.radius,
      side: 0.2,
      weight: model.weight,
      upthrust: model.upthrust,
      drag,
      velocityY: vy,
      marks,
    },
  };
}

function drawFluid2d(fit, data) {
  const { w, h, ctx } = fit;
  const left = 48;
  const tankW = Math.min(180, w * 0.34);
  const top = 28;
  const bottom = h - 28;
  ctx.strokeStyle = SimKit.COL.muted;
  ctx.lineWidth = 2;
  ctx.strokeRect(left, top, tankW, bottom - top);
  const surfaceY = top + 36;
  ctx.fillStyle = "rgba(23,101,124,0.45)";
  ctx.fillRect(left + 2, surfaceY, tankW - 4, bottom - surfaceY - 2);
  const objectY = surfaceY + (1 - Math.min(1, (data.view.centerY || 0.4) / 1.6)) * (bottom - surfaceY - 40);
  if (data.view.shape === "sphere") {
    ctx.fillStyle = SimKit.COL.ink;
    ctx.beginPath();
    ctx.arc(left + tankW / 2, objectY, 16, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const side = 48;
    const sunk = data.draft >= 0.999;
    const topOfObject = sunk ? bottom - side - 8 : surfaceY - side * (1 - data.draft);
    SimKit.roundRect(ctx, left + tankW / 2 - side / 2, topOfObject, side, side, 4);
    ctx.fillStyle = SimKit.COL.gold;
    ctx.fill();
  }
  SimKit.label(ctx, "W", left + tankW + 28, objectY + 20, SimKit.COL.gold);
  SimKit.label(ctx, "U", left + tankW + 28, objectY - 16, SimKit.COL.cyan);
}

SimScenes.hooke = function hooke(host, topicId) {
  const id = topicId || "1.27";
  const ui = SimKit.stage(host, {
    aria: "A spring and its force-extension graph. The area under the line is the energy stored.",
    size: "xtall",
  });
  ui.slider({ key: "k", label: "Stiffness k", min: 10, max: 80, step: 1, value: 40, digits: 0, unit: "N m⁻¹" });
  ui.slider({ key: "x", label: "Extension x", min: 0, max: 0.16, step: 0.001, value: 0.04, digits: 3, unit: "m" });
  ui.slider({ key: "limit", label: "Limit", min: 0.04, max: 0.12, step: 0.001, value: 0.08, digits: 3, unit: "m" });
  ui.pointer({
    down(_event, point) { setFromPointer(point); },
    move(_event, point, _el, held) { if (held) setFromPointer(point); },
  });

  function setFromPointer(point) {
    if (point.x > point.w * 0.48) {
      const fraction = (point.x - point.w * 0.56) / (point.w * 0.38);
      ui.setKey("x", Math.max(0, Math.min(0.16, fraction * 0.16)));
    } else {
      const fraction = (point.y - 70) / (point.h * 0.55);
      ui.setKey("x", Math.max(0, Math.min(0.16, fraction * 0.16)));
    }
    ui.requestDraw();
  }

  ui.setDraw(() => {
    const model = hookeModel(ui.state.k, ui.state.x, ui.state.limit);
    const { w, h, ctx } = ui.fit2d();
    drawSpringPanel(ctx, w, h, model);
    drawHookeGraph(ctx, w, h, model, id);
    const straight = ui.state.x <= ui.state.limit + 1e-9;
    ui.setMetrics([
      { label: "F", value: `${SimKit.num(model.force, 2)} N` },
      { label: "kx on the line", value: `${SimKit.num(model.hookeForce, 2)} N` },
      { label: "½Fx", value: `${SimKit.num(model.triangle, 3)} J` },
      { label: "Area under line", value: `${SimKit.num(model.area, 3)} J` },
    ]);
    ui.setNotice(noticeForHooke(id, straight));
  });
  return ui;
};

function hookeModel(k, x, limit) {
  const soft = 0.35 * k;
  const force = x <= limit ? k * x : k * limit + soft * (x - limit);
  const hookeForce = k * Math.min(x, limit);
  const area = x <= limit
    ? 0.5 * k * x * x
    : 0.5 * k * limit * limit + k * limit * (x - limit) + 0.5 * soft * (x - limit) ** 2;
  return { k, x, limit, soft, force, hookeForce, area, triangle: 0.5 * force * x, straight: x <= limit };
}

function noticeForHooke(id, straight) {
  if (id === "1.32") {
    return straight
      ? "The gold area is the energy stored. While the line is straight and through the origin, that area is the triangle ½Fx, which is the same as ½kx²."
      : "The gold area is the energy stored. Past the limit the line has bent, so the triangle ½Fx is no longer the area under the graph.";
  }
  if (id === "1.29") {
    return straight
      ? "The gradient of the straight region is the stiffness k. The area under the line is the elastic energy, ½Fx while the line is straight."
      : "Past the limit the gradient is no longer k. The energy is still the area under the actual curve, not the triangle formula forced onto the bend.";
  }
  return straight
    ? "Up to the limit, force is proportional to extension: F = kx. The gold triangle ½Fx is the energy stored."
    : "Past the limit the graph bends, so F is no longer kx for the whole extension. k belongs to the straight part only.";
}

function drawSpringPanel(ctx, w, h, model) {
  const top = 28;
  const x = Math.min(120, w * 0.18);
  const natural = top + 70;
  const end = natural + model.x * 780;
  ctx.strokeStyle = SimKit.COL.muted;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 46, top);
  ctx.lineTo(x + 46, top);
  ctx.stroke();
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = "rgba(231,238,246,0.35)";
  ctx.beginPath();
  ctx.moveTo(x - 30, natural);
  ctx.lineTo(x + 34, natural);
  ctx.stroke();
  ctx.restore();
  SimKit.spring(ctx, x, top, Math.min(end, h - 70), model.straight ? SimKit.COL.cyan : SimKit.COL.amber);
  const massY = Math.min(end, h - 70);
  SimKit.roundRect(ctx, x - 28, massY, 56, 32, 5);
  ctx.fillStyle = SimKit.COL.mass;
  ctx.fill();
  ctx.strokeStyle = SimKit.COL.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  SimKit.label(ctx, "x", x + 48, (natural + massY) / 2, SimKit.COL.ink);
}

function drawHookeGraph(ctx, w, h, model, id) {
  const box = { l: w * 0.5, t: 32, r: w - 24, b: h - 36 };
  if (box.r - box.l < 80) return;
  SimKit.axes(ctx, box);
  SimKit.label(ctx, "x / m", box.r, box.b + 12, SimKit.COL.muted, "right", "top");
  SimKit.label(ctx, "F / N", box.l + 6, box.t + 2, SimKit.COL.muted, "left", "top");
  const xMax = 0.16;
  const fMax = model.k * 0.12 * 1.15;
  const X = (value) => SimKit.mapRange(value, 0, xMax, box.l, box.r);
  const Y = (value) => SimKit.mapRange(value, 0, fMax, box.b, box.t);
  ctx.beginPath();
  ctx.moveTo(X(0), Y(0));
  const steps = 40;
  for (let i = 1; i <= steps; i += 1) {
    const x = (xMax * i) / steps;
    const point = hookeModel(model.k, x, model.limit);
    ctx.lineTo(X(x), Y(point.force));
  }
  ctx.strokeStyle = SimKit.COL.cyan;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "rgba(245,193,90,0.35)";
  ctx.beginPath();
  ctx.moveTo(X(0), Y(0));
  const used = Math.max(2, Math.round((model.x / xMax) * steps));
  for (let i = 0; i <= used; i += 1) {
    const x = model.x * (i / used);
    ctx.lineTo(X(x), Y(hookeModel(model.k, x, model.limit).force));
  }
  ctx.lineTo(X(model.x), Y(0));
  ctx.fill();
  if (id === "1.32" && !model.straight) {
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = SimKit.COL.amber;
    ctx.beginPath();
    ctx.moveTo(X(0), Y(0));
    ctx.lineTo(X(model.x), Y(model.force));
    ctx.lineTo(X(model.x), Y(0));
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = SimKit.COL.gold;
  ctx.beginPath();
  ctx.arc(X(model.x), Y(model.force), 4.5, 0, Math.PI * 2);
  ctx.fill();
  const limitX = X(model.limit);
  ctx.save();
  ctx.setLineDash([3, 4]);
  ctx.strokeStyle = "rgba(255,122,69,0.8)";
  ctx.beginPath();
  ctx.moveTo(limitX, box.t);
  ctx.lineTo(limitX, box.b);
  ctx.stroke();
  ctx.restore();
  SimKit.label(ctx, "limit", limitX, box.t - 4, SimKit.COL.amber, "center", "bottom");
}

SimScenes.wire = function wire(host, topicId) {
  if (topicId === "1.30") return stressStrainScene(host);
  if (topicId === "1.31") return practicalScene(host);
  return stressScene(host);
};

function stressScene(host) {
  const ui = SimKit.stage(host, {
    aria: "Stress, strain and the Young modulus of a wire.",
    size: "tall",
  });
  ui.slider({ key: "force", label: "Force F", min: 0, max: 80, step: 1, value: 20, digits: 0, unit: "N" });
  ui.slider({ key: "length", label: "Original length", min: 0.5, max: 3, step: 0.01, value: 2, digits: 2, unit: "m" });
  ui.slider({ key: "diameter", label: "Diameter", min: 0.2, max: 1, step: 0.01, value: 0.32, digits: 2, unit: "mm" });
  ui.slider({ key: "young", label: "Young modulus", min: 50, max: 220, step: 1, value: 110, digits: 0, unit: "GPa" });
  ui.setDraw(() => {
    const diameter = ui.state.diameter / 1000;
    const area = Math.PI * (diameter / 2) ** 2;
    const stress = area > 0 ? ui.state.force / area : 0;
    const young = ui.state.young * 1e9;
    const strain = young > 0 ? stress / young : 0;
    const extension = strain * ui.state.length;
    const { w, h, ctx } = ui.fit2d();
    drawWire(ctx, w, h, extension);
    ui.setMetrics([
      { label: "Area", value: `${SimKit.sci(area, 2)} m²` },
      { label: "Stress F/A", value: `${SimKit.sci(stress, 2)} Pa` },
      { label: "Strain Δx/L", value: SimKit.sci(strain, 2) },
      { label: "Extension", value: `${SimKit.num(extension * 1000, 2)} mm` },
      { label: "E", value: `${SimKit.num(ui.state.young, 0)} GPa` },
    ]);
    ui.setNotice("Stress is F/A. Strain is the extension divided by the original length, not by the extension. E is stress divided by strain, and it belongs to the material.");
  });
  return ui;
}

function drawWire(ctx, w, h, extension) {
  const y = h * 0.42;
  const x0 = 40;
  const x1 = w * 0.62;
  ctx.strokeStyle = SimKit.COL.muted;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, y - 30);
  ctx.lineTo(x0, y + 30);
  ctx.moveTo(x1, y - 18);
  ctx.lineTo(x1, y + 18);
  ctx.stroke();
  ctx.strokeStyle = SimKit.COL.cyan;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  const extra = Math.min(70, extension * 4000);
  ctx.strokeStyle = SimKit.COL.gold;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x1 + extra, y);
  ctx.stroke();
  ctx.setLineDash([]);
  SimKit.label(ctx, "extension shown larger than life", x0, y + 48, SimKit.COL.muted);
}

function stressStrainScene(host) {
  const ui = SimKit.stage(host, {
    aria: "A stress-strain curve. The Young modulus is the gradient of the straight part.",
    size: "tall",
  });
  ui.slider({ key: "strain", label: "Strain", min: 0, max: 0.2, step: 0.001, value: 0.001, digits: 3, unit: "" });
  const young = 2.0e11;
  ui.setDraw(() => {
    const strain = ui.state.strain;
    const stress = ductileStress(strain);
    const straight = strain <= 0.002;
    const gradient = straight ? young : (ductileStress(strain) - ductileStress(Math.max(0, strain - 0.002))) / 0.002;
    const { w, h, ctx } = ui.fit2d();
    const box = { l: 64, t: 28, r: w - 28, b: h - 42 };
    SimKit.axes(ctx, box);
    SimKit.label(ctx, "strain", box.r, box.b + 14, SimKit.COL.muted, "right", "top");
    SimKit.label(ctx, "stress / MPa", box.l + 6, box.t + 2, SimKit.COL.muted, "left", "top");
    const X = (value) => SimKit.mapRange(value, 0, 0.2, box.l, box.r);
    const Y = (value) => SimKit.mapRange(value, 0, 560e6, box.b, box.t);
    ctx.beginPath();
    for (let i = 0; i <= 80; i += 1) {
      const value = (0.2 * i) / 80;
      const px = X(value);
      const py = Y(ductileStress(value));
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = SimKit.COL.cyan;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.fillStyle = SimKit.COL.gold;
    ctx.beginPath();
    ctx.arc(X(strain), Y(stress), 5, 0, Math.PI * 2);
    ctx.fill();
    const limitX = X(0.002);
    ctx.save();
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = SimKit.COL.amber;
    ctx.beginPath();
    ctx.moveTo(limitX, box.t);
    ctx.lineTo(limitX, box.b);
    ctx.stroke();
    ctx.restore();
    SimKit.label(ctx, "limit", limitX, box.t + 14, SimKit.COL.amber, "left");
    ui.setMetrics([
      { label: "Strain", value: SimKit.sci(strain, 2) },
      { label: "Stress", value: `${SimKit.num(stress / 1e6, 0)} MPa` },
      { label: straight ? "E = gradient" : "Local gradient", value: `${SimKit.sci(gradient, 2)} Pa` },
    ]);
    ui.setNotice(straight
      ? "On the straight part, the gradient is the Young modulus. This curve is a typical ductile metal, with E = 200 GPa on that first section."
      : "Past the limit of proportionality the graph is no longer straight, so this gradient is not the Young modulus. E is taken from the straight region only.");
  });
  return ui;
}

function ductileStress(strain) {
  const limit = 0.002;
  const young = 2.0e11;
  if (strain <= limit) return young * strain;
  const extra = 120e6 * (1 - Math.exp(-(strain - limit) / 0.03));
  let stress = young * limit + extra;
  if (strain > 0.16) stress -= 80e6 * ((strain - 0.16) / 0.04);
  return Math.max(0, stress);
}

function practicalScene(host) {
  const ui = SimKit.stage(host, {
    aria: "Young modulus practical. Average the diameters, then use the original length.",
    size: "tall",
  });
  ui.slider({ key: "d1", label: "Diameter 1", min: 0.2, max: 0.8, step: 0.001, value: 0.28, digits: 3, unit: "mm" });
  ui.slider({ key: "d2", label: "Diameter 2", min: 0.2, max: 0.8, step: 0.001, value: 0.3, digits: 3, unit: "mm" });
  ui.slider({ key: "length", label: "Original length", min: 0.5, max: 3, step: 0.01, value: 2, digits: 2, unit: "m" });
  ui.slider({ key: "force", label: "Load F", min: 0, max: 60, step: 0.5, value: 15, digits: 1, unit: "N" });
  ui.slider({ key: "extension", label: "Extension", min: 0, max: 8, step: 0.01, value: 1.2, digits: 2, unit: "mm" });
  ui.setDraw(() => {
    const diameter = ((ui.state.d1 + ui.state.d2) / 2) / 1000;
    const area = Math.PI * (diameter / 2) ** 2;
    const extension = ui.state.extension / 1000;
    const stress = area > 0 ? ui.state.force / area : 0;
    const strain = ui.state.length > 0 ? extension / ui.state.length : 0;
    const young = strain > 0 ? stress / strain : NaN;
    const { w, h, ctx } = ui.fit2d();
    drawWire(ctx, w, h, extension);
    ui.setMetrics([
      { label: "Mean diameter", value: `${SimKit.num((ui.state.d1 + ui.state.d2) / 2, 3)} mm` },
      { label: "Area", value: `${SimKit.sci(area, 2)} m²` },
      { label: "Stress", value: `${SimKit.sci(stress, 2)} Pa` },
      { label: "Strain", value: SimKit.sci(strain, 2) },
      { label: "E", value: Number.isFinite(young) ? `${SimKit.sci(young, 3)} Pa` : "—" },
    ]);
    ui.setNotice("Average the two diameter readings before you find the area. Strain uses the original length. E is stress divided by strain, from the straight region.");
  });
  return ui;
}
