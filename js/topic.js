const TopicPage = {
  render(meta, content) {
    const article = document.createElement("article");
    article.className = "topic";
    article.dataset.topic = meta.id;
    if (Progress.isSimple(meta.id)) article.classList.add("is-simple");

    const head = document.createElement("header");
    head.className = "topic-head";
    const kicker = document.createElement("p");
    kicker.className = "kicker";
    kicker.textContent = `${meta.unit.paper} · Unit ${meta.unit.code} · ${meta.chapter.name}`;
    const title = document.createElement("h1");
    title.textContent = meta.name;
    const spec = document.createElement("p");
    spec.className = "spec";
    spec.textContent = `Specification ${meta.id}`;
    head.append(kicker, title, spec);

    const banner = document.createElement("p");
    banner.className = "simple-banner simple-copy";
    banner.textContent = "Told simply";

    const chips = document.createElement("nav");
    chips.className = "section-chips";
    chips.setAttribute("aria-label", "On this page");
    for (const item of [
      ["#summary", "Summary"],
      ["#visual", "Visual"],
      ["#formulas", "Formulas"],
      ["#mistakes", "Mistakes"],
      ["#practice", "Practice"],
    ]) {
      const link = document.createElement("a");
      link.href = item[0];
      link.textContent = item[1];
      chips.append(link);
    }

    const exam = content?.exam;
    const simple = content?.simple;

    article.append(
      head,
      banner,
      chips,
      section("summary", "1. Concise summary", paragraph(exam?.summary, "This note has not been written yet.", "exam-copy"), paragraph(simple?.summary, "The simple telling of this note has not been written yet.", "simple-copy")),
      visualSection(meta, exam, simple),
      formulaSection(exam, simple),
      exampleSection(exam, simple),
      practiceSection(content),
      finishBar(meta.id)
    );
    return article;
  },
};

function section(id, heading, ...nodes) {
  const el = document.createElement("section");
  el.id = id;
  const h2 = document.createElement("h2");
  h2.textContent = heading;
  el.append(h2, ...nodes);
  return el;
}

function paragraph(text, fallback, className) {
  const p = document.createElement("p");
  p.className = className;
  p.textContent = text || fallback;
  return p;
}

function visualSection(meta, exam, simple) {
  const el = document.createElement("section");
  el.id = "visual";
  const h2 = document.createElement("h2");
  h2.textContent = "2. Visual";
  el.append(h2);
  if (meta.id === "1.27") {
    const grid = document.createElement("div");
    grid.className = "visual-grid";
    const simCard = document.createElement("div");
    simCard.className = "visual-card";
    const simTitle = document.createElement("h3");
    simTitle.textContent = "Simulation";
    const host = document.createElement("div");
    host.id = "sim-host";
    simCard.append(simTitle, host);
    const diagramCard = document.createElement("div");
    diagramCard.className = "visual-card";
    const diagramTitle = document.createElement("h3");
    diagramTitle.textContent = "Diagram";
    diagramCard.append(diagramTitle, hookesDiagram());
    grid.append(simCard, diagramCard);
    el.append(grid);
  } else {
    const pending = document.createElement("p");
    pending.className = "pending";
    pending.textContent = "A simulation, a diagram, and a film will be added for this topic.";
    el.append(pending);
  }
  const examNote = document.createElement("p");
  examNote.className = "visual-note exam-copy";
  examNote.textContent = exam?.visualNote || "The visual for this topic has not been added yet.";
  const simpleNote = document.createElement("p");
  simpleNote.className = "visual-note simple-copy";
  simpleNote.textContent = simple?.visualNote || "The simple picture for this topic has not been added yet.";
  const film = document.createElement("p");
  film.className = "film-pending";
  film.textContent = "The classroom film will be added in the next pass.";
  el.append(examNote, simpleNote, film);
  return el;
}

