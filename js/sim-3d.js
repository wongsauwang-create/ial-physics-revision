/* Three.js scenes for vectors, free-body diagrams, moments, and fluids.
   Every scene keeps a canvas fallback in the 2D files if WebGL is missing. */
const Sim3D = (() => {
  function ok() {
    if (!window.THREE) return false;
    try {
      const test = document.createElement("canvas");
      return !!(test.getContext("webgl") || test.getContext("experimental-webgl"));
    } catch {
      return false;
    }
  }

  function disposeNode(obj) {
    if (!obj?.traverse) return;
    obj.traverse((node) => {
      if (node.geometry) node.geometry.dispose();
      if (node.material) {
        const list = Array.isArray(node.material) ? node.material : [node.material];
        list.forEach((material) => material.dispose?.());
      }
    });
  }

  function clearGroup(group) {
    for (let i = group.children.length - 1; i >= 0; i -= 1) {
      const child = group.children[i];
      group.remove(child);
      disposeNode(child);
    }
  }

  function makeArrow(THREE, from, vector, color) {
    const length = vector.length();
    if (length < 0.02) return null;
    const direction = vector.clone().normalize();
    const head = Math.min(0.16, Math.max(0.05, length * 0.26));
    return new THREE.ArrowHelper(direction, from, length, color, head, head * 0.55);
  }

  // A cone-and-shaft arrow drawn after the meshes. Depth is ignored so a ramp
  // or block cannot hide the shaft and leave the name sitting on an invisible tip.
  function makeFatArrow(THREE, from, vector, color, radius) {
    const length = vector.length();
    if (length < 0.04) return null;
    const dir = vector.clone().normalize();
    const group = new THREE.Group();
    const headLen = Math.min(0.22, Math.max(0.14, length * 0.2));
    const shaftLen = Math.max(0.05, length - headLen);
    const r = radius || 0.046;
    // Transparent pass, depth ignored, so the shaft stays visible across the block
    // instead of disappearing inside it and leaving a gap under the face.
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 1,
      depthTest: false,
      depthWrite: false,
    });
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.86, shaftLen, 12), material);
    const head = new THREE.Mesh(new THREE.ConeGeometry(r * 2.35, headLen, 14), material.clone());
    const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    shaft.quaternion.copy(quat);
    head.quaternion.copy(quat);
    shaft.position.copy(from).add(dir.clone().multiplyScalar(shaftLen / 2));
    head.position.copy(from).add(dir.clone().multiplyScalar(shaftLen + headLen / 2));
    shaft.renderOrder = 20;
    head.renderOrder = 21;
    group.add(shaft, head);
    return group;
  }

  function attach(ui, cameraOpts) {
    const THREE = window.THREE;
    ui.show3d(true);
    const renderer = new THREE.WebGLRenderer({ canvas: ui.canvas3, antialias: true, alpha: false });
    renderer.setClearColor(0x0e141c, 1);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    const scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight(0xf4f7fb, 0.8));
    const sun = new THREE.DirectionalLight(0xffffff, 0.9);
    sun.position.set(4.5, 8, 5);
    scene.add(sun);
    const fill = new THREE.DirectionalLight(0x8fd0ff, 0.28);
    fill.position.set(-5, 2.5, -3);
    scene.add(fill);
    const world = new THREE.Group();
    const dyn = new THREE.Group();
    scene.add(world, dyn);
    const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 80);
    const opt = cameraOpts || {};
    const target = new THREE.Vector3(...(opt.target || [0, 0.4, 0]));
    let radius = opt.radius || 5;
    let yaw = opt.yaw ?? 0.2;
    let pitch = opt.pitch ?? 0.22;
    let lastX = 0;
    let lastY = 0;

    function place() {
      const cp = Math.cos(pitch);
      camera.position.set(
        target.x + radius * cp * Math.sin(yaw),
        target.y + radius * Math.sin(pitch),
        target.z + radius * cp * Math.cos(yaw),
      );
      camera.lookAt(target);
    }

    ui.pointer({
      down(_event, point) {
        lastX = point.x;
        lastY = point.y;
      },
      move(_event, point, _el, held) {
        if (!held) return;
        yaw += (point.x - lastX) * 0.0075;
        pitch = Math.max(-0.4, Math.min(1.15, pitch - (point.y - lastY) * 0.0065));
        lastX = point.x;
        lastY = point.y;
        ui.requestDraw();
      },
    }, ui.canvas3);

    function frame(nextTarget, nextRadius) {
      if (nextTarget) target.set(nextTarget[0], nextTarget[1], nextTarget[2]);
      if (Number.isFinite(nextRadius) && nextRadius > 0.4) radius = nextRadius;
    }

    function layout() {
      const rect = ui.canvas3.getBoundingClientRect();
      const w = Math.max(1, rect.width || 640);
      const h = Math.max(1, rect.height || 420);
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      place();
      camera.updateMatrixWorld(true);
      return { w, h };
    }

    function render() {
      layout();
      renderer.render(scene, camera);
    }

    function project(x, y, z, width, height) {
      camera.updateMatrixWorld(true);
      const worldPoint = new THREE.Vector3(x, y, z);
      const camPos = new THREE.Vector3();
      const camDir = new THREE.Vector3();
      camera.getWorldPosition(camPos);
      camera.getWorldDirection(camDir);
      const facing = worldPoint.clone().sub(camPos).dot(camDir);
      const projected = worldPoint.project(camera);
      const rect = ui.overlay.getBoundingClientRect();
      const w = width || rect.width || 1;
      const h = height || rect.height || 1;
      return {
        x: (projected.x * 0.5 + 0.5) * w,
        y: (-projected.y * 0.5 + 0.5) * h,
        ok: facing > 0.02 && projected.z >= -1 && projected.z <= 1,
      };
    }

    ui.onDestroy(() => {
      renderer.dispose();
      disposeNode(scene);
    });

    place();
    return { THREE, scene, camera, world, dyn, render, project, frame, layout };
  }

  function placeLabels(ctx, view, items, width, height, reserves, segments) {
    ctx.save();
    ctx.font = "600 13px Literata, Georgia, serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    const pad = 8;
    const bh = 22;
    const gap = 3;
    const boxes = [];
    // The drag hint is drawn at (16, 22) on every 3D scene. Keep pills out of it.
    const hintW = ctx.measureText("Drag to turn the view").width;
    boxes.push({ x: 0, top: 0, bw: hintW + 48, bh: 58 });
    for (const extra of reserves || []) {
      if (!extra) continue;
      boxes.push({ x: extra.x, top: extra.y, bw: extra.w, bh: extra.h });
    }

    function overlaps(box) {
      return boxes.some((other) => !(
        box.x + box.bw + gap <= other.x || other.x + other.bw + gap <= box.x
        || box.top + box.bh + gap <= other.top || other.top + other.bh + gap <= box.top
      ));
    }

    // Optional screen segments (a force shaft). Empty for every scene that does
    // not pass them, so those labels stay where they were.
    function hitsShaft(box) {
      if (!segments || !segments.length) return false;
      const padPx = 10;
      const left = box.x - padPx;
      const right = box.x + box.bw + padPx;
      const top = box.top - padPx;
      const bot = box.top + box.bh + padPx;
      return segments.some((seg) => {
        for (let i = 0; i <= 10; i += 1) {
          const t = i / 10;
          const x = seg.x1 + (seg.x2 - seg.x1) * t;
          const y = seg.y1 + (seg.y2 - seg.y1) * t;
          if (x >= left && x <= right && y >= top && y <= bot) return true;
        }
        return false;
      });
    }

    function blocked(box) {
      return overlaps(box) || hitsShaft(box);
    }

    function inside(box) {
      return box.x >= pad && box.top >= pad
        && box.x + box.bw <= width - pad
        && box.top + box.bh <= height - pad;
    }

    for (const item of items || []) {
      if (!item || !item.text) continue;
      const point = view.project(item.x, item.y, item.z, width, height);
      if (!point.ok) continue;
      const bw = ctx.measureText(item.text).width + 14;
      const candidates = [];
      for (const dist of [10, 18, 28, 40, 54, 70]) {
        candidates.push(
          [point.x + dist, point.y - bh / 2],
          [point.x - bw - dist, point.y - bh / 2],
          [point.x - bw / 2, point.y - bh - dist],
          [point.x - bw / 2, point.y + dist],
          [point.x + dist, point.y - bh - dist * 0.65],
          [point.x - bw - dist, point.y - bh - dist * 0.65],
          [point.x + dist, point.y + dist * 0.65],
          [point.x - bw - dist, point.y + dist * 0.65],
        );
      }
      let best = null;
      let bestDist = Infinity;
      for (const [x, top] of candidates) {
        const box = { x, top, bw, bh };
        if (!inside(box) || blocked(box)) continue;
        const edgeX = point.x < x ? x : point.x > x + bw ? x + bw : point.x;
        const edgeY = point.y < top ? top : point.y > top + bh ? top + bh : point.y;
        let dist = Math.hypot(edgeX - point.x, edgeY - point.y);
        if (item.prefer === "side") {
          const dx = Math.abs(x + bw / 2 - point.x);
          const dy = Math.abs(top + bh / 2 - point.y);
          if (dy > dx + 4) dist += 48;
        }
        if (dist < bestDist) {
          bestDist = dist;
          best = box;
        }
      }
      // Stay next to the tip. Walking down the canvas left names far from their arrows.
      if (!best) {
        best = {
          x: Math.max(pad, Math.min(width - bw - pad, point.x + 10)),
          top: Math.max(pad, Math.min(height - bh - pad, point.y - bh / 2)),
          bw,
          bh,
        };
        // Shaft avoidance is only passed for the marked falling sphere.
        if (segments && segments.length && blocked(best)) {
          const shifts = [36, 54, 72, 96];
          const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
          let nudged = null;
          for (const step of shifts) {
            for (const [dx, dy] of dirs) {
              const next = {
                x: Math.max(pad, Math.min(width - bw - pad, best.x + dx * step)),
                top: Math.max(pad, Math.min(height - bh - pad, best.top + dy * step)),
                bw,
                bh,
              };
              if (inside(next) && !blocked(next)) {
                nudged = next;
                break;
              }
            }
            if (nudged) break;
          }
          if (nudged) best = nudged;
        }
      }
      const hint = boxes[0];
      const hitsHint = (box) => !(
        box.x + box.bw + gap <= hint.x || hint.x + hint.bw + gap <= box.x
        || box.top + box.bh + gap <= hint.top || hint.top + hint.bh + gap <= box.top
      );
      function hitsExtra(box) {
        return boxes.slice(1).some((other) => !(
          box.x + box.bw + gap <= other.x || other.x + other.bw + gap <= box.x
          || box.top + box.bh + gap <= other.top || other.top + other.bh + gap <= box.top
        ));
      }
      if (item.prefer === "side" && hitsExtra(best)) {
        const shifts = [16, 28, 42];
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
        let nudged = null;
        for (const step of shifts) {
          for (const [dx, dy] of dirs) {
            const next = {
              x: Math.max(pad, Math.min(width - bw - pad, point.x + dx * step - (dx < 0 ? bw : 0))),
              top: Math.max(pad, Math.min(height - bh - pad, point.y + dy * step - bh / 2)),
              bw,
              bh,
            };
            if (inside(next) && !blocked(next)) {
              nudged = next;
              break;
            }
          }
          if (nudged) break;
        }
        if (nudged) best = nudged;
      }
      if (hitsHint(best)) {
        const tries = [
          { x: best.x, top: hint.top + hint.bh + gap + 2 },
          { x: hint.x + hint.bw + gap + 2, top: best.top },
          { x: hint.x + hint.bw + gap + 2, top: hint.top + hint.bh + gap + 2 },
          { x: best.x, top: hint.top - bh - gap - 2 },
        ];
        for (const attempt of tries) {
          const next = {
            x: Math.max(pad, Math.min(width - bw - pad, attempt.x)),
            top: Math.max(pad, Math.min(height - bh - pad, attempt.top)),
            bw,
            bh,
          };
          if (inside(next) && !hitsHint(next) && !(item.prefer === "side" && hitsExtra(next))) {
            best = next;
            break;
          }
        }
      }
      boxes.push(best);
      ctx.fillStyle = "rgba(14,20,28,0.9)";
      ctx.strokeStyle = item.color || "#e7eef6";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.rect(best.x, best.top, bw, bh);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = item.color || "#e7eef6";
      ctx.fillText(item.text, best.x + 7, best.top + bh / 2);
    }
    ctx.restore();
  }

  function standardMaterial(THREE, color, extras) {
    return new THREE.MeshStandardMaterial(Object.assign({
      color,
      roughness: 0.46,
      metalness: 0.08,
    }, extras || {}));
  }

  function addAxes(view, length) {
    const THREE = view.THREE;
    const origin = new THREE.Vector3(0, 0, 0);
    view.world.add(new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), origin, length, 0xff7a45, 0.14, 0.07));
    view.world.add(new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), origin, length, 0xf5c15a, 0.14, 0.07));
    view.world.add(new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), origin, length, 0x3ee0c8, 0.14, 0.07));
    const grid = new THREE.GridHelper(6.5, 13, 0x3a4c60, 0x223140);
    grid.position.y = -0.001;
    view.world.add(grid);
  }

  function syncVectors(view, spec) {
    if (!view._axes) {
      addAxes(view, 1.45);
      view._axes = true;
    }
    clearGroup(view.dyn);
    const THREE = view.THREE;
    for (const item of spec.arrows || []) {
      const arrow = makeArrow(THREE, new THREE.Vector3(...item.from), new THREE.Vector3(...item.vec), item.color);
      if (arrow) view.dyn.add(arrow);
    }
    for (const line of spec.lines || []) {
      const geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(...line.a),
        new THREE.Vector3(...line.b),
      ]);
      const material = new THREE.LineDashedMaterial({ color: line.color, dashSize: 0.07, gapSize: 0.045 });
      const obj = new THREE.Line(geometry, material);
      obj.computeLineDistances();
      view.dyn.add(obj);
    }
    view.render();
  }

  function ensureBody(view) {
    if (view._body) return view._body;
    const THREE = view.THREE;
    const rig = new THREE.Group();
    const ramp = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.16, 2.6),
      new THREE.MeshBasicMaterial({ color: 0x4d657c }),
    );
    ramp.position.y = -0.08;
    const rampEdge = new THREE.LineSegments(
      new THREE.EdgesGeometry(ramp.geometry),
      new THREE.LineBasicMaterial({ color: 0xd5e2ef }),
    );
    ramp.add(rampEdge);
    const blockHeight = 0.62;
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, blockHeight, 0.84),
      standardMaterial(THREE, 0xe4eef8, { roughness: 0.42, metalness: 0, emissive: 0x6d8eab, emissiveIntensity: 0.42 }),
    );
    const blockEdge = new THREE.LineSegments(
      new THREE.EdgesGeometry(block.geometry),
      new THREE.LineBasicMaterial({ color: 0xf5c15a }),
    );
    block.add(blockEdge);
    block.position.set(-0.12, blockHeight / 2, 0);
    rig.add(ramp, block);
    view.world.add(rig);
    const arrows = new THREE.Group();
    view.scene.add(arrows);
    view._body = { rig, ramp, rampEdge, block, blockEdge, arrows };
    return view._body;
  }

  function syncBody(view, data) {
    const body = ensureBody(view);
    const THREE = view.THREE;
    body.rig.rotation.z = data.theta;
    body.rig.updateMatrixWorld(true);
    clearGroup(body.arrows);
    const blockHeight = body.block.geometry.parameters.height;
    const center = new THREE.Vector3();
    body.block.getWorldPosition(center);
    const downSlope = new THREE.Vector3(-Math.cos(data.theta), -Math.sin(data.theta), 0).normalize();
    const upSlope = downSlope.clone().multiplyScalar(-1);
    const normal = new THREE.Vector3(-Math.sin(data.theta), Math.cos(data.theta), 0).normalize();
    const down = new THREE.Vector3(0, -1, 0);
    const top = center.clone().add(normal.clone().multiplyScalar(blockHeight / 2));

    function projectBox(size) {
      const geom = body.block.geometry.parameters;
      const hx = geom.width / 2;
      const hy = geom.height / 2;
      const hz = geom.depth / 2;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      let any = false;
      for (const x of [-hx, hx]) {
        for (const y of [-hy, hy]) {
          for (const z of [-hz, hz]) {
            const world = body.block.localToWorld(new THREE.Vector3(x, y, z));
            const screen = view.project(world.x, world.y, world.z, size.w, size.h);
            if (!screen.ok) continue;
            any = true;
            minX = Math.min(minX, screen.x);
            minY = Math.min(minY, screen.y);
            maxX = Math.max(maxX, screen.x);
            maxY = Math.max(maxY, screen.y);
          }
        }
      }
      if (!any) return null;
      const pad = 2;
      return { x: minX - pad, y: minY - pad, w: maxX - minX + pad * 2, h: maxY - minY + pad * 2 };
    }

    // Stay close to the block. Each arrow is fitted on its own so the normal
    // can shorten without pulling the weight back inside the block.
    let radius = 2.95;
    let size = null;
    let box = null;
    let weightLen = 0.8;
    let normalLen = 0.55;
    let parallelLen = 0.6;
    let frictionLen = 0.45;

    function reach(dir) {
      const geom = body.block.geometry.parameters;
      const hx = geom.width / 2;
      const hy = geom.height / 2;
      const hz = geom.depth / 2;
      let max = 0;
      for (const x of [-hx, hx]) {
        for (const y of [-hy, hy]) {
          for (const z of [-hz, hz]) {
            const world = body.block.localToWorld(new THREE.Vector3(x, y, z));
            max = Math.max(max, world.clone().sub(center).dot(dir));
          }
        }
      }
      return max;
    }

    function screenOf(point) {
      return view.project(point.x, point.y, point.z, size.w, size.h);
    }

    function onScreen(point) {
      const screen = screenOf(point);
      return screen.ok
        && screen.x >= 28 && screen.x <= size.w - 28
        && screen.y >= 36 && screen.y <= size.h - 48;
    }

    function clearsBlock(point) {
      if (!box) return true;
      const screen = screenOf(point);
      if (!screen.ok) return false;
      return screen.x < box.x - 8 || screen.x > box.x + box.w + 8
        || screen.y < box.y - 8 || screen.y > box.y + box.h + 8;
    }

    function longestOnScreen(start, dir, want) {
      let best = 0.28;
      for (let len = 0.28; len <= want + 1e-6; len += 0.05) {
        const tip = start.clone().add(dir.clone().multiplyScalar(len));
        if (!onScreen(tip)) break;
        best = len;
      }
      return best;
    }

    function firstClear(start, dir, minLen, maxLen) {
      let best = minLen;
      for (let len = minLen; len <= maxLen + 1e-6; len += 0.06) {
        const tip = start.clone().add(dir.clone().multiplyScalar(len));
        if (!onScreen(tip)) break;
        best = len;
        if (clearsBlock(tip)) break;
      }
      return best;
    }

    function shaftPixels(start, dir, len) {
      const tip = start.clone().add(dir.clone().multiplyScalar(len));
      const tail = screenOf(start);
      const head = screenOf(tip);
      if (!tail.ok || !head.ok) return -1;
      if (head.x < 28 || head.x > size.w - 28 || head.y < 36 || head.y > size.h - 48) return -1;
      return Math.hypot(head.x - tail.x, head.y - tail.y);
    }

    function pastBlockPixels(start, dir, len) {
      if (!box) return 0;
      const tip = start.clone().add(dir.clone().multiplyScalar(len));
      const head = screenOf(tip);
      if (!head.ok) return 0;
      const dx = head.x < box.x ? box.x - head.x : head.x > box.x + box.w ? head.x - (box.x + box.w) : 0;
      const dy = head.y < box.y ? box.y - head.y : head.y > box.y + box.h ? head.y - (box.y + box.h) : 0;
      return Math.hypot(dx, dy);
    }

    // A steep top-down view squashes a vertical arrow. Grow the shaft until it
    // reads, and stop when it is already long or it points straight at the camera.
    function extendWeight(start, dir, base) {
      const camPos = new THREE.Vector3();
      view.camera.getWorldPosition(camPos);
      const toCam = camPos.sub(start);
      const dist = toCam.length();
      if (!(dist > 1e-6) || !(base > 0)) return base;
      toCam.multiplyScalar(1 / dist);
      const align = Math.abs(dir.clone().normalize().dot(toCam));
      if (align > 0.975) return base;
      let len = base;
      let span = shaftPixels(start, dir, len);
      let past = pastBlockPixels(start, dir, len);
      if (span < 0) return base;
      if (span >= 96 && past >= 70) return len;
      for (let n = 0; n < 26; n += 1) {
        const next = Math.min(len + 0.15, 3.6);
        if (next <= len + 1e-6) break;
        const nextSpan = shaftPixels(start, dir, next);
        if (nextSpan < 0) break;
        const gained = nextSpan - span;
        len = next;
        span = nextSpan;
        past = pastBlockPixels(start, dir, len);
        if (span >= 96 && past >= 70) break;
        if (gained < 1.6 && len > base + 0.45) break;
      }
      return len;
    }

    for (let attempt = 0; attempt < 3; attempt += 1) {
      view.frame([center.x, center.y - 0.04, center.z], radius);
      size = view.layout();
      box = projectBox(size);
      const weightRoom = reach(down) + 0.72;
      weightLen = longestOnScreen(center, down, weightRoom);
      if (weightLen >= reach(down) + 0.32 || radius >= 3.45) break;
      radius *= 1.08;
    }
    const normalWant = Math.max(0.46, weightLen * (data.normal / Math.max(data.weight, 0.2)));
    normalLen = longestOnScreen(top, normal, Math.min(normalWant, 1.05));
    const parallelShare = Math.max(0.5, weightLen * (data.parallel / Math.max(data.weight, 0.2)));
    parallelLen = firstClear(center, downSlope, parallelShare, Math.max(weightLen * 0.92, parallelShare));
    const frictionShare = Math.max(0.42, weightLen * (data.friction / Math.max(data.weight, 0.2)));
    frictionLen = firstClear(center, upSlope, Math.min(frictionShare, 0.55), Math.min(parallelLen, 0.78));

    // The ramp is a solid slab through the origin. Under that plane it sits
    // between the camera and the block, so the block vanishes and the arrows
    // (which ignore depth) meet on empty slope. Draw the block after the ramp
    // and stop the ramp writing depth. Above the plane, depth stays as it was.
    const eye = new THREE.Vector3();
    view.camera.getWorldPosition(eye);
    const rampCovers = eye.dot(normal) < 0.05;
    body.ramp.renderOrder = 0;
    body.rampEdge.renderOrder = 0;
    body.block.renderOrder = rampCovers ? 3 : 0;
    body.blockEdge.renderOrder = rampCovers ? 4 : 0;
    body.ramp.material.depthWrite = !rampCovers;
    body.rampEdge.material.depthWrite = !rampCovers;
    body.blockEdge.material.depthTest = !rampCovers;
    body.block.material.emissiveIntensity = rampCovers ? 0.72 : 0.42;
    const shownWeight = extendWeight(center, down, weightLen);

    clearGroup(body.arrows);
    function add(start, direction, length, color, thickness) {
      if (!(length > 0.04)) return null;
      const vec = direction.clone().normalize().multiplyScalar(length);
      const arrow = makeFatArrow(THREE, start, vec, color, thickness);
      if (!arrow) return null;
      body.arrows.add(arrow);
      return start.clone().add(vec);
    }
    // A few centimetres toward the camera keeps the tail on the centre of the
    // face. A larger offset is what used to detach the arrow when the view turned.
    const cam = new THREE.Vector3();
    view.camera.getWorldPosition(cam);
    const towardCam = cam.sub(center);
    if (towardCam.lengthSq() < 1e-8) towardCam.set(0, 0, 1);
    towardCam.normalize().multiplyScalar(0.06);
    const weightOrigin = center.clone().add(towardCam);
    const weightTip = add(weightOrigin, down, shownWeight, 0xf5c15a, 0.042);
    const normalTip = add(top, normal, normalLen, 0x3ee0c8, 0.034);
    const frictionTip = add(center, upSlope, frictionLen, 0xff7a45, 0.032);
    const parallelTip = add(center, downSlope, parallelLen, 0xe7eef6, 0.032);
    const right = new THREE.Vector3().crossVectors(down, towardCam.clone().normalize());
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
    right.normalize();
    const weightLabelAt = weightTip
      ? weightTip.clone().add(right.clone().multiplyScalar(0.16)).add(down.clone().multiplyScalar(-0.12))
      : null;
    // Keep mg sin θ beside its own head, on the side away from the weight shaft,
    // so the name does not sit on the block or on W.
    let parallelLabelAt = parallelTip;
    if (parallelTip && weightTip) {
      const side = new THREE.Vector3(-downSlope.y, downSlope.x, 0).normalize();
      if (side.dot(weightTip.clone().sub(parallelTip)) > 0) side.negate();
      parallelLabelAt = parallelTip.clone().add(side.multiplyScalar(0.22));
    }
    let frictionLabelAt = frictionTip;
    if (frictionTip && weightTip) {
      const side = new THREE.Vector3(-upSlope.y, upSlope.x, 0).normalize();
      if (side.dot(weightTip.clone().sub(frictionTip)) > 0) side.negate();
      frictionLabelAt = frictionTip.clone().add(side.multiplyScalar(0.14));
    }
    view.labelReserves = [];
    const sizeNow = size;
    function seg(a, b) {
      if (!a || !b) return null;
      const pa = view.project(a.x, a.y, a.z, sizeNow.w, sizeNow.h);
      const pb = view.project(b.x, b.y, b.z, sizeNow.w, sizeNow.h);
      if (!pa.ok || !pb.ok) return null;
      return { x1: pa.x, y1: pa.y, x2: pb.x, y2: pb.y };
    }
    view.labelSegments = [
      seg(weightOrigin, weightTip),
      seg(top, normalTip),
      seg(center, frictionTip),
      seg(center, parallelTip),
    ].filter(Boolean);
    const labels = [
      weightLabelAt && { text: `W  ${SimKit.num(data.weight, 2)} N`, at: weightLabelAt, color: "#f5c15a", prefer: "side" },
      normalTip && { text: `N  ${SimKit.num(data.normal, 2)} N`, at: normalTip, color: "#3ee0c8", prefer: "side" },
      frictionLabelAt && { text: `f  ${SimKit.num(data.friction, 2)} N`, at: frictionLabelAt, color: "#ff7a45", prefer: "side" },
      parallelLabelAt && { text: `mg sin θ  ${SimKit.num(data.parallel, 2)} N`, at: parallelLabelAt, color: "#e7eef6", prefer: "side" },
    ].filter((item) => item && item.at);
    view.render();
    return labels.map((item) => ({
      text: item.text,
      color: item.color,
      x: item.at.x,
      y: item.at.y,
      z: item.at.z,
      prefer: item.prefer || "",
    }));
  }

  function massBox(THREE, color) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.22, 0.28),
      standardMaterial(THREE, color, { roughness: 0.35 }),
    );
    mesh.add(new THREE.LineSegments(
      new THREE.EdgesGeometry(mesh.geometry),
      new THREE.LineBasicMaterial({ color: 0xe7eef6 }),
    ));
    return mesh;
  }

  function ensureSeesaw(view) {
    if (view._see) return view._see;
    const THREE = view.THREE;
    const pivot = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.07, 0.28),
      standardMaterial(THREE, 0x31485f),
    );
    const cog = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 20, 16),
      standardMaterial(THREE, 0xf5c15a, { roughness: 0.3 }),
    );
    const left = massBox(THREE, 0x3ee0c8);
    const right = massBox(THREE, 0xff7a45);
    pivot.add(beam, cog, left, right);
    const stand = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.34, 4),
      standardMaterial(THREE, 0x93a4b8, { roughness: 0.4 }),
    );
    stand.position.y = -0.17;
    view.world.add(stand, pivot);
    const topple = new THREE.Group();
    const tiltRig = new THREE.Group();
    const ground = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.07, 1.15),
      standardMaterial(THREE, 0x1b2836),
    );
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 0.72),
      standardMaterial(THREE, 0xe4eef8, { roughness: 0.42, metalness: 0, emissive: 0x6d8eab, emissiveIntensity: 0.42 }),
    );
    block.add(new THREE.LineSegments(
      new THREE.EdgesGeometry(block.geometry),
      new THREE.LineBasicMaterial({ color: 0xf5c15a }),
    ));
    const cog2 = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 16, 12),
      standardMaterial(THREE, 0xf5c15a, { roughness: 0.3 }),
    );
    cog2.position.z = 0.38;
    block.add(cog2);
    tiltRig.add(ground, block);
    topple.add(tiltRig);
    topple.visible = false;
    view.world.add(topple);
    const arrows = new THREE.Group();
    view.scene.add(arrows);
    view._see = { pivot, beam, cog, left, right, stand, topple, tiltRig, ground, block, arrows };
    return view._see;
  }

  function syncSeesaw(view, data) {
    const see = ensureSeesaw(view);
    const THREE = view.THREE;
    clearGroup(see.arrows);
    const labels = [];
    const beamMode = data.mode !== "topple";
    see.pivot.visible = beamMode;
    see.stand.visible = beamMode;
    see.topple.visible = !beamMode;
    if (beamMode) {
      const span = 2.35;
      const scale = span / data.L;
      see.beam.scale.x = (data.L * scale) / 2.4;
      see.beam.position.set((data.L / 2 - data.p) * scale, 0, 0);
      see.cog.position.set((data.L / 2 - data.p) * scale, 0.12, 0);
      see.left.position.set((data.x1 - data.p) * scale, -0.26, 0);
      see.right.position.set((data.x2 - data.p) * scale, -0.26, 0);
      see.pivot.rotation.z = -data.theta;
      see.pivot.updateMatrixWorld(true);
      const scaleF = 0.9 / Math.max(data.W1, data.W2, data.Wb, 1);
      function drop(object, magnitude, color, z, text) {
        const from = object.getWorldPosition(new THREE.Vector3());
        from.z += z;
        const vec = new THREE.Vector3(0, -Math.max(0.35, magnitude * scaleF), 0);
        const arrow = makeArrow(THREE, from, vec, color);
        if (!arrow) return;
        see.arrows.add(arrow);
        const tip = from.clone().add(vec);
        labels.push({ text, color: `#${color.toString(16).padStart(6, "0")}`, x: tip.x, y: tip.y, z: tip.z });
      }
      drop(see.left, data.W1, 0x3ee0c8, 0.22, `left  ${SimKit.num(data.W1, 0)} N`);
      drop(see.right, data.W2, 0xff7a45, 0.22, `right  ${SimKit.num(data.W2, 0)} N`);
      drop(see.cog, data.Wb, 0xf5c15a, 0.38, `beam  ${SimKit.num(data.Wb, 0)} N`);
    } else {
      const width = 0.7 + data.width * 0.35;
      const height = 0.55 + data.height * 0.4;
      see.block.scale.set(width, height, 0.85);
      see.tiltRig.rotation.z = -data.tilt;
      see.block.rotation.z = data.toppling ? -0.42 : 0;
      see.block.position.set(data.toppling ? 0.12 : 0, 0.035 + height / 2, 0);
      see.block.updateMatrixWorld(true);
      const cog = see.block.localToWorld(new THREE.Vector3(0, 0, 0));
      const geometry = new THREE.BufferGeometry().setFromPoints([
        cog.clone(),
        new THREE.Vector3(cog.x, cog.y - 1.6, cog.z),
      ]);
      const material = new THREE.LineDashedMaterial({
        color: data.toppling ? 0xff7a45 : 0xf5c15a,
        dashSize: 0.08,
        gapSize: 0.05,
      });
      const line = new THREE.Line(geometry, material);
      line.computeLineDistances();
      see.arrows.add(line);
      labels.push({
        text: data.toppling ? "weight outside the base" : "weight inside the base",
        color: data.toppling ? "#ff7a45" : "#f5c15a",
        x: cog.x,
        y: cog.y - 0.85,
        z: cog.z,
      });
    }
    view.render();
    return labels;
  }

  function ensureFluids(view) {
    if (view._fluid) return view._fluid;
    const THREE = view.THREE;
    const tank = new THREE.Group();
    const shell = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.55, 1.95, 1.15)),
      new THREE.LineBasicMaterial({ color: 0x93a4b8 }),
    );
    shell.position.y = 0.98;
    const liquid = new THREE.Mesh(
      new THREE.BoxGeometry(1.46, 1, 1.05),
      standardMaterial(THREE, 0x17657c, { transparent: true, opacity: 0.45, depthWrite: false, roughness: 0.18 }),
    );
    const cube = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.42, 0.42),
      standardMaterial(THREE, 0xf5c15a, { roughness: 0.34 }),
    );
    cube.add(new THREE.LineSegments(
      new THREE.EdgesGeometry(cube.geometry),
      new THREE.LineBasicMaterial({ color: 0xe7eef6 }),
    ));
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 28, 18),
      standardMaterial(THREE, 0xe7eef6, { roughness: 0.22, metalness: 0.25 }),
    );
    const markMat = new THREE.MeshBasicMaterial({ color: 0xf5c15a });
    const upper = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.012, 0.02), markMat);
    const lower = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.012, 0.02), markMat);
    upper.visible = false;
    lower.visible = false;
    const ghost = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.42, 0.42),
      standardMaterial(THREE, 0x3ee0c8, { transparent: true, opacity: 0.42, roughness: 0.12, depthWrite: false }),
    );
    ghost.add(new THREE.LineSegments(
      new THREE.EdgesGeometry(ghost.geometry),
      new THREE.LineBasicMaterial({ color: 0x9ff3e6 }),
    ));
    ghost.visible = false;
    ghost.renderOrder = 2;
    tank.add(shell, liquid, cube, sphere, upper, lower, ghost);
    view.world.add(tank);
    const arrows = new THREE.Group();
    view.scene.add(arrows);
    view._fluid = { liquid, cube, sphere, upper, lower, ghost, arrows };
    return view._fluid;
  }

  function syncFluids(view, data) {
    const fluid = ensureFluids(view);
    const THREE = view.THREE;
    clearGroup(fluid.arrows);
    const surface = data.surface;
    fluid.liquid.scale.y = Math.max(0.08, surface);
    fluid.liquid.position.y = surface / 2;
    fluid.cube.visible = data.shape === "cube";
    fluid.sphere.visible = data.shape === "sphere";
    const object = data.shape === "sphere" ? fluid.sphere : fluid.cube;
    let bodyR = 0.28;
    let side = 0.42;
    if (data.shape === "sphere") {
      bodyR = 0.16 + Math.min(0.18, (data.radius || 0.001) * 90);
      fluid.sphere.scale.setScalar(bodyR / 0.11);
      fluid.sphere.position.set(0, data.centerY, 0);
    } else {
      side = 0.34 + Math.min(0.28, data.side || 0.2);
      bodyR = side / 2;
      fluid.cube.scale.setScalar(side / 0.42);
      fluid.cube.position.set(0, data.centerY, 0);
    }
    fluid.upper.visible = !!data.marks;
    fluid.lower.visible = !!data.marks;
    if (data.marks) {
      fluid.upper.position.y = data.marks[0];
      fluid.lower.position.y = data.marks[1];
    }
    const showDisplaced = !!data.showDisplaced && data.shape === "cube";
    fluid.ghost.visible = showDisplaced;
    if (showDisplaced) {
      const draft = Math.max(0, Math.min(1, data.displacedDraft || 0));
      const gh = Math.max(0.06, (side || 0.4) * Math.max(draft, 0.08));
      const gw = Math.min(0.26, (side || 0.4) * 0.42);
      fluid.ghost.scale.set(gw / 0.42, gh / 0.42, gw / 0.42);
      fluid.ghost.position.set(-0.58, data.surface - gh / 2, 0.08);
    }
    view.world.updateMatrixWorld(true);
    const size = view.layout();
    const from = object.getWorldPosition(new THREE.Vector3());
    const peak = Math.max(data.weight, data.upthrust, data.drag, 1e-12);
    const labels = [];
    // A few centimetres toward the camera keeps the tail on the near face.
    // The old tail sat a full body-radius in front and off to the left, so the
    // weight hung beside the object instead of starting on it.
    const camPos = new THREE.Vector3();
    view.camera.getWorldPosition(camPos);
    const towardCam = camPos.sub(from);
    towardCam.y *= 0.2;
    if (towardCam.lengthSq() < 1e-8) towardCam.set(0, 0, 1);
    towardCam.normalize();
    const faceNudge = towardCam.clone().multiplyScalar(0.035);
    const lateral = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), towardCam);
    if (lateral.lengthSq() < 1e-6) lateral.set(1, 0, 0);
    lateral.normalize();
    const sideStep = Math.min(0.06, bodyR * 0.2);
    const planned = [];
    function plan(direction, magnitude, color, side, name) {
      if (!(magnitude > 0)) return;
      const dir = direction.clone().normalize();
      const share = Math.sqrt(Math.min(1, magnitude / peak));
      // Tail sits in the body, near the centre, so the shaft is on the object
      // even when the tip has to stop at the frame. A tail at the outer face
      // left only a head once the cube reached the floor.
      // Each force keeps its own length, so a long weight cannot shrink the
      // upthrust to a stub. The largest force is still the longest arrow.
      const bury = bodyR * 0.16;
      const start = from.clone()
        .add(dir.clone().multiplyScalar(bury))
        .add(faceNudge)
        .add(lateral.clone().multiplyScalar(side * sideStep));
      planned.push({
        dir,
        magnitude,
        color,
        name,
        start,
        want: (bodyR - bury) + 0.36 + 0.58 * share,
      });
    }
    plan(new THREE.Vector3(0, -1, 0), data.weight, 0xf5c15a, 0, "W");
    plan(new THREE.Vector3(0, 1, 0), data.upthrust, 0x3ee0c8, data.drag > 0 ? -1 : 0, "U");
    if (data.drag > 0) {
      const rising = data.velocityY >= 0;
      const dragDir = rising ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(0, 1, 0);
      plan(dragDir, data.drag, 0xff7a45, 1, "drag");
    }
    // Same rectangle the displaced-water panel occupies on the overlay.
    const panel = (data.shape === "cube" && data.displacedLitres != null)
      ? { x: size.w - 236, y: 28, w: 226, h: 124 }
      : null;
    function screenOf(point) {
      return view.project(point.x, point.y, point.z, size.w, size.h);
    }
    function inPanel(x, y) {
      if (!panel) return false;
      return x >= panel.x - 8 && x <= panel.x + panel.w + 8
        && y >= panel.y - 8 && y <= panel.y + panel.h + 8;
    }
    function tipClear(point) {
      const s = screenOf(point);
      if (!s.ok) return false;
      // Inset leaves the head, and a label beside it, inside the canvas.
      if (s.x < 46 || s.x > size.w - 46 || s.y < 52 || s.y > size.h - 40) return false;
      return !inPanel(s.x, s.y);
    }
    function shaftClear(start, tip) {
      const a = screenOf(start);
      const b = screenOf(tip);
      if (!a.ok || !b.ok) return false;
      if (!panel) return true;
      for (let i = 0; i <= 16; i += 1) {
        const t = i / 16;
        if (inPanel(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
      }
      return true;
    }
    function lengthFits(item, len) {
      const tip = item.start.clone().add(item.dir.clone().multiplyScalar(len));
      return tipClear(tip) && shaftClear(item.start, tip);
    }
    function fitOne(item) {
      const cap = item.want;
      let best = 0;
      for (let len = 0.24; len <= cap + 1e-6; len += 0.04) {
        if (!lengthFits(item, len)) break;
        best = len;
      }
      if (!(best > 0)) return 0.24;
      let lo = best;
      let hi = Math.min(cap, best + 0.04);
      for (let i = 0; i < 8; i += 1) {
        const mid = (lo + hi) / 2;
        if (lengthFits(item, mid)) lo = mid;
        else hi = mid;
      }
      return lo;
    }
    const shafts = [];
    for (const item of planned) {
      const len = fitOne(item);
      const vec = item.dir.clone().multiplyScalar(len);
      // Fat arrow: the tip is the end of the vector. ArrowHelper's cone
      // continues past that point, which is what ran off the top edge.
      // Depth is ignored so the liquid cannot hide the shaft.
      const arrow = makeFatArrow(THREE, item.start, vec, item.color, item.name === "W" ? 0.034 : 0.03);
      if (!arrow) continue;
      fluid.arrows.add(arrow);
      const tip = item.start.clone().add(vec);
      shafts.push({ name: item.name, start: item.start.clone(), tip });
      const headLen = Math.min(0.22, Math.max(0.14, len * 0.2));
      const labelAt = item.start.clone().add(item.dir.clone().multiplyScalar(Math.max(0.16, len - headLen * 0.45)));
      labels.push({
        text: `${item.name}  ${SimKit.forceText(item.magnitude)}`,
        color: `#${item.color.toString(16).padStart(6, "0")}`,
        x: labelAt.x,
        y: labelAt.y,
        z: labelAt.z,
        prefer: "side",
      });
    }
    view.labelSegments = shafts.map((seg) => {
      const a = view.project(seg.start.x, seg.start.y, seg.start.z, size.w, size.h);
      const b = view.project(seg.tip.x, seg.tip.y, seg.tip.z, size.w, size.h);
      if (!a.ok || !b.ok) return null;
      return { x1: a.x, y1: a.y, x2: b.x, y2: b.y, name: seg.name };
    }).filter(Boolean);
    if (data.marks) {
      const screenShafts = [];
      for (const seg of shafts) {
        const a = view.project(seg.start.x, seg.start.y, seg.start.z, size.w, size.h);
        const b = view.project(seg.tip.x, seg.tip.y, seg.tip.z, size.w, size.h);
        if (a.ok && b.ok) screenShafts.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, name: seg.name });
      }
      view.labelSegments = screenShafts;
      function distToShafts(px, py) {
        let best = Infinity;
        for (const seg of screenShafts) {
          const abx = seg.x2 - seg.x1;
          const aby = seg.y2 - seg.y1;
          const ab2 = abx * abx + aby * aby || 1;
          let t = ((px - seg.x1) * abx + (py - seg.y1) * aby) / ab2;
          t = Math.max(0, Math.min(1, t));
          best = Math.min(best, Math.hypot(px - (seg.x1 + abx * t), py - (seg.y1 + aby * t)));
        }
        return best;
      }
      function markAnchor(markY) {
        const ends = [
          new THREE.Vector3(-0.84, markY, 0.04),
          new THREE.Vector3(0.84, markY, 0.04),
          new THREE.Vector3(-0.84, markY, -0.2),
          new THREE.Vector3(0.84, markY, -0.2),
        ];
        let chosen = ends[1];
        let bestScore = -Infinity;
        for (const end of ends) {
          const screen = view.project(end.x, end.y, end.z, size.w, size.h);
          if (!screen.ok) continue;
          const edge = Math.min(screen.x, screen.y, size.w - screen.x, size.h - screen.y);
          const clearance = distToShafts(screen.x, screen.y);
          const score = clearance + Math.min(edge, 80) * 0.35;
          if (score > bestScore) {
            bestScore = score;
            chosen = end;
          }
        }
        return chosen;
      }
      for (const [text, markY] of [["upper mark", data.marks[0]], ["lower mark", data.marks[1]]]) {
        const anchor = markAnchor(markY);
        labels.push({ text, color: "#f5c15a", x: anchor.x, y: anchor.y, z: anchor.z, prefer: "side" });
      }
    }
    if (data.shape === "sphere") {
      labels.push({
        text: `v  ${SimKit.num(Math.abs(data.velocityY || 0), 3)} m s⁻¹`,
        color: "#e7eef6",
        x: from.x - 0.42,
        y: from.y,
        z: from.z,
      });
    }
    if (showDisplaced && fluid.ghost.visible) {
      labels.push({
        text: `displaced  ${SimKit.num(data.displacedLitres || 0, 2)} L`,
        color: "#3ee0c8",
        x: fluid.ghost.position.x,
        y: data.surface + 0.12,
        z: fluid.ghost.position.z,
      });
    }
    view.render();
    return labels;
  }

  return { ok, attach, syncVectors, syncBody, syncSeesaw, syncFluids, placeLabels };
})();
window.Sim3D = Sim3D;
