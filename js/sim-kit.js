/* Shared controls, canvas fit, and drawing helpers for the Unit 1 simulations. */
const SimKit = (() => {
  const G = 9.81;
  const COL = {
    bg: "#0e141c",
    ink: "#e7eef6",
    muted: "#93a4b8",
    cyan: "#3ee0c8",
    gold: "#f5c15a",
    amber: "#ff7a45",
    line: "rgba(147,164,184,0.55)",
    soft: "rgba(147,164,184,0.16)",
    mass: "#243246",
  };

  function num(value, digits) {
    const n = Number(value);
    if (!Number.isFinite(n)) return "—";
    const snapped = Math.abs(n) < 5e-9 ? 0 : n;
    return snapped.toFixed(digits);
  }

  function sci(value, places) {
    const n = Number(value);
    if (!Number.isFinite(n) || Math.abs(n) < 1e-15) return "0";
    return n.toExponential(places);
  }

  function stage(host, options) {
    const opts = options || {};
    host.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "sim";
    const frame = document.createElement("div");
    frame.className = "sim-stage";
    const canvas = document.createElement("canvas");
    const canvas3 = document.createElement("canvas");
    const overlay = document.createElement("canvas");
    const sizeClass = opts.size === "xtall" ? " is-xtall" : opts.size === "tall" ? " is-tall" : "";
    frame.className = `sim-stage${sizeClass}`;
    canvas.className = "sim-canvas";
    canvas3.className = "sim-canvas";
    canvas3.hidden = true;
    overlay.className = "sim-overlay";
    canvas.setAttribute("aria-label", opts.aria || "Physics simulation");
    frame.append(canvas, canvas3, overlay);

    const controls = document.createElement("div");
    controls.className = "sim-controls";
    const actions = document.createElement("div");
    actions.className = "sim-actions";
    const metrics = document.createElement("div");
    metrics.className = "sim-metrics";
    const notice = document.createElement("p");
    notice.className = "sim-notice";
    wrap.append(frame, controls, actions, metrics, notice);
    host.append(wrap);

    const state = {};
    const binders = {};
    let alive = true;
    let draw = () => {};
    let ctx2d = null;
    const cleanups = [];
    let raf = 0;
    let loopFn = null;
    let last = 0;
    let mode3d = false;

    function requestDraw() {
      if (alive) draw();
    }

    const observer = new ResizeObserver(() => requestDraw());
    observer.observe(frame);

    function cssSize() {
      const rect = frame.getBoundingClientRect();
      const w = Math.max(280, rect.width || 640);
      const h = Math.max(220, rect.height || 340);
      return { w, h };
    }

    function fit2d() {
      const { w, h } = cssSize();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const bw = Math.round(w * dpr);
      const bh = Math.round(h * dpr);
      if (canvas.width !== bw || canvas.height !== bh) {
        canvas.width = bw;
        canvas.height = bh;
      }
      const ctx = context2d();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      return { w, h, dpr, ctx };
    }

    function fitOverlay() {
      const rect = overlay.getBoundingClientRect();
      const w = Math.max(1, rect.width || cssSize().w);
      const h = Math.max(1, rect.height || cssSize().h);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const bw = Math.round(w * dpr);
      const bh = Math.round(h * dpr);
      if (overlay.width !== bw || overlay.height !== bh) {
        overlay.width = bw;
        overlay.height = bh;
      }
      const ctx = overlay.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      return { w, h, ctx };
    }

    function context2d() {
      if (!ctx2d) ctx2d = canvas.getContext("2d");
      return ctx2d;
    }

    function show3d(on) {
      mode3d = !!on;
      canvas.hidden = mode3d;
      canvas3.hidden = !mode3d;
    }

    function slider(spec) {
      const row = document.createElement("label");
      row.className = "sim-slider";
      row.dataset.key = spec.key;
      const name = document.createElement("span");
      name.textContent = spec.label;
      const input = document.createElement("input");
      input.type = "range";
      input.min = String(spec.min);
      input.max = String(spec.max);
      input.step = String(spec.step);
      input.value = String(spec.value);
      input.setAttribute("aria-label", spec.label);
      const value = document.createElement("span");
      value.className = "sim-value";

      function show(current) {
        state[spec.key] = current;
        const text = spec.format
          ? spec.format(current)
          : `${num(current, spec.digits ?? 1)}${spec.unit ? ` ${spec.unit}` : ""}`;
        value.textContent = text;
      }

      binders[spec.key] = (current) => {
        const clamped = Math.min(spec.max, Math.max(spec.min, current));
        input.value = String(clamped);
        // Keep the requested value. Reading the range back snaps to its step,
        // so a 16 ms frame never moved a cursor whose step was 0.05 s.
        show(clamped);
      };
      input.addEventListener("input", () => {
        show(Number(input.value));
        if (spec.onInput) spec.onInput(state[spec.key]);
        requestDraw();
      });
      show(spec.value);
      row.append(name, input, value);
      controls.append(row);
      return input;
    }

    function setKey(key, current) {
      if (binders[key]) binders[key](current);
      else state[key] = current;
    }

    function choice(spec) {
      state[spec.key] = spec.value;
      const row = document.createElement("div");
      row.className = "sim-seg";
      row.setAttribute("role", "group");
      row.setAttribute("aria-label", spec.label || spec.key);
      const buttons = [];
      for (const option of spec.options) {
        const buttonEl = document.createElement("button");
        buttonEl.type = "button";
        buttonEl.textContent = option.label;
        buttonEl.setAttribute("aria-pressed", option.id === spec.value ? "true" : "false");
        buttonEl.addEventListener("click", () => {
          state[spec.key] = option.id;
          for (const other of buttons) other.setAttribute("aria-pressed", other === buttonEl ? "true" : "false");
          if (spec.onPick) spec.onPick(option.id);
          requestDraw();
        });
        buttons.push(buttonEl);
        row.append(buttonEl);
      }
      actions.append(row);
      return row;
    }

    function button(labelText, fn) {
      const buttonEl = document.createElement("button");
      buttonEl.type = "button";
      buttonEl.className = "sim-btn";
      buttonEl.textContent = labelText;
      buttonEl.addEventListener("click", () => {
        fn(buttonEl);
      });
      actions.append(buttonEl);
      return buttonEl;
    }

    function legend(items) {
      const row = document.createElement("div");
      row.className = "sim-legend";
      for (const item of items) {
        const span = document.createElement("span");
        const swatch = document.createElement("i");
        swatch.style.background = item.color;
        span.append(swatch, document.createTextNode(item.label));
        row.append(span);
      }
      wrap.insertBefore(row, metrics);
    }

    function setMetrics(items) {
      metrics.replaceChildren();
      for (const item of items) {
        const cell = document.createElement("div");
        cell.className = "sim-metric";
        const title = document.createElement("b");
        title.textContent = item.label;
        const span = document.createElement("span");
        span.textContent = item.value;
        cell.append(title, span);
        metrics.append(cell);
      }
    }

    function setNotice(text) {
      notice.replaceChildren();
      const lead = document.createElement("b");
      lead.textContent = "Notice.";
      notice.append(lead, document.createTextNode(` ${text}`));
    }

    function loop(fn) {
      loopFn = fn;
      if (raf) return;
      last = 0;
      const step = (now) => {
        if (!alive || !loopFn) return;
        const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
        last = now;
        loopFn(dt);
        if (loopFn) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }

    function stopLoop() {
      loopFn = null;
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    }

    function onDestroy(fn) {
      cleanups.push(fn);
    }

    function destroy() {
      alive = false;
      stopLoop();
      observer.disconnect();
      for (const fn of cleanups) {
        try { fn(); } catch { /* finish the rest of the teardown */ }
      }
    }

    function pointer(handlers, target) {
      const el = target || canvas;
      let held = false;
      el.addEventListener("pointerdown", (event) => {
        held = true;
        el.setPointerCapture?.(event.pointerId);
        handlers.down?.(event, local(event, el), el);
      });
      el.addEventListener("pointermove", (event) => {
        if (handlers.move) handlers.move(event, local(event, el), el, held);
      });
      const end = (event) => {
        if (!held) return;
        held = false;
        handlers.up?.(event, local(event, el), el);
      };
      el.addEventListener("pointerup", end);
      el.addEventListener("pointercancel", end);
    }

    function local(event, el) {
      const rect = el.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top, w: rect.width, h: rect.height };
    }

    return {
      canvas,
      canvas3,
      overlay,
      frame,
      state,
      slider,
      setKey,
      choice,
      button,
      legend,
      setMetrics,
      setNotice,
      setDraw(fn) {
        draw = () => { if (alive) fn(); };
        requestDraw();
      },
      requestDraw,
      fit2d,
      fitOverlay,
      show3d,
      loop,
      stopLoop,
      onDestroy,
      destroy,
      pointer,
      isAlive: () => alive,
    };
  }

  function arrow(ctx, x1, y1, x2, y2, color, width) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 1.5) return;
    const head = Math.min(13, Math.max(7, len * 0.22));
    const ux = dx / len;
    const uy = dy / len;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width || 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2 - ux * (head - 1), y2 - uy * (head - 1));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - ux * head - uy * head * 0.5, y2 - uy * head + ux * head * 0.5);
    ctx.lineTo(x2 - ux * head + uy * head * 0.5, y2 - uy * head - ux * head * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function label(ctx, text, x, y, color, align, baseline) {
    ctx.save();
    ctx.fillStyle = color || COL.ink;
    ctx.font = "600 13px Literata, Georgia, serif";
    ctx.textAlign = align || "left";
    ctx.textBaseline = baseline || "middle";
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  function forceText(value) {
    const abs = Math.abs(Number(value) || 0);
    if (abs < 0.05) return `${num(value * 1000, abs < 0.005 ? 2 : 1)} mN`;
    return `${num(value, abs >= 100 ? 1 : 2)} N`;
  }

  function plate(ctx, rows, x, y, align) {
    const lines = rows.filter(Boolean).map((row) => (typeof row === "string" ? row : `${row.label}  ${row.value}`));
    if (!lines.length) return;
    ctx.save();
    ctx.font = "600 13px Literata, Georgia, serif";
    const widths = lines.map((text) => ctx.measureText(text).width);
    const tw = Math.max(...widths);
    const lineH = 18;
    const pad = 8;
    const bw = tw + pad * 2;
    const bh = lines.length * lineH + pad;
    const left = align === "right" ? x - bw : x;
    ctx.fillStyle = "rgba(14,20,28,0.88)";
    ctx.strokeStyle = "rgba(147,164,184,0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.rect(left, y, bw, bh);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    lines.forEach((text, index) => {
      ctx.fillStyle = index === 0 ? COL.gold : COL.ink;
      ctx.fillText(text, left + pad, y + 6 + index * lineH);
    });
    ctx.restore();
  }

  function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r || 0, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function axes(ctx, box) {
    ctx.save();
    ctx.strokeStyle = COL.line;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(box.l, box.t);
    ctx.lineTo(box.l, box.b);
    ctx.lineTo(box.r, box.b);
    ctx.stroke();
    ctx.restore();
  }

  function spring(ctx, x, y0, y1, color, amplitude) {
    const amp = amplitude || 13;
    const coils = 12;
    const steps = coils * 2;
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2.4, amp * 0.12);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const y = y0 + (y1 - y0) * t;
      const side = i === 0 || i === steps ? 0 : i % 2 ? 1 : -1;
      const px = x + side * amp;
      if (i === 0) ctx.moveTo(px, y);
      else ctx.lineTo(px, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function mapRange(value, a0, a1, b0, b1) {
    if (a1 === a0) return (b0 + b1) / 2;
    return b0 + ((value - a0) / (a1 - a0)) * (b1 - b0);
  }

  return { G, COL, num, sci, stage, arrow, label, forceText, plate, roundRect, axes, spring, mapRange };
})();
