const HookesSim = {
  mount(host) {
    host.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "sim";

    const canvas = document.createElement("canvas");
    canvas.className = "sim-canvas";
    canvas.setAttribute("aria-label", "Spring stretching as force and extension change");
    canvas.width = 720;
    canvas.height = 340;

    const controls = document.createElement("div");
    controls.className = "sim-controls";

    const kField = slider("Stiffness k", "k", 10, 80, 1, 40, "N m⁻¹");
    const xField = slider("Extension x", "x", 0, 0.08, 0.001, 0.04, "m");
    controls.append(kField.row, xField.row);

    const readout = document.createElement("p");
    readout.className = "sim-readout";
    readout.id = "hookes-readout";

    wrap.append(canvas, controls, readout);
    host.append(wrap);

    const ctx = canvas.getContext("2d");
    let alive = true;

    function draw() {
      if (!alive) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(320, rect.width || 720);
      const h = 340;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const k = Number(kField.input.value);
      const x = Number(xField.input.value);
      const force = k * x;
      const energy = 0.5 * force * x;

      kField.value.textContent = `${k.toFixed(0)} N m⁻¹`;
      xField.value.textContent = `${x.toFixed(3)} m`;
      readout.textContent = `F = kx = ${force.toFixed(2)} N    E_el = ½Fx = ${energy.toFixed(3)} J`;

      const left = 28;
      const mid = w * 0.36;
      const springX = left + (mid - left) * 0.48;
      const top = 36;
      const natural = 108;
      const extra = (x / 0.08) * 96;
      const end = top + natural + extra;
      canvas.dataset.springEnd = end.toFixed(1);

      ctx.strokeStyle = "#8ea3b8";
      ctx.fillStyle = "#8ea3b8";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(left, top);
      ctx.lineTo(mid - 16, top);
      ctx.stroke();
      ctx.lineWidth = 1;
      for (let i = 0; i < 9; i += 1) {
        ctx.beginPath();
        ctx.moveTo(left + 8 + i * 16, top);
        ctx.lineTo(left + i * 16, top + 10);
        ctx.stroke();
      }

      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "rgba(232,241,250,0.35)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(springX - 28, top + natural);
      ctx.lineTo(springX + 28, top + natural);
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.strokeStyle = "#3ee0c8";
      ctx.lineWidth = 2;
      const coils = 12;
      const amp = 16;
      const steps = coils * 2;
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const y = top + (end - top) * t;
        const side = i === 0 || i === steps ? 0 : i % 2 === 0 ? -1 : 1;
        const px = springX + side * amp;
        if (i === 0) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      ctx.stroke();

      const massW = 64;
      const massH = 36;
      ctx.fillStyle = "#243246";
      ctx.strokeStyle = "#f5c15a";
      ctx.lineWidth = 2;
      roundRect(ctx, springX - massW / 2, end, massW, massH, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e7eef6";
      ctx.font = "600 13px Literata, serif";
      ctx.textAlign = "center";
      ctx.fillText("load", springX, end + 23);

      ctx.strokeStyle = "#ff7a45";
      ctx.fillStyle = "#ff7a45";
      ctx.lineWidth = 2;
      const arrowX = springX + 52;
      ctx.beginPath();
      ctx.moveTo(arrowX, end + 6);
      ctx.lineTo(arrowX, end + massH + 28);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(arrowX, end + massH + 34);
      ctx.lineTo(arrowX - 6, end + massH + 22);
      ctx.lineTo(arrowX + 6, end + massH + 22);
      ctx.fill();
      ctx.font = "600 14px Literata, serif";
      ctx.textAlign = "left";
      ctx.fillText("F", arrowX + 10, end + massH + 16);

      ctx.strokeStyle = "#e7eef6";
      ctx.fillStyle = "#e7eef6";
      const dimX = springX + 78;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(dimX, top + natural);
      ctx.lineTo(dimX, end);
      ctx.moveTo(dimX - 5, top + natural);
      ctx.lineTo(dimX + 5, top + natural);
      ctx.moveTo(dimX - 5, end);
      ctx.lineTo(dimX + 5, end);
      ctx.stroke();
      ctx.textAlign = "left";
      ctx.fillText("x", dimX + 8, (top + natural + end) / 2 + 4);

      const plotL = w * 0.58;
      const plotR = w - 28;
      const plotT = 48;
      const plotB = 292;
      ctx.strokeStyle = "#93a4b8";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(plotL, plotT);
      ctx.lineTo(plotL, plotB);
      ctx.lineTo(plotR, plotB);
      ctx.stroke();
      ctx.fillStyle = "#93a4b8";
      ctx.font = "13px Literata, serif";
      ctx.textAlign = "center";
      ctx.fillText("x / m", (plotL + plotR) / 2, plotB + 22);
      ctx.save();
      ctx.translate(plotL - 16, (plotT + plotB) / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText("F / N", 0, 0);
      ctx.restore();

      const xMax = 0.08;
      const fMax = 8;
      const px = (metres) => plotL + (metres / xMax) * (plotR - plotL);
      const py = (newtons) => plotB - (newtons / fMax) * (plotB - plotT);

      ctx.fillStyle = "rgba(245, 193, 90, 0.28)";
      ctx.beginPath();
      ctx.moveTo(px(0), py(0));
      ctx.lineTo(px(x), py(0));
      ctx.lineTo(px(x), py(force));
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#3ee0c8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px(0), py(0));
      ctx.lineTo(px(x), py(force));
      ctx.stroke();
      ctx.fillStyle = "#f5c15a";
      ctx.beginPath();
      ctx.arc(px(x), py(force), 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f5c15a";
      ctx.textAlign = "left";
      ctx.fillText("area = E_el", plotL + 12, plotT + 16);
    }

    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    kField.input.addEventListener("input", draw);
    xField.input.addEventListener("input", draw);
    draw();
    document.fonts.ready.then(draw);

    return {
      destroy() {
        alive = false;
        observer.disconnect();
      },
    };
  },
};

function slider(label, name, min, max, step, value, unit) {
  const row = document.createElement("label");
  row.className = "sim-slider";
  const nameEl = document.createElement("span");
  nameEl.textContent = label;
  const input = document.createElement("input");
  input.type = "range";
  input.name = name;
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(value);
  input.setAttribute("aria-label", label);
  const valueEl = document.createElement("span");
  valueEl.className = "sim-value";
  row.append(nameEl, input, valueEl);
  return { row, input, value: valueEl, unit };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
