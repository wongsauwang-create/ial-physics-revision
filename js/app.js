const state = {
  tree: null,
  hookes: null,
  topics: new Map(),
  graphReady: false,
  graphStage: null,
  sim: null,
};

const view = () => document.getElementById("view");

async function boot() {
  if (location.protocol === "file:") {
    document.body.innerHTML = '<p class="boot-error">Open start.ps1 so the syllabus can load.</p>';
    return;
  }
  const tree = await fetch("data/tree.json").then((res) => res.json());
  state.tree = tree;
  for (const unit of tree.units) {
    for (const chapter of unit.chapters) {
      for (const topic of chapter.topics) {
        state.topics.set(topic.id, { ...topic, unit, chapter });
      }
    }
  }
  renderTree();
  document.getElementById("open-search").addEventListener("click", openSearch);
  document.getElementById("search").addEventListener("click", (event) => {
    if (event.target.id === "search") closeSearch();
  });
  document.getElementById("search-input").addEventListener("input", renderSearch);
  document.getElementById("search-list").addEventListener("click", (event) => {
    const button = event.target.closest("[data-open]");
    if (!button) return;
    closeSearch();
    openTopic(button.dataset.open);
  });
  document.getElementById("show-all").addEventListener("click", (event) => {
    event.preventDefault();
    openGraph();
  });
  document.getElementById("simple").addEventListener("click", () => {
    const topic = currentTopic();
    if (!topic) return;
    const on = !Progress.isSimple(topic.id);
    Progress.setSimple(topic.id, on);
    document.querySelector(".topic")?.classList.toggle("is-simple", on);
    paintSimpleButton(topic.id);
  });
  document.addEventListener("progress-changed", paintChrome);
  document.addEventListener("keydown", onKey);
  window.addEventListener("hashchange", () => {
    const hash = location.hash;
    if (hash && hash !== "#/" && !hash.startsWith("#/t/")) {
      history.replaceState(null, "", state.lastHash || "#/");
      return;
    }
    state.lastHash = hash || "#/";
    route();
  });
  window.addEventListener("resize", () => {
    if (!location.hash.startsWith("#/t/") && state.graphReady) Graph.resize();
  });
  route();
}

function renderTree() {
  const nav = document.getElementById("tree");
  nav.replaceChildren();
  for (const unit of state.tree.units) {
    const details = document.createElement("details");
    details.className = "unit";
    details.open = true;
    const summary = document.createElement("summary");
    const name = document.createElement("span");
    name.textContent = `Unit ${unit.code}  ${unit.name}`;
    const count = document.createElement("span");
    count.className = "tally";
    count.dataset.count = unit.id;
    summary.append(name, count);
    details.append(summary);
    for (const chapter of unit.chapters) {
      const block = document.createElement("details");
      block.className = "chapter";
      block.dataset.chapter = chapter.id;
      const chapterSummary = document.createElement("summary");
      const chapterName = document.createElement("span");
      chapterName.textContent = chapter.name;
      const chapterCount = document.createElement("span");
      chapterCount.className = "tally";
      chapterCount.dataset.count = chapter.id;
      chapterSummary.append(chapterName, chapterCount);
      block.append(chapterSummary);
      for (const topic of chapter.topics) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "topic-link";
        button.dataset.topic = topic.id;
        button.textContent = `${topic.id}  ${topic.name}`;
        button.addEventListener("click", () => openTopic(topic.id));
        block.append(button);
      }
      details.append(block);
    }
    nav.append(details);
  }
}

function openGraph() {
  if (location.hash.startsWith("#/t/")) {
    location.hash = "#/";
    return;
  }
  Graph.showAll();
  paintChrome();
}

function openTopic(id) {
  state.lastHash = `#/t/${id}`;
  location.hash = state.lastHash;
}

function currentTopic() {
  const hash = location.hash;
  if (!hash.startsWith("#/t/")) return null;
  return state.topics.get(decodeURIComponent(hash.slice(4))) || null;
}

function route() {
  const topic = currentTopic();
  if (topic) showTopic(topic);
  else showGraph();
  paintChrome();
}

function showGraph() {
  state.sim?.destroy();
  state.sim = null;
  document.getElementById("simple").hidden = true;
  if (!state.graphStage) {
    const stage = document.createElement("div");
    stage.className = "graph-stage";
    const host = document.createElement("div");
    host.className = "graph-host";
    const tools = document.createElement("div");
    tools.className = "graph-tools";
    tools.append(tool("Zoom in", () => Graph.zoomBy(1.2, window.innerWidth / 2, window.innerHeight / 2), "+"));
    tools.append(tool("Zoom out", () => Graph.zoomBy(1 / 1.2, window.innerWidth / 2, window.innerHeight / 2), "−"));
    tools.append(tool("Show the whole syllabus", () => Graph.showAll(), "All"));
    const hint = document.createElement("p");
    hint.className = "graph-hint";
    hint.textContent = "Drag to move. Scroll to zoom. Click a topic to open it.";
    stage.append(host, tools, hint);
    state.graphStage = stage;
    state.graphHost = host;
  }
  view().replaceChildren(state.graphStage);
  if (!state.graphReady) {
    Graph.mount(state.graphHost, state.tree, openTopic);
    state.graphReady = true;
    requestAnimationFrame(() => {
      if (state.graphStage.isConnected) Graph.resize();
    });
  } else if (state.graphStage.isConnected) {
    Graph.paint();
  }
}