function formulaSection(exam, simple) {
  const el = document.createElement("section");
  el.id = "formulas";
  const h2 = document.createElement("h2");
  h2.textContent = "3. Essential formulas and definitions";
  const examList = formulaList(exam?.formulas, "Formulas for this topic have not been added yet.");
  examList.classList.add("exam-copy");
  const simpleList = formulaList(simple?.formulas, "The simple formulas have not been added yet.");
  simpleList.classList.add("simple-copy");
  el.append(h2, examList, simpleList);
  return el;
}

function formulaList(items, empty) {
  if (!items?.length) {
    const p = document.createElement("p");
    p.className = "pending";
    p.textContent = empty;
    return p;
  }
  const list = document.createElement("ul");
  list.className = "formulas";
  for (const item of items) {
    const li = document.createElement("li");
    const kind = document.createElement("span");
    kind.className = "kind";
    kind.textContent = item.kind;
    const expr = document.createElement("span");
    expr.className = "expr";
    expr.textContent = item.expr;
    const note = document.createElement("span");
    note.className = "fnote";
    note.textContent = item.note;
    li.append(kind, expr, note);
    list.append(li);
  }
  return list;
}

function exampleSection(exam, simple) {
  const el = document.createElement("section");
  el.id = "mistakes";
  const h2 = document.createElement("h2");
  h2.textContent = "4. Common mistakes and 8 example questions";
  el.append(h2, exampleList(exam?.examples, "Example questions have not been written yet.", "exam-copy"), exampleList(simple?.examples, "The simple examples have not been written yet.", "simple-copy"));
  return el;
}

function exampleList(items, empty, className) {
  if (!items?.length) {
    const p = document.createElement("p");
    p.className = `pending ${className}`;
    p.textContent = empty;
    return p;
  }
  const list = document.createElement("ol");
  list.className = `examples ${className}`;
  items.forEach((item, index) => {
    const li = document.createElement("li");
    const wrong = document.createElement("p");
    wrong.className = "wrong";
    const wrongTag = document.createElement("span");
    wrongTag.textContent = `Example ${index + 1}, wrong.`;
    wrong.append(wrongTag, document.createTextNode(` ${item.wrong}`));
    const fix = document.createElement("p");
    fix.className = "fix";
    const fixTag = document.createElement("span");
    fixTag.textContent = "Fix.";
    fix.append(fixTag, document.createTextNode(` ${item.fix}`));
    li.append(wrong, fix);
    list.append(li);
  });
  return list;
}

function practiceSection(content) {
  const el = document.createElement("section");
  el.id = "practice";
  const h2 = document.createElement("h2");
  h2.textContent = "5. 8 practice questions";
  const intro = document.createElement("p");
  intro.className = "practice-intro";
  const questions = content?.practice?.length
    ? content.practice
    : [
        {
          marks: 0,
          stem: "Practice questions from the question bank will appear here.",
          answer: "Worked answers stay hidden until you open them. None are stored for this topic yet.",
          source: "Placeholder",
        },
      ];
  intro.textContent = content?.practice?.length
    ? "These are frame samples so the answer controls can be tried. Past-paper questions are not connected yet."
    : "The question bank is not connected yet. One hidden answer is here so the control can be tried.";
  const list = document.createElement("ol");
  list.className = "practice";
  questions.forEach((question, index) => {
    const li = document.createElement("li");
    li.className = "question";
    const meta = document.createElement("p");
    meta.className = "qmeta";
    const bits = [`Question ${index + 1}`];
    if (question.marks) bits.push(question.marks === 1 ? "1 mark" : `${question.marks} marks`);
    if (question.source) bits.push(question.source);
    meta.textContent = bits.join(" · ");
    const stem = document.createElement("p");
    stem.textContent = question.stem;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "reveal";
    button.textContent = "Show answer";
    button.setAttribute("aria-expanded", "false");
    const answer = document.createElement("p");
    answer.className = "answer";
    answer.hidden = true;
    answer.textContent = question.answer;
    button.addEventListener("click", () => {
      const open = answer.hidden;
      answer.hidden = !open;
      button.textContent = open ? "Hide answer" : "Show answer";
      button.setAttribute("aria-expanded", open ? "true" : "false");
      syncAllButton(list);
    });
    li.append(meta, stem, button, answer);
    list.append(li);
  });
  const all = document.createElement("button");
  all.type = "button";
  all.className = "reveal-all";
  all.textContent = "Show all answers";
  all.addEventListener("click", () => {
    const open = all.dataset.state !== "open";
    list.querySelectorAll(".question").forEach((item) => {
      const answer = item.querySelector(".answer");
      const button = item.querySelector(".reveal");
      answer.hidden = !open;
      button.textContent = open ? "Hide answer" : "Show answer";
      button.setAttribute("aria-expanded", open ? "true" : "false");
    });
    all.dataset.state = open ? "open" : "shut";
    all.textContent = open ? "Hide all answers" : "Show all answers";
  });
  el.append(h2, intro, list, all);
  return el;
}

