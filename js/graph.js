const Graph = (() => {
  const SHORT = {
    u1: "Mechanics and materials",
    u2: "Waves and electricity",
    u3: "Practical skills I",
    u4: "Fields and particles",
    u5: "Thermodynamics and cosmology",
    u6: "Practical skills II",
  };
  const INK = ["#7eb6c9", "#e2c27a", "#d9896a", "#8eabc4", "#7dbaa2", "#c4a4b0"];

  let svg;
  let world;
  let tip;
  let labelLayer;
  let nodes = [];
  let edges = [];
  let byId = new Map();
  let tx = 0;
  let ty = 0;
  let k = 1;
  let focus = null;
  let anim = 0;
  let onOpen = () => {};
  let host;

  function rng(seed) {
    let state = seed >>> 0;
    return () => {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function layout(tree) {
    nodes = [];
    edges = [];
    const anchors = [
      [240, 260],
      [1680, 90],
      [2920, 340],
      [80, 1560],
      [1620, 1380],
      [3080, 1680],
    ];
    tree.units.forEach((unit, index) => {
      const rand = rng(1009 + index * 7919);
      const ax = anchors[index][0] + (rand() - 0.5) * 140;
      const ay = anchors[index][1] + (rand() - 0.5) * 120;
      const unitNode = {
        id: unit.id,
        kind: "unit",
        unitId: unit.id,
        chapterId: null,
        parent: null,
        x: ax,
        y: ay,
        vx: 0,
        vy: 0,
        r: 16,
        label: `Unit ${unit.code}`,
        sub: SHORT[unit.id] || unit.name,
        ink: INK[index % INK.length],
        blurb: `${unit.paper}. ${unit.chapters.length} chapters.`,
        topicIds: [],
      };
      const locals = [unitNode];
      unit.chapters.forEach((chapter) => {
        const angle = rand() * Math.PI * 2;
        const radius = 168 + rand() * 120 + chapter.topics.length * 6;
        const chapterNode = {
          id: chapter.id,
          kind: "chapter",
          unitId: unit.id,
          chapterId: chapter.id,
          parent: unitNode,
          x: ax + Math.cos(angle) * radius,
          y: ay + Math.sin(angle) * radius * (0.72 + rand() * 0.45),
          vx: 0,
          vy: 0,
          r: 7,
          label: chapter.name,
          ink: unitNode.ink,
          blurb: `${chapter.topics.length} topics`,
          topicIds: chapter.topics.map((topic) => topic.id),
        };
        unitNode.topicIds.push(...chapterNode.topicIds);
        locals.push(chapterNode);
        edges.push({ from: unitNode, to: chapterNode });
        chapter.topics.forEach((topic) => {
          const spread = rand() * Math.PI * 2;
          const orbit = 42 + rand() * 58;
          const topicNode = {
            id: topic.id,
            kind: "topic",
            unitId: unit.id,
            chapterId: chapter.id,
            parent: chapterNode,
            x: chapterNode.x + Math.cos(spread) * orbit,
            y: chapterNode.y + Math.sin(spread) * orbit * (0.75 + rand() * 0.5),
            vx: 0,
            vy: 0,
            r: 4.4,
            label: topic.name,
            spec: topic.id,
            ink: unitNode.ink,
            blurb: topic.blurb || `Specification ${topic.id}.`,
            topicIds: [topic.id],
          };
          locals.push(topicNode);
          edges.push({ from: chapterNode, to: topicNode });
        });
      });
      for (let step = 0; step < 180; step += 1) {
        for (const node of locals) {
          node.vx = 0;
          node.vy = 0;
        }
        for (let i = 0; i < locals.length; i += 1) {
          for (let j = i + 1; j < locals.length; j += 1) {
            const a = locals[i];
            const b = locals[j];
            let dx = b.x - a.x;
            let dy = b.y - a.y;
            const dist = Math.hypot(dx, dy) || 0.01;
            dx /= dist;
            dy /= dist;
            const gap = a.kind === "topic" && b.kind === "topic" ? 34 : 58;
            const push = (gap * gap) / (dist * dist);
            a.vx -= dx * push;
            a.vy -= dy * push;
            b.vx += dx * push;
            b.vy += dy * push;
          }
        }
        for (const node of locals) {
          if (!node.parent) continue;
          const dx = node.parent.x - node.x;
          const dy = node.parent.y - node.y;
          const dist = Math.hypot(dx, dy) || 1;
          const rest = node.kind === "topic" ? 62 : 188;
          const pull = (dist - rest) * 0.045;
          node.vx += (dx / dist) * pull;
          node.vy += (dy / dist) * pull;
          node.parent.vx -= (dx / dist) * pull * 0.25;
          node.parent.vy -= (dy / dist) * pull * 0.25;
        }
        unitNode.vx += (ax - unitNode.x) * 0.12;
        unitNode.vy += (ay - unitNode.y) * 0.12;
        for (const node of locals) {
          node.x += Math.max(-14, Math.min(14, node.vx * 0.42));
          node.y += Math.max(-14, Math.min(14, node.vy * 0.42));
        }
      }
      nodes.push(...locals);
    });
    byId = new Map(nodes.map((node) => [node.id, node]));
  }

  function el(name) {
    return document.createElementNS("http://www.w3.org/2000/svg", name);
  }

  function mount(target, tree, openTopic) {
    host = target;
    onOpen = openTopic;
    layout(tree);
    host.innerHTML = "";
    svg = el("svg");
    svg.setAttribute("class", "graph-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Syllabus graph. Drag to move. Scroll to zoom. Click a topic to open it.");
    world = el("g");
    svg.append(world);
    const edgeLayer = el("g");
    const nodeLayer = el("g");
    world.append(edgeLayer, nodeLayer);

    for (const edge of edges) {
      const line = el("line");
      line.setAttribute("x1", edge.from.x);
      line.setAttribute("y1", edge.from.y);
      line.setAttribute("x2", edge.to.x);
      line.setAttribute("y2", edge.to.y);
      edge.el = line;
      edgeLayer.append(line);
    }

    for (const node of nodes) {
      const group = el("g");
      group.dataset.id = node.id;
      group.dataset.kind = node.kind;
      group.setAttribute("class", `g-node g-${node.kind}`);
      const ring = el("circle");
      ring.setAttribute("class", "ring");
      const hit = el("circle");
      hit.setAttribute("class", "hit");
      hit.setAttribute("cx", node.x);
      hit.setAttribute("cy", node.y);
      const dot = el("circle");
      dot.setAttribute("class", "dot");
      dot.setAttribute("cx", node.x);
      dot.setAttribute("cy", node.y);
      dot.setAttribute("r", node.r);
      const label = el("text");
      label.setAttribute("text-anchor", "middle");
      const line1 = el("tspan");
      line1.textContent = node.kind === "unit" ? node.label : node.label;
      line1.setAttribute("x", "0");
      label.append(line1);
      if (node.sub) {
        const line2 = el("tspan");
        line2.textContent = node.sub;
        line2.setAttribute("x", "0");
        line2.setAttribute("dy", "1.2em");
        line2.setAttribute("class", "sub");
        label.append(line2);
      }
      label.setAttribute("visibility", "hidden");
      group.append(ring, hit, dot, label);
      node.group = group;
      node.ring = ring;
      node.hit = hit;
      node.dot = dot;
      nodeLayer.append(group);
    }

    labelLayer = document.createElement("div");
    labelLayer.className = "label-layer";
    tip = document.createElement("div");
    tip.className = "tip";
    tip.hidden = true;
    host.append(svg, labelLayer, tip);

    svg.addEventListener("pointerdown", onDown);
    svg.addEventListener("pointermove", onMove);
    svg.addEventListener("pointerup", onUp);
    svg.addEventListener("click", onClick);
    svg.addEventListener("wheel", onWheel, { passive: false });
    svg.addEventListener("pointerleave", () => {
      tip.hidden = true;
    });
    paint();
    fit(bounds(nodes), false);
  }

  function bounds(list) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const node of list) {
      minX = Math.min(minX, node.x - 80);
      minY = Math.min(minY, node.y - 80);
      maxX = Math.max(maxX, node.x + 80);
      maxY = Math.max(maxY, node.y + 80);
    }
    return { minX, minY, maxX, maxY };
  }

  function viewOf(box) {
    const w = svg.clientWidth || 800;
    const h = svg.clientHeight || 600;
    const bw = Math.max(1, box.maxX - box.minX);
    const bh = Math.max(1, box.maxY - box.minY);
    const next = Math.min((w - 80) / bw, (h - 80) / bh);
    return {
      k: Math.max(0.18, Math.min(3.2, next)),
      tx: (w - bw * next) / 2 - box.minX * next,
      ty: (h - bh * next) / 2 - box.minY * next,
    };
  }

  function apply() {
    world.setAttribute("transform", `translate(${tx} ${ty}) scale(${k})`);
    const inv = 1 / k;
    for (const node of nodes) {
      node.hit.setAttribute("r", node.kind === "topic" ? 16 * inv : node.r + 8 * inv);
      const ringR = node.r + 7 * inv;
      node.ring.setAttribute("cx", node.x);
      node.ring.setAttribute("cy", node.y);
      node.ring.setAttribute("r", ringR);
      node.ring.setAttribute("stroke-width", (node.kind === "topic" ? 0 : 2) * inv);
      const frac = node.kind === "topic" ? 0 : Progress.fraction(node.topicIds);
      const circ = 2 * Math.PI * ringR;
      node.ring.setAttribute("stroke-dasharray", `${circ * frac} ${circ}`);
      node.ring.setAttribute("transform", `rotate(-90 ${node.x} ${node.y})`);
      node.ring.setAttribute("visibility", node.kind === "topic" || frac === 0 ? "hidden" : "visible");
    }
    placeLabels();
  }

  function placeLabels() {
    if (!labelLayer) return;
    labelLayer.replaceChildren();
    const placed = [];
    const order = [...nodes].sort((a, b) => rank(a) - rank(b));
    for (const node of order) {
      if (!labelVisible(node)) continue;
      const name = node.kind === "unit" ? node.sub : node.label;
      const sx = node.x * k + tx;
      const sy = node.y * k + ty;
      const width = Math.min(168, 8 + name.length * 6.4);
      const height = node.kind === "unit" ? 34 : 18;
      const gap = node.r * k + 8;
      const spots = [
        { x: sx - width / 2, y: sy + gap },
        { x: sx - width / 2, y: sy - gap - height },
        { x: sx + gap, y: sy - height / 2 },
        { x: sx - gap - width, y: sy - height / 2 },
      ];
      const spot = spots.find((box) => !placed.some((old) => overlap(box, old, width, height)));
      if (!spot) continue;
      placed.push({ x: spot.x, y: spot.y, w: width, h: height });
      const label = document.createElement("div");
      label.className = `graph-label ${node.kind}`;
      label.style.left = `${spot.x}px`;
      label.style.top = `${spot.y}px`;
      label.style.maxWidth = `${width}px`;
      label.textContent = name;
      labelLayer.append(label);
    }
  }

  function rank(node) {
    if (node.kind === "unit") return 0;
    if (node.kind === "chapter") return 1;
    return 2;
  }

  function overlap(box, old, width, height) {
    return box.x < old.x + old.w + 6 && box.x + width + 6 > old.x && box.y < old.y + old.h + 4 && box.y + height + 4 > old.y;
  }

  function labelVisible(node) {
    if (node.kind === "unit") return true;
    if (!focus) return false;
    if (focus.kind === "unit") {
      if (node.unitId !== focus.id) return false;
      return node.kind === "chapter";
    }
    if (node.chapterId !== focus.id && node.id !== focus.id) return false;
    return node.kind !== "topic" || k > 1.05;
  }

  function dimmed(node) {
    if (!focus) return false;
    if (focus.kind === "unit") return node.unitId !== focus.id;
    return node.chapterId !== focus.id && node.id !== focus.unitId && node.id !== focus.id;
  }

  function paint() {
    for (const node of nodes) {
      const studied = node.kind === "topic" && Progress.isStudied(node.id);
      node.group.classList.toggle("is-studied", studied);
      node.group.classList.toggle("is-dim", dimmed(node));
      node.dot.setAttribute("fill", studied ? "#3ee0c8" : node.kind === "unit" ? "#18222e" : "#1c2733");
      node.dot.setAttribute("stroke", studied ? "#3ee0c8" : node.ink);
      node.dot.setAttribute("stroke-width", node.kind === "unit" ? 2.4 : 1.4);
    }
    for (const edge of edges) {
      const hot = edge.to.kind === "topic" && Progress.isStudied(edge.to.id);
      edge.el.setAttribute("stroke", hot ? "rgba(62,224,200,0.75)" : "rgba(176,196,214,0.38)");
      edge.el.classList.toggle("is-dim", dimmed(edge.to));
    }
    apply();
  }

  function fit(box, animate) {
    moveTo(viewOf(box), animate);
  }

  function moveTo(next, animate) {
    cancelAnimationFrame(anim);
    const from = { tx, ty, k };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!animate || reduce) {
      tx = next.tx;
      ty = next.ty;
      k = next.k;
      apply();
      return;
    }
    const t0 = performance.now();
    const step = (now) => {
      const u = Math.min(1, (now - t0) / 340);
      const e = 1 - (1 - u) ** 3;
      tx = from.tx + (next.tx - from.tx) * e;
      ty = from.ty + (next.ty - from.ty) * e;
      k = from.k + (next.k - from.k) * e;
      apply();
      if (u < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }

  function focusedNodes() {
    if (!focus) return nodes;
    if (focus.kind === "unit") return nodes.filter((node) => node.unitId === focus.id);
    return nodes.filter((node) => node.chapterId === focus.id || node.id === focus.id || node.id === focus.unitId);
  }

  function activate(node) {
    if (!node) return;
    if (node.kind === "topic") {
      onOpen(node.id);
      return;
    }
    focus = node;
    paint();
    fit(bounds(focusedNodes()), true);
  }

  function showAll() {
    focus = null;
    paint();
    fit(bounds(nodes), true);
  }

  function zoomBy(factor, clientX, clientY) {
    const rect = svg.getBoundingClientRect();
    const mx = clientX - rect.left;
    const my = clientY - rect.top;
    const wx = (mx - tx) / k;
    const wy = (my - ty) / k;
    const next = Math.max(0.18, Math.min(3.4, k * factor));
    tx = mx - wx * next;
    ty = my - wy * next;
    k = next;
    apply();
  }

  let drag = null;
  let dragged = false;
  let pendingId = null;

  function onDown(event) {
    dragged = false;
    const id = event.target.closest("[data-id]")?.dataset.id;
    drag = { x: event.clientX, y: event.clientY, moved: false, id, pointerId: event.pointerId };
  }

  function onMove(event) {
    if (drag) {
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved && dx * dx + dy * dy > 16) {
        drag.moved = true;
        dragged = true;
        try {
          svg.setPointerCapture(drag.pointerId);
        } catch {
          /* A drag can continue without capture. */
        }
      }
      if (drag.moved) {
        tx += dx;
        ty += dy;
        drag.x = event.clientX;
        drag.y = event.clientY;
        apply();
        tip.hidden = true;
      }
      return;
    }
    const id = event.target.closest("[data-id]")?.dataset.id;
    const node = id ? byId.get(id) : null;
    if (!node) {
      tip.hidden = true;
      return;
    }
    tip.hidden = false;
    tip.replaceChildren();
    const title = document.createElement("strong");
    title.textContent = node.kind === "topic" ? node.label : node.sub || node.label;
    const meta = document.createElement("span");
    meta.textContent = node.kind === "topic" ? node.spec : node.label;
    const line = document.createElement("p");
    line.textContent = node.kind === "topic" && Progress.isStudied(node.id) ? "Studied" : node.blurb;
    tip.append(title, meta, line);
    const pad = 16;
    const left = Math.min(event.clientX + 14, window.innerWidth - 260);
    const top = Math.min(event.clientY + 14, window.innerHeight - 90);
    tip.style.left = `${Math.max(pad, left)}px`;
    tip.style.top = `${Math.max(pad, top)}px`;
  }

  function onUp() {
    if (!drag) return;
    dragged = drag.moved;
    pendingId = drag.id;
    drag = null;
  }

  function onClick(event) {
    const remembered = pendingId;
    pendingId = null;
    if (dragged) return;
    const id = event.target.closest("[data-id]")?.dataset.id || remembered;
    const picked = id ? byId.get(id) : null;
    if (picked) activate(picked);
  }

  function onWheel(event) {
    event.preventDefault();
    zoomBy(Math.exp(-event.deltaY * 0.0011), event.clientX, event.clientY);
  }

  return {
    mount,
    paint,
    showAll,
    zoomBy,
    focusName() {
      if (!focus) return "";
      if (focus.kind === "unit") return focus.sub || focus.label;
      return focus.label;
    },
    resize() {
      if (!svg) return;
      fit(bounds(focusedNodes()), false);
    },
  };
})();