function tool(label, action, text) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.setAttribute("aria-label", label);
  button.addEventListener("click", () => {
    action();
    paintChrome();
  });
  return button;
}

async function showTopic(topic) {
  state.sim?.destroy();
  state.sim = null;
  let content = null;
  if (topic.unit.code === "1") {
    try {
      const response = await fetch(`data/topics/${topic.id}.json`);
      if (response.ok) content = await response.json();
    } catch {
      content = null;
    }
  }
  if (location.hash !== `#/t/${topic.id}`) return;
  let article;
  try {
    article = TopicPage.render(topic, content);
  } catch (error) {
    article = document.createElement("p");
    article.textContent = `This topic could not be drawn. ${error && error.stack ? error.stack : error}`;
  }
  const scroller = document.createElement("div");
  scroller.className = "topic-scroll";
  scroller.append(article);
  view().replaceChildren(scroller);
  const simHost = document.getElementById("sim-host");
  if (simHost && content?.sim) state.sim = Sims.mount(simHost, content.sim, topic.id);
  const simple = document.getElementById("simple");
  simple.hidden = false;
  paintSimpleButton(topic.id);
  const link = document.querySelector(`[data-topic="${CSS.escape(topic.id)}"]`);
  document.querySelectorAll(".topic-link.is-open").forEach((el) => el.classList.remove("is-open"));
  if (link) {
    link.classList.add("is-open");
    link.closest(".chapter")?.setAttribute("open", "");
    link.closest(".unit")?.setAttribute("open", "");
    link.scrollIntoView({ block: "nearest" });
  }
}

function paintSimpleButton(id) {
  const button = document.getElementById("simple");
  const on = Progress.isSimple(id);
  button.textContent = on ? "Back to the exam version" : "Still don't understand?";
  button.classList.toggle("is-on", on);
  button.setAttribute("aria-pressed", on ? "true" : "false");
}

function paintChrome() {
  const topic = currentTopic();
  document.querySelectorAll("[data-topic]").forEach((el) => {
    el.classList.toggle("is-studied", Progress.isStudied(el.dataset.topic));
  });
  document.querySelectorAll("[data-count]").forEach((el) => {
    const ids = idsFor(el.dataset.count);
    el.textContent = `${Progress.count(ids)}/${ids.length}`;
  });
  const studied = Progress.count([...state.topics.keys()]);
  document.getElementById("studied-count").textContent = `${studied} / ${state.topics.size} studied`;
  const crumbs = document.getElementById("crumbs");
  crumbs.replaceChildren();
  crumb(crumbs, "Syllabus", openGraph);
  const showAll = document.getElementById("show-all");
  if (topic) {
    crumb(crumbs, `Unit ${topic.unit.code}`, openGraph);
    crumb(crumbs, topic.chapter.name, null);
    crumb(crumbs, topic.name, null);
    showAll.hidden = false;
    showAll.textContent = "Graph";
  } else {
    const focused = Graph.focusName();
    if (focused) crumb(crumbs, focused, null);
    showAll.hidden = !focused;
    showAll.textContent = "Whole syllabus";
  }
  if (!topic && state.graphReady && state.graphStage?.isConnected) Graph.paint();
}

function idsFor(id) {
  for (const unit of state.tree.units) {
    if (unit.id === id) return unit.chapters.flatMap((chapter) => chapter.topics.map((topic) => topic.id));
    for (const chapter of unit.chapters) {
      if (chapter.id === id) return chapter.topics.map((topic) => topic.id);
    }
  }
  return [];
}

function crumb(host, text, action) {
  if (host.childElementCount) {
    const sep = document.createElement("span");
    sep.className = "sep";
    sep.textContent = "/";
    host.append(sep);
  }
  if (!action) {
    const span = document.createElement("span");
    span.textContent = text;
    host.append(span);
    return;
  }
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = text;
  button.addEventListener("click", action);
  host.append(button);
}

function openSearch() {
  const layer = document.getElementById("search");
  layer.hidden = false;
  const input = document.getElementById("search-input");
  input.value = "";
  renderSearch();
  input.focus();
}

function closeSearch() {
  document.getElementById("search").hidden = true;
}

function renderSearch() {
  const query = document.getElementById("search-input").value.trim().toLowerCase();
  const list = document.getElementById("search-list");
  list.replaceChildren();
  if (!query) return;
  let shown = 0;
  for (const topic of state.topics.values()) {
    const hay = `${topic.id} ${topic.name} ${topic.chapter.name} ${topic.unit.name} ${topic.unit.paper}`.toLowerCase();
    if (!hay.includes(query)) continue;
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.open = topic.id;
    const name = document.createElement("strong");
    name.textContent = topic.name;
    const meta = document.createElement("span");
    meta.textContent = `${topic.id} · ${topic.unit.paper} · ${topic.chapter.name}`;
    button.append(name, meta);
    item.append(button);
    list.append(item);
    shown += 1;
    if (shown === 40) break;
  }
  if (!shown) {
    const item = document.createElement("li");
    item.className = "search-empty";
    item.textContent = "No topic with that name.";
    list.append(item);
  }
}

function onKey(event) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    if (document.getElementById("search").hidden) openSearch();
    else closeSearch();
    return;
  }
  if (event.key === "Escape") {
    if (!document.getElementById("search").hidden) {
      closeSearch();
      return;
    }
    if (location.hash.startsWith("#/t/")) location.hash = "#/";
    else Graph.showAll();
  }
}

boot();