function syncAllButton(list) {
  const all = list.parentElement.querySelector(".reveal-all");
  const answers = [...list.querySelectorAll(".answer")];
  const everyOpen = answers.every((answer) => !answer.hidden);
  all.dataset.state = everyOpen ? "open" : "shut";
  all.textContent = everyOpen ? "Hide all answers" : "Show all answers";
}

function finishBar(id) {
  const bar = document.createElement("div");
  bar.className = "finish-bar";
  const button = document.createElement("button");
  button.type = "button";
  button.id = "finish";
  button.className = "finish";
  const note = document.createElement("p");
  paintFinish(button, id);
  button.addEventListener("click", () => {
    Progress.toggleStudied(id);
    paintFinish(button, id);
    document.dispatchEvent(new CustomEvent("progress-changed"));
  });
  note.textContent = "Finishing lights this topic on the graph. Choose the button again to clear it.";
  bar.append(button, note);
  return bar;
}

function paintFinish(button, id) {
  const done = Progress.isStudied(id);
  button.textContent = done ? "Mark as not finished" : "I've finished this topic";
  button.classList.toggle("is-done", done);
}

function hookesDiagram() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 280 420");
  svg.setAttribute("class", "diagram");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", "A spring hung from a support, with the extension x and the load force F marked. A ghost line shows the unstretched end.");
  svg.innerHTML = `
    <rect x="36" y="28" width="150" height="8" fill="#8ea3b8"></rect>
    <g stroke="#8ea3b8" stroke-width="1">
      <line x1="48" y1="28" x2="40" y2="42"></line>
      <line x1="64" y1="28" x2="56" y2="42"></line>
      <line x1="80" y1="28" x2="72" y2="42"></line>
      <line x1="96" y1="28" x2="88" y2="42"></line>
    </g>
    <path d="M110 36 L110 70 L94 86 L126 102 L94 118 L126 134 L94 150 L126 166 L94 182 L126 198 L110 214 L110 236" fill="none" stroke="#3ee0c8" stroke-width="2.4"></path>
    <line x1="78" y1="214" x2="142" y2="214" stroke="rgba(231,238,246,0.45)" stroke-dasharray="4 4"></line>
    <rect x="78" y="236" width="64" height="40" rx="6" fill="#243246" stroke="#f5c15a" stroke-width="2"></rect>
    <text x="110" y="261" text-anchor="middle" fill="#e7eef6" font-size="14">load</text>
    <line x1="168" y1="250" x2="168" y2="292" stroke="#ff7a45" stroke-width="2"></line>
    <path d="M162 286 L168 298 L174 286" fill="#ff7a45"></path>
    <text x="180" y="280" fill="#ff7a45" font-size="16">F</text>
    <line x1="196" y1="214" x2="196" y2="236" stroke="#e7eef6" stroke-width="1.4"></line>
    <line x1="190" y1="214" x2="202" y2="214" stroke="#e7eef6"></line>
    <line x1="190" y1="236" x2="202" y2="236" stroke="#e7eef6"></line>
    <text x="208" y="230" fill="#e7eef6" font-size="16">x</text>
    <text x="24" y="214" fill="#93a4b8" font-size="12">natural end</text>
    <text x="24" y="330" fill="#93a4b8" font-size="13">k is a property of this spring</text>
    <text x="24" y="352" fill="#93a4b8" font-size="13">x is the extra length only</text>
  `;
  return svg;
}
