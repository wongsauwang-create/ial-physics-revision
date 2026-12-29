/* Mounts one simulation for the topic that is open. */
const Sims = {
  mount(host, kind, topicId) {
    const scenes = {
      suvat: SimScenes.suvat,
      graphs: SimScenes.graphs,
      vectors: SimScenes.vectors,
      body: SimScenes.body,
      newton: SimScenes.newton,
      freefall: SimScenes.freefall,
      pair: SimScenes.pair,
      carts: SimScenes.carts,
      seesaw: SimScenes.seesaw,
      energy: SimScenes.energy,
      power: SimScenes.power,
      fluids: SimScenes.fluids,
      hooke: SimScenes.hooke,
      wire: SimScenes.wire,
    };
    const scene = scenes[kind] || scenes.hooke;
    if (!scene) {
      host.textContent = "This simulation is not available yet.";
      return { destroy() {} };
    }
    return scene(host, topicId || "");
  },
};
