const Diagrams = (() => {
  function mount(kind) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 320 220");
    svg.setAttribute("class", "diagram");
    svg.setAttribute("role", "img");
    const scenes = {
      hooke: hooke,
      suvat: suvat,
      graphs: graphs,
      vectors: vectors,
      body: body,
      newton: newton,
      freefall: freefall,
      pair: pair,
      carts: carts,
      seesaw: seesaw,
      energy: energy,
      power: power,
      fluids: fluids,
      wire: wire,
    };
    const holder = document.createElement("div");
    holder.innerHTML = `<svg viewBox="0 0 320 220" class="diagram" role="img">${(scenes[kind] || scenes.hooke)()}</svg>`;
    const drawn = holder.querySelector("svg");
    if (drawn) drawn.setAttribute("aria-label", kind || "diagram");
    return drawn || holder;
  }

function hooke() {
  return `<line x1="40" y1="28" x2="150" y2="28" stroke="#8ea3b8" stroke-width="6"/>
    <path d="M96 28 L96 48 L80 62 L112 76 L80 90 L112 104 L96 124" fill="none" stroke="#3ee0c8" stroke-width="2"/>
    <line x1="70" y1="104" x2="122" y2="104" stroke="#93a4b8" stroke-dasharray="3 3"/>
    <rect x="74" y="124" width="44" height="26" rx="4" fill="#243246" stroke="#f5c15a"/>
    <line x1="140" y1="104" x2="140" y2="124" stroke="#e7eef6"/>
    <text x="148" y="118" fill="#e7eef6" font-size="14">x</text>
    <text x="40" y="180" fill="#93a4b8" font-size="13">x is only the extra length</text>
    <text x="40" y="200" fill="#93a4b8" font-size="13">F = kx on the straight line</text>`;
}

function suvat() {
  return `<line x1="36" y1="150" x2="280" y2="150" stroke="#8ea3b8"/>
    <rect x="70" y="124" width="36" height="26" rx="4" fill="#243246" stroke="#3ee0c8"/>
    <path d="M120 137 L168 137" stroke="#ff7a45" stroke-width="2"/>
    <path d="M160 131 L172 137 L160 143" fill="#ff7a45"/>
    <text x="176" y="132" fill="#ff7a45" font-size="14">a</text>
    <text x="70" y="184" fill="#93a4b8" font-size="13">u at the start, v at the end</text>
    <text x="70" y="204" fill="#93a4b8" font-size="13">s is the distance travelled</text>`;
}

function graphs() {
  return `<line x1="50" y1="30" x2="50" y2="170" stroke="#93a4b8"/>
    <line x1="50" y1="170" x2="280" y2="170" stroke="#93a4b8"/>
    <path d="M50 150 L120 70 L210 70" fill="none" stroke="#3ee0c8" stroke-width="2"/>
    <path d="M50 170 L120 70 L120 170 Z" fill="rgba(245,193,90,0.25)"/>
    <text x="230" y="186" fill="#93a4b8" font-size="13">t</text>
    <text x="24" y="46" fill="#93a4b8" font-size="13">v</text>
    <text x="130" y="40" fill="#f5c15a" font-size="13">area = s</text>`;
}

function vectors() {
  return `<line x1="70" y1="160" x2="210" y2="70" stroke="#3ee0c8" stroke-width="2"/>
    <path d="M198 78 L214 66 L202 92" fill="#3ee0c8"/>
    <line x1="70" y1="160" x2="210" y2="160" stroke="#ff7a45" stroke-width="2"/>
    <line x1="210" y1="160" x2="210" y2="70" stroke="#f5c15a" stroke-width="2" stroke-dasharray="4 3"/>
    <text x="120" y="180" fill="#ff7a45" font-size="14">adjacent</text>
    <text x="218" y="120" fill="#f5c15a" font-size="14">opposite</text>`;
}

function body() {
  return `<path d="M30 170 L250 120" stroke="#8ea3b8" stroke-width="3"/>
    <rect x="120" y="96" width="36" height="28" transform="rotate(-12 138 110)" fill="#243246" stroke="#3ee0c8"/>
    <line x1="138" y1="100" x2="138" y2="62" stroke="#f5c15a" stroke-width="2"/>
    <text x="146" y="70" fill="#f5c15a" font-size="14">N</text>
    <line x1="150" y1="120" x2="176" y2="150" stroke="#ff7a45" stroke-width="2"/>
    <text x="180" y="156" fill="#ff7a45" font-size="14">W</text>
    <text x="30" y="204" fill="#93a4b8" font-size="13">Draw forces on the object, nowhere else</text>`;
}

function newton() {
  return `<rect x="80" y="90" width="70" height="40" rx="6" fill="#243246" stroke="#3ee0c8"/>
    <text x="98" y="115" fill="#e7eef6" font-size="14">m</text>
    <path d="M160 110 L230 110" stroke="#ff7a45" stroke-width="3"/>
    <path d="M220 102 L236 110 L220 118" fill="#ff7a45"/>
    <text x="200" y="96" fill="#ff7a45" font-size="16">F</text>
    <text x="70" y="180" fill="#93a4b8" font-size="13">a = F / m when F is the resultant</text>`;
}

function freefall() {
  return `<line x1="70" y1="24" x2="70" y2="190" stroke="#8ea3b8"/>
    <circle cx="110" cy="48" r="10" fill="#f5c15a"/>
    <circle cx="110" cy="150" r="10" fill="none" stroke="#3ee0c8"/>
    <path d="M110 64 L110 130" stroke="#ff7a45" stroke-width="2"/>
    <text x="124" y="100" fill="#ff7a45" font-size="14">g</text>
    <text x="140" y="170" fill="#93a4b8" font-size="13">Release from rest. u = 0.</text>`;
}

function pair() {
  return `<circle cx="110" cy="110" r="22" fill="#243246" stroke="#3ee0c8"/>
    <circle cx="210" cy="110" r="22" fill="#243246" stroke="#f5c15a"/>
    <path d="M132 110 L168 110" stroke="#ff7a45" stroke-width="2"/>
    <path d="M188 110 L152 110" stroke="#3ee0c8" stroke-width="2"/>
    <text x="60" y="180" fill="#93a4b8" font-size="13">The pair is on two different objects</text>`;
}

function carts() {
  return `<line x1="30" y1="140" x2="290" y2="140" stroke="#8ea3b8"/>
    <rect x="60" y="108" width="48" height="32" fill="#243246" stroke="#3ee0c8"/>
    <rect x="150" y="108" width="48" height="32" fill="#243246" stroke="#f5c15a"/>
    <text x="70" y="180" fill="#93a4b8" font-size="13">p before = p after, if no outside force</text>`;
}

function seesaw() {
  return `<polygon points="160,120 150,140 170,140" fill="#8ea3b8"/>
    <line x1="50" y1="118" x2="270" y2="102" stroke="#3ee0c8" stroke-width="3"/>
    <rect x="70" y="96" width="22" height="16" fill="#f5c15a"/>
    <rect x="220" y="78" width="22" height="16" fill="#ff7a45"/>
    <text x="50" y="180" fill="#93a4b8" font-size="13">moment = force times perpendicular distance</text>`;
}

function energy() {
  return `<rect x="40" y="40" width="28" height="120" fill="none" stroke="#93a4b8"/>
    <rect x="44" y="40" width="20" height="70" fill="#f5c15a"/>
    <rect x="44" y="110" width="20" height="46" fill="#3ee0c8"/>
    <text x="80" y="80" fill="#f5c15a" font-size="14">GPE</text>
    <text x="80" y="140" fill="#3ee0c8" font-size="14">KE</text>
    <text x="40" y="196" fill="#93a4b8" font-size="13">One store falls as the other rises</text>`;
}

function power() {
  return `<rect x="120" y="70" width="36" height="28" fill="#243246" stroke="#f5c15a"/>
    <line x1="138" y1="70" x2="138" y2="30" stroke="#8ea3b8"/>
    <text x="160" y="90" fill="#e7eef6" font-size="14">load</text>
    <text x="40" y="160" fill="#93a4b8" font-size="13">P = E / t is the booklet line</text>
    <text x="40" y="182" fill="#93a4b8" font-size="13">P = Fv is derived from it</text>`;
}

function fluids() {
  return `<rect x="70" y="40" width="120" height="120" fill="rgba(62,224,200,0.12)" stroke="#3ee0c8"/>
    <rect x="100" y="88" width="50" height="36" fill="#243246" stroke="#f5c15a"/>
    <path d="M125 88 L125 60" stroke="#ff7a45" stroke-width="2"/>
    <text x="134" y="74" fill="#ff7a45" font-size="14">U</text>
    <text x="40" y="190" fill="#93a4b8" font-size="13">Upthrust equals the weight of fluid displaced</text>`;
}

function wire() {
  return `<line x1="40" y1="40" x2="40" y2="150" stroke="#8ea3b8" stroke-width="4"/>
    <line x1="40" y1="70" x2="40" y2="150" stroke="#3ee0c8" stroke-width="2"/>
    <rect x="24" y="150" width="32" height="18" fill="#243246" stroke="#f5c15a"/>
    <path d="M180 150 L220 150 L250 90 L280 40" fill="none" stroke="#3ee0c8" stroke-width="2"/>
    <text x="200" y="40" fill="#93a4b8" font-size="13">stress</text>
    <text x="250" y="180" fill="#93a4b8" font-size="13">strain</text>`;
}

  return { mount };
})();
