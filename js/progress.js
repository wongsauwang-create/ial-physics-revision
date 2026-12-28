const Progress = (() => {
  const KEY = "ial-physics-revision-progress";

  function empty() {
    return { studied: {}, simple: {} };
  }

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "");
      return {
        studied: raw.studied && typeof raw.studied === "object" ? raw.studied : {},
        simple: raw.simple && typeof raw.simple === "object" ? raw.simple : {},
      };
    } catch {
      return empty();
    }
  }

  let state = load();

  function save() {
    localStorage.setItem(KEY, JSON.stringify(state));
  }

  return {
    isStudied(id) {
      return Boolean(state.studied[id]);
    },
    isSimple(id) {
      return Boolean(state.simple[id]);
    },
    toggleStudied(id) {
      if (state.studied[id]) delete state.studied[id];
      else state.studied[id] = true;
      save();
      return Boolean(state.studied[id]);
    },
    setSimple(id, on) {
      if (on) state.simple[id] = true;
      else delete state.simple[id];
      save();
    },
    fraction(ids) {
      if (!ids.length) return 0;
      let n = 0;
      for (const id of ids) if (state.studied[id]) n += 1;
      return n / ids.length;
    },
    count(ids) {
      let n = 0;
      for (const id of ids) if (state.studied[id]) n += 1;
      return n;
    },
  };
})();
