/* Fluids, Hooke's law and the Young modulus. */

SimScenes.fluids = function fluids(host, topicId) {
  const id = topicId || "1.24";
  if (id === "1.23") return densityScene(host);
  const viscous = id === "1.25" || id === "1.26";
  const ui = SimKit.stage(host, {
    aria: viscous
      ? "A sphere falling through a viscous liquid, with weight, upthrust and Stokes drag."
      : "Upthrust on an object in water. The upthrust equals the weight of the water displaced.",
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
    ? Sim3D.attach(ui, { target: [0, 0.95, 0], radius: 2.35, yaw: 0.7, pitch: 0.34 })
    : null;

  let y = 1.35;
  let vy = 0;
  let timing = false;
  let crossed = 0;
  let measured = null;
  // The drawn cube is larger than the real object. Acceleration is still
  // net force over mass, and drag stops the block jumping to the floor.
  let blockY = null;
  let blockVy = 0;
  let blockDrag = 0;

  ui.loop((dt) => {
    if (!viscous) {
      const model = upthrustModel(ui.state);
      const surface = 1.35;
      const floorY = model.visual / 2 + 0.06;
      const ceilY = surface + model.visual * 0.45;
      if (blockY == null) {
        const afloat = model.weight <= model.maxUpthrust + 1e-3;
        blockY = afloat ? floatCenter(model, surface) : surface - 0.15 * model.visual + model.visual / 2;
        blockVy = 0;
      }
      const stepDt = Math.min(0.05, dt);
      const live = submersion(model, blockY, surface);
      // Linear plus quadratic drag, opposing the velocity. Positive is upward.
      const dragUp = -14 * blockVy - 30 * blockVy * Math.abs(blockVy);
      const netUp = live.upthrust - model.weight + dragUp;
      blockVy += (netUp / Math.max(model.mass, 0.05)) * stepDt;
      blockVy = Math.max(-2.2, Math.min(2.2, blockVy));
      blockY += blockVy * stepDt;
      if (blockY < floorY) {
        blockY = floorY;
        if (blockVy < 0) blockVy = 0;
      }
      if (blockY > ceilY) {
        blockY = ceilY;
        if (blockVy > 0) blockVy = 0;
      }
      const afloat = model.weight <= model.maxUpthrust + 1e-3;
      const resting = floatCenter(model, surface);
      if (afloat && Math.abs(blockY - resting) < 0.006 && Math.abs(blockVy) < 0.03) {
        blockY = resting;
        blockVy = 0;
      }
      blockDrag = dragUp;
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
    const data = viscous
      ? viscousPicture(ui.state, y, vy, id)
      : blockPicture(ui.state, id, { centerY: blockY, vy: blockVy, dragUp: blockDrag });
    const overlayNote = data.notice;
    ui.setMetrics(data.metrics);
    ui.setNotice(id === "1.26" && measured
      ? `${overlayNote} Between the marks the time was ${SimKit.num(measured.time, 2)} s, so the speed was ${SimKit.num(measured.speed, 3)} m s⁻¹.`
      : overlayNote);
    if (view) {
      view.frame([0, 1.02, 0], 2.55);
      const labels = Sim3D.syncFluids(view, data.view) || [];
      const layer = ui.fitOverlay();
      const reserve = data.displacedLitres == null ? null : { x: layer.w - 236, y: 32, w: 224, h: 118 };
      Sim3D.placeLabels(layer.ctx, view, labels, layer.w, layer.h, reserve ? [reserve] : null, view.labelSegments);
      SimKit.label(layer.ctx, "Drag to turn the view", 16, 22, SimKit.COL.muted);
      if (data.displacedLitres != null) drawDisplacedKey(layer.ctx, layer.w, data);
      return;
    }
    drawFluid2d(ui.fit2d(), data);
  });
  return ui;
};

function densityScene(host) {
  const ui = SimKit.stage(host, {
    aria: "Density is mass divided by volume. Change the mass or the volume and the density changes.",
    size: "tall",
  });
  ui.slider({ key: "mass", label: "Object mass", min: 0.2, max: 5, step: 0.05, value: 0.8, digits: 2, unit: "kg" });
  ui.slider({ key: "litres", label: "Object volume", min: 0.2, max: 4, step: 0.05, value: 1, digits: 2, unit: "L" });
  ui.slider({ key: "liquid", label: "Liquid density", min: 400, max: 2000, step: 10, value: 1000, digits: 0, unit: "kg m⁻³" });
  ui.legend([
    { color: "#f5c15a", label: "mass" },
    { color: "#3ee0c8", label: "volume" },
  ]);
  ui.setDraw(() => {
    const mass = ui.state.mass;
    const litres = ui.state.litres;
    const volume = litres / 1000;
    const density = mass / volume;
    const liquid = ui.state.liquid;
    const { w, h, ctx } = ui.fit2d();
    drawDensity(ctx, w, h, mass, litres, volume, density, liquid);
    const compared = density < liquid - 0.5 ? "less than" : density > liquid + 0.5 ? "greater than" : "the same as";
    ui.setMetrics([
      { label: "Mass m", value: `${SimKit.num(mass, 2)} kg` },
      { label: "Volume V", value: `${SimKit.num(litres, 2)} L` },
      { label: "Volume in m³", value: cubicText(volume) },
      { label: "Density m/V", value: `${SimKit.num(density, 0)} kg m⁻³` },
      { label: "Liquid density", value: `${SimKit.num(liquid, 0)} kg m⁻³` },
    ]);
    ui.setNotice(`Density is mass divided by volume. ${SimKit.num(mass, 2)} kg ÷ ${cubicText(volume)} = ${SimKit.num(density, 0)} kg m⁻³. Raise the mass, and the density rises. Raise the volume, and the density falls. This density is ${compared} the liquid density.`);
  });
  return ui;
}

function drawDensity(ctx, w, h, mass, litres, volume, density, liquid) {
  ctx.fillStyle = "#121922";
  ctx.fillRect(0, 0, w, h);
  SimKit.label(ctx, "density = mass / volume", w / 2, 22, SimKit.COL.ink, "center");

  const top = 48;
  const mid = h * 0.62;
  const left = 28;
  const massX = w * 0.22;
  const volX = w * 0.72;
  const trackTop = top + 8;
  const trackBot = mid - 8;
  const trackH = trackBot - trackTop;
  const barW = Math.min(54, w * 0.1);
  const massFrac = Math.max(0.04, Math.min(1, mass / 5));
  const barH = massFrac * trackH;
  ctx.strokeStyle = SimKit.COL.line;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(massX - barW / 2 - 16, trackTop);
  ctx.lineTo(massX - barW / 2 - 16, trackBot);
  ctx.stroke();
  for (let mark = 0; mark <= 5; mark += 1) {
    const y = trackBot - (mark / 5) * trackH;
    ctx.beginPath();
    ctx.moveTo(massX - barW / 2 - 22, y);
    ctx.lineTo(massX - barW / 2 - 10, y);
    ctx.stroke();
    SimKit.label(ctx, String(mark), massX - barW / 2 - 28, y, SimKit.COL.muted, "right");
  }
  ctx.fillStyle = "rgba(245,193,90,0.9)";
  ctx.fillRect(massX - barW / 2, trackBot - barH, barW, barH);
  ctx.strokeStyle = SimKit.COL.gold;
  ctx.strokeRect(massX - barW / 2, trackBot - barH, barW, barH);
  SimKit.label(ctx, "mass", massX, trackTop - 16, SimKit.COL.gold, "center");
  SimKit.label(ctx, `${SimKit.num(mass, 2)} kg`, massX, trackBot + 18, SimKit.COL.gold, "center");

  ctx.font = "600 28px Fraunces, Georgia, serif";
  ctx.fillStyle = SimKit.COL.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("÷", w * 0.48, (trackTop + trackBot) / 2);

  const maxCube = Math.min(w * 0.24, trackH * 0.78);
  const minCube = maxCube * 0.4;
  const t = (Math.cbrt(litres) - Math.cbrt(0.2)) / (Math.cbrt(4) - Math.cbrt(0.2));
  const cube = minCube + Math.max(0, Math.min(1, t)) * (maxCube - minCube);
  drawVolumeCube(ctx, volX, trackBot, cube);
  SimKit.label(ctx, "volume", volX, trackTop - 16, SimKit.COL.cyan, "center");
  SimKit.label(ctx, `${SimKit.num(litres, 2)} L`, volX, trackBot + 16, SimKit.COL.cyan, "center");
  SimKit.label(ctx, cubicText(volume), volX, trackBot + 34, SimKit.COL.muted, "center");

  const resultY = mid + 56;
  ctx.font = "600 22px Fraunces, Georgia, serif";
  ctx.fillStyle = SimKit.COL.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${SimKit.num(density, 0)} kg m⁻³`, w / 2, resultY);
  ctx.font = "600 13px Literata, Georgia, serif";
  SimKit.label(ctx, `${SimKit.num(mass, 2)} kg  ÷  ${cubicText(volume)}`, w / 2, resultY + 24, SimKit.COL.muted, "center");

  const barTop = Math.min(h - 58, resultY + 48);
  const barMax = Math.min(w * 0.46, 280);
  const peak = Math.max(density, liquid, 1);
  const rows = [
    { name: "object", value: density, color: SimKit.COL.gold },
    { name: "liquid", value: liquid, color: SimKit.COL.cyan },
  ];
  rows.forEach((row, index) => {
    const y = barTop + index * 26;
    SimKit.label(ctx, row.name, left, y, row.color, "left");
    const x0 = left + 64;
    ctx.fillStyle = "rgba(147,164,184,0.16)";
    ctx.fillRect(x0, y - 7, barMax, 14);
    ctx.fillStyle = row.color;
    ctx.fillRect(x0, y - 7, Math.max(4, (row.value / peak) * barMax), 14);
    SimKit.label(ctx, `${SimKit.num(row.value, 0)} kg m⁻³`, x0 + barMax + 8, y, SimKit.COL.ink, "left");
  });
}

function drawVolumeCube(ctx, cx, bottom, size) {
  const s = size;
  const top = bottom - s;
  const dx = s * 0.46;
  const dy = s * 0.28;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - s / 2, top + dy);
  ctx.lineTo(cx + s / 2, top + dy);
  ctx.lineTo(cx + s / 2, bottom);
  ctx.lineTo(cx - s / 2, bottom);
  ctx.closePath();
  ctx.fillStyle = "#1a4d5c";
  ctx.strokeStyle = SimKit.COL.cyan;
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - s / 2, top + dy);
  ctx.lineTo(cx - s / 2 + dx, top);
  ctx.lineTo(cx + s / 2 + dx, top);
  ctx.lineTo(cx + s / 2, top + dy);
  ctx.closePath();
  ctx.fillStyle = "#2f8796";
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + s / 2, top + dy);
  ctx.lineTo(cx + s / 2 + dx, top);
  ctx.lineTo(cx + s / 2 + dx, bottom - dy);
  ctx.lineTo(cx + s / 2, bottom);
  ctx.closePath();
  ctx.fillStyle = "#123843";
  ctx.fill();
  ctx.stroke();
}

function drawDisplacedKey(ctx, w, data) {
  const bw = 214;
  const bh = 108;
  const x = w - bw - 12;
  const y = 36;
  const draft = Math.max(0, Math.min(1, data.draft || 0));
  ctx.save();
  ctx.fillStyle = "rgba(14,20,28,0.9)";
  ctx.strokeStyle = "rgba(62,224,200,0.65)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.rect(x, y, bw, bh);
  ctx.fill();
  ctx.stroke();
  const barX = x + 10;
  const barW = bw - 20;
  ctx.strokeRect(barX, y + 10, barW, 14);
  ctx.fillStyle = "rgba(62,224,200,0.55)";
  ctx.fillRect(barX + 1, y + 11, Math.max(3, (barW - 2) * draft), 12);
  ctx.restore();
  SimKit.label(ctx, `displaced water  ${SimKit.num(data.displacedLitres, 2)} L`, x + 10, y + 40, SimKit.COL.cyan, "left");
  SimKit.label(ctx, cubicText(data.displacedM3), x + 10, y + 58, SimKit.COL.ink, "left");
  SimKit.label(ctx, `weighs ${SimKit.num(data.upthrust, 2)} N = upthrust`, x + 10, y + 78, SimKit.COL.ink, "left");
}

function cubicText(m3) {
  const value = Number(m3);
  if (!(value > 0)) return "0 m³";
  const exp = Math.floor(Math.log10(value));
  const mant = value / 10 ** exp;
  const digits = "⁰¹²³⁴⁵⁶⁷⁸⁹";
  const sup = String(exp).replace("-", "⁻").replace(/[0-9]/g, (digit) => digits[digit]);
  return `${mant.toFixed(2)}×10${sup} m³`;
}

function upthrustModel(state) {
  const volume = state.litres / 1000;
  const visual = 0.34 + Math.min(0.28, Math.cbrt(volume) * 2.2);
  const weight = state.mass * SimKit.G;
  const maxUpthrust = state.liquid * volume * SimKit.G;
  return {
    volume,
    visual,
    mass: state.mass,
    liquid: state.liquid,
    density: state.mass / volume,
    weight,
    maxUpthrust,
  };
}

function floatCenter(model, surface) {
  const draft = Math.min(1, model.mass / Math.max(model.liquid * model.volume, 1e-9));
  return surface - draft * model.visual + model.visual / 2;
}

function submersion(model, centerY, surface) {
  const bottom = centerY - model.visual / 2;
  const draft = Math.max(0, Math.min(1, (surface - bottom) / model.visual));
  const displaced = draft * model.volume;
  return { draft, displaced, upthrust: model.liquid * displaced * SimKit.G };
}

function blockPicture(state, id, motion) {
  const model = upthrustModel(state);
  const surface = 1.35;
  const centerY = motion && Number.isFinite(motion.centerY) ? motion.centerY : floatCenter(model, surface);
  const live = submersion(model, centerY, surface);
  const sinking = model.weight > model.maxUpthrust + 0.05;
  const litres = live.displaced * 1000;
  const same = `The weight of the displaced water equals the upthrust. ${SimKit.num(litres, 2)} L of water (${cubicText(live.displaced)}) weighs ${SimKit.num(live.upthrust, 2)} N, so the upthrust is ${SimKit.num(live.upthrust, 2)} N.`;
  let notice;
  if (sinking) {
    notice = `${same} The object is denser than the water. That upthrust is less than the weight, so the net force is downward and the object sinks.`;
  } else if (live.draft > 0.995) {
    notice = `${same} The object is fully submerged, so the displaced water is its whole volume.`;
  } else {
    notice = `${same} The object floats, so the displaced water is only the part under the surface.`;
  }
  return {
    notice,
    metrics: [
      { label: "Displaced water", value: `${SimKit.num(litres, 2)} L` },
      { label: "Weight of displaced water", value: `${SimKit.num(live.upthrust, 2)} N` },
      { label: "Upthrust", value: `${SimKit.num(live.upthrust, 2)} N` },
      { label: "Weight", value: `${SimKit.num(model.weight, 2)} N` },
      { label: "Submerged", value: `${SimKit.num(live.draft * 100, 0)}%` },
      { label: "Density m/V", value: `${SimKit.num(model.density, 0)} kg m⁻³` },
    ],
    displacedLitres: litres,
    displacedM3: live.displaced,
    upthrust: live.upthrust,
    view: {
      shape: "cube",
      surface,
      side: Math.cbrt(model.volume) * 2.2,
      centerY,
      weight: model.weight,
      upthrust: live.upthrust,
      drag: 0,
      velocityY: motion ? motion.vy : 0,
      radius: 0.01,
      showDisplaced: false,
      displacedDraft: live.draft,
      displacedLitres: litres,
    },
    draft: live.draft,
    floats: !sinking,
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
  const yNorm = Math.max(0, Math.min(1, (data.view.centerY || 0.4) / 1.7));
  const objectY = bottom - 36 - yNorm * (bottom - top - 80);
  if (data.view.shape === "sphere") {
    ctx.fillStyle = SimKit.COL.ink;
    ctx.beginPath();
    ctx.arc(left + tankW / 2, objectY, 16, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const side = 64;
    const topOfObject = objectY - side / 2;
    SimKit.roundRect(ctx, left + tankW / 2 - side / 2, topOfObject, side, side, 4);
    ctx.fillStyle = SimKit.COL.gold;
    ctx.fill();
    ctx.strokeStyle = "#e7c56a";
    ctx.stroke();
  }
  SimKit.label(ctx, "W", left + 12, objectY + 22, SimKit.COL.gold);
  SimKit.label(ctx, "U", left + 12, objectY - 22, SimKit.COL.cyan);
  if (data.displacedLitres != null) {
    const frac = Math.max(0.04, Math.min(1, data.draft || 0));
    const colW = 26;
    const colH = Math.min(150, bottom - surfaceY - 8);
    const colX = left + tankW + 28;
    ctx.strokeStyle = SimKit.COL.cyan;
    ctx.strokeRect(colX, surfaceY, colW, colH);
    ctx.fillStyle = "rgba(62,224,200,0.5)";
    ctx.fillRect(colX + 2, surfaceY + colH * (1 - frac) + 2, colW - 4, colH * frac - 4);
    SimKit.plate(ctx, [
      `displaced water  ${SimKit.num(data.displacedLitres, 2)} L`,
      `weight of that water  ${SimKit.num(data.upthrust, 2)} N`,
      "equals the upthrust",
    ], colX + colW + 12, top);
  }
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
    } else if (point.x < point.w * 0.46) {
      const fraction = (point.y - 28) / Math.max(80, point.h - 56);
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
  const split = w * 0.46;
  const top = 28;
  const bottom = h - 22;
  const x = Math.min(128, Math.max(78, split * 0.4));
  const massH = Math.max(52, Math.min(68, h * 0.13));
  const massW = 92;
  const usable = Math.max(140, bottom - top - massH);
  const naturalLen = usable * 0.68;
  const extLen = Math.min(usable - naturalLen, (model.x / 0.04) * usable * 0.16);
  const natural = top + naturalLen;
  const massY = Math.min(bottom - massH, natural + extLen);
  const amp = 24;
  ctx.strokeStyle = SimKit.COL.muted;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x - 58, top);
  ctx.lineTo(x + 58, top);
  ctx.stroke();
  ctx.save();
  ctx.setLineDash([5, 5]);
  ctx.strokeStyle = "rgba(231,238,246,0.4)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x - amp - 8, natural);
  ctx.lineTo(x + amp + 36, natural);
  ctx.stroke();
  ctx.restore();
  SimKit.spring(ctx, x, top + 6, massY, model.straight ? SimKit.COL.cyan : SimKit.COL.amber, amp);
  SimKit.roundRect(ctx, x - massW / 2, massY, massW, massH, 7);
  ctx.fillStyle = "#d5e2ee";
  ctx.fill();
  ctx.strokeStyle = SimKit.COL.gold;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  const labelX = Math.min(x + amp + 14, split - 8);
  SimKit.label(ctx, `x  ${SimKit.num(model.x, 3)} m`, labelX, (natural + massY) / 2, SimKit.COL.ink, "left");
  SimKit.label(ctx, `F  ${SimKit.num(model.force, 2)} N`, labelX, massY + massH / 2, model.straight ? SimKit.COL.cyan : SimKit.COL.amber, "left");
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
  SimKit.label(ctx, `${SimKit.num(model.force, 2)} N`, X(model.x) + 8, Y(model.force) - 12, SimKit.COL.gold, "left");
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
    SimKit.plate(ctx, [
      `stress  ${SimKit.sci(stress, 2)} Pa`,
      `strain  ${SimKit.sci(strain, 2)}`,
      `extension  ${SimKit.num(extension * 1000, 2)} mm`,
      `E  ${SimKit.num(ui.state.young, 0)} GPa`,
    ], 16, 16);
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
  const y = h * 0.56;
  const jaw = Math.min(78, h * 0.16);
  const x0 = 72;
  const x1 = Math.min(w * 0.68, w - 150);
  ctx.strokeStyle = SimKit.COL.muted;
  ctx.lineWidth = 6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x0, y - jaw);
  ctx.lineTo(x0, y + jaw);
  ctx.moveTo(x1, y - jaw * 0.62);
  ctx.lineTo(x1, y + jaw * 0.62);
  ctx.stroke();
  ctx.strokeStyle = SimKit.COL.cyan;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x0, y);
  ctx.lineTo(x1, y);
  ctx.stroke();
  const extra = Math.min(110, 22 + extension * 5000);
  ctx.strokeStyle = SimKit.COL.gold;
  ctx.setLineDash([5, 5]);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x1, y);
  ctx.lineTo(x1 + extra, y);
  ctx.stroke();
  ctx.setLineDash([]);
  SimKit.label(ctx, "original length", (x0 + x1) / 2, y - jaw - 10, SimKit.COL.muted, "center");
  SimKit.label(ctx, "extension shown larger than life", x0, y + jaw + 22, SimKit.COL.muted);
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
    SimKit.plate(ctx, [
      `strain  ${SimKit.sci(strain, 2)}`,
      `stress  ${SimKit.num(stress / 1e6, 0)} MPa`,
      straight ? `E  ${SimKit.sci(young, 2)} Pa` : `local gradient  ${SimKit.sci(gradient, 2)} Pa`,
    ], w - 16, 16, "right");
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
    SimKit.plate(ctx, [
      `mean diameter  ${SimKit.num((ui.state.d1 + ui.state.d2) / 2, 3)} mm`,
      `stress  ${SimKit.sci(stress, 2)} Pa`,
      `strain  ${SimKit.sci(strain, 2)}`,
      `E  ${Number.isFinite(young) ? `${SimKit.sci(young, 3)} Pa` : "—"}`,
    ], 16, 16);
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
