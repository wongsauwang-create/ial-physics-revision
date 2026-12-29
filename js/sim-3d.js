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
    const radius = opt.radius || 5;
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

    function render() {
      const rect = ui.canvas3.getBoundingClientRect();
      const w = Math.max(300, rect.width || 640);
      const h = Math.max(260, rect.height || 420);
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      place();
      renderer.render(scene, camera);
    }

    function project(x, y, z) {
      const projected = new THREE.Vector3(x, y, z).project(camera);
      const rect = ui.canvas3.getBoundingClientRect();
      return {
        x: (projected.x * 0.5 + 0.5) * rect.width,
        y: (-projected.y * 0.5 + 0.5) * rect.height,
        ok: projected.z < 1,
      };
    }

    ui.onDestroy(() => {
      renderer.dispose();
      disposeNode(scene);
    });

    place();
    return { THREE, scene, camera, world, dyn, render, project };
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
      addAxes(view, 1.75);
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
      new THREE.BoxGeometry(3.3, 0.08, 1.2),
      standardMaterial(THREE, 0x1b2836),
    );
    ramp.position.y = -0.04;
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.4, 0.5),
      standardMaterial(THREE, 0x243246, { roughness: 0.38 }),
    );
    block.add(new THREE.LineSegments(
      new THREE.EdgesGeometry(block.geometry),
      new THREE.LineBasicMaterial({ color: 0x3ee0c8 }),
    ));
    block.position.set(-0.2, 0.2, 0);
    rig.add(ramp, block);
    view.world.add(rig);
    const arrows = new THREE.Group();
    view.scene.add(arrows);
    view._body = { rig, block, arrows };
    return view._body;
  }

  function syncBody(view, data) {
    const body = ensureBody(view);
    const THREE = view.THREE;
    body.rig.rotation.z = data.theta;
    body.rig.updateMatrixWorld(true);
    clearGroup(body.arrows);
    const origin = body.block.localToWorld(new THREE.Vector3(0, 0.28, 0));
    const scale = 1.25 / Math.max(data.weight, 0.2);
    const down = new THREE.Vector3(-Math.cos(data.theta), -Math.sin(data.theta), 0);
    const up = down.clone().multiplyScalar(-1);
    const normal = new THREE.Vector3(-Math.sin(data.theta), Math.cos(data.theta), 0);
    function add(direction, magnitude, color, zOffset) {
      if (magnitude < 0.04) return null;
      const start = origin.clone();
      start.z += zOffset;
      const vec = direction.clone().normalize().multiplyScalar(magnitude * scale);
      const arrow = makeArrow(THREE, start, vec, color);
      if (!arrow) return null;
      body.arrows.add(arrow);
      return start.add(vec);
    }
    const labels = [
      { text: "W", at: add(new THREE.Vector3(0, -1, 0), data.weight, 0xf5c15a, 0.16), color: "#f5c15a" },
      { text: "N", at: add(normal, data.normal, 0x3ee0c8, 0), color: "#3ee0c8" },
      { text: "f", at: add(up, data.friction, 0xff7a45, -0.16), color: "#ff7a45" },
      { text: "mg sin θ", at: add(down, data.parallel, 0xe7eef6, 0.32), color: "#e7eef6" },
    ].filter((item) => item.at);
    view.render();
    return labels.map((item) => ({
      text: item.text,
      color: item.color,
      x: item.at.x,
      y: item.at.y,
      z: item.at.z,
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
      standardMaterial(THREE, 0x243246),
    );
    block.add(new THREE.LineSegments(
      new THREE.EdgesGeometry(block.geometry),
      new THREE.LineBasicMaterial({ color: 0x3ee0c8 }),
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
      function drop(object, magnitude, color, z) {
        const from = object.getWorldPosition(new THREE.Vector3());
        from.z += z;
        const arrow = makeArrow(THREE, from, new THREE.Vector3(0, -magnitude * scaleF, 0), color);
        if (arrow) see.arrows.add(arrow);
      }
      drop(see.left, data.W1, 0x3ee0c8, 0.2);
      drop(see.right, data.W2, 0xff7a45, 0.2);
      drop(see.cog, data.Wb, 0xf5c15a, 0.34);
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
    }
    view.render();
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
    tank.add(shell, liquid, cube, sphere, upper, lower);
    view.world.add(tank);
    const arrows = new THREE.Group();
    view.scene.add(arrows);
    view._fluid = { liquid, cube, sphere, upper, lower, arrows };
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
    if (data.shape === "sphere") {
      const radius = 0.08 + data.radius * 18;
      fluid.sphere.scale.setScalar(radius / 0.11);
      fluid.sphere.position.set(0, data.centerY, 0);
    } else {
      const side = 0.34 + Math.min(0.28, data.side);
      fluid.cube.scale.setScalar(side / 0.42);
      fluid.cube.position.set(0, data.centerY, 0);
    }
    fluid.upper.visible = !!data.marks;
    fluid.lower.visible = !!data.marks;
    if (data.marks) {
      fluid.upper.position.y = data.marks[0];
      fluid.lower.position.y = data.marks[1];
    }
    view.world.updateMatrixWorld(true);
    const from = object.getWorldPosition(new THREE.Vector3());
    const peak = Math.max(data.weight, data.upthrust, data.drag, 1e-9);
    const scale = 0.9 / peak;
    function add(direction, magnitude, color) {
      if (magnitude < 0.02) return;
      const arrow = makeArrow(THREE, from.clone(), direction.clone().multiplyScalar(magnitude * scale), color);
      if (arrow) fluid.arrows.add(arrow);
    }
    add(new THREE.Vector3(0, -1, 0), data.weight, 0xf5c15a);
    add(new THREE.Vector3(0, 1, 0), data.upthrust, 0x3ee0c8);
    if (data.drag > 0.02) {
      const dragDir = data.velocityY >= 0 ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(0, 1, 0);
      add(dragDir, data.drag, 0xff7a45);
    }
    view.render();
  }

  return { ok, attach, syncVectors, syncBody, syncSeesaw, syncFluids };
})();
window.Sim3D = Sim3D;
