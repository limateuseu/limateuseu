const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d");
const controls = document.querySelector(".controls");
const motionButton = document.querySelector("#motion");
const labels = ["Estudo de amplitude", "Campo de pixels sintético", "Rede de dados sintética"];
const studyNotes = [
  ["Quem está", "falando?", "Uma transcrição traz as palavras. Os intervalos de fala permitem atribuir cada trecho à pessoa que o disse."],
  ["Como encontrar", "uma imagem?", "Em uma busca local com CLIP, a descrição e as fotos são representadas no mesmo espaço. A proximidade ajuda a ordenar as imagens pela consulta."],
  ["Como os dados", "circulam?", "Em um SaaS, uma integração de cobrança precisa chegar ao banco de dados e à tela de atendimento. Trabalho nas conexões entre essas etapas."]
];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const tau = Math.PI * 2;
let mode = 0;
let paused = reducedMotion.matches;
let visible = true;
let frame = 0;
let phase = 0.6;
let previousTime = null;

function project(x, y, z) {
  return [x * .92 - y * .22, x * .18 + y * .59 - z * .83];
}

function path(points, color, width, fill) {
  context.beginPath();
  points.forEach(([x, y], index) => index ? context.lineTo(x, y) : context.moveTo(x, y));
  if (fill) {
    context.closePath();
    context.fillStyle = fill;
    context.fill();
  }
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

function voice(t) {
  const rings = [];
  for (let i = 0; i < 128; i++) {
    const a = tau * i / 128;
    const radius = 133 + 17 * Math.cos(3 * a - t);
    const height = 41 * Math.sin(2 * a + t * .65) + 14 * Math.cos(4 * a);
    const thickness = 39 + 10 * Math.sin(3 * a + t) + 6 * Math.cos(5 * a);
    const points = [];
    for (let j = 0; j <= 48; j++) {
      const b = tau * j / 48;
      const radial = radius + thickness * Math.cos(b);
      points.push(project(radial * Math.cos(a), radial * Math.sin(a), height + thickness * Math.sin(b)));
    }
    rings.push({ points, depth: Math.sin(a) * radius, light: (1 + Math.cos(a - .7)) / 2 });
  }
  rings.sort((a, b) => a.depth - b.depth);
  for (const ring of rings) {
    path(ring.points, 'hsl(' + (229 - 18 * ring.light) + ' 99% ' + (58 + 18 * ring.light) + '%)', 1.25, 'rgba(28,56,146,.19)');
  }
}

function imageField(t) {
  for (let y = -14; y <= 14; y++) {
    for (let x = -19; x <= 19; x++) {
      const r = Math.hypot(x + 2, y);
      const z = 48 * Math.cos(r * .31 - t) * Math.exp(-r / 18);
      const [px, py] = project(x * 8, y * 7, z);
      const size = 2.2 + (1 + Math.cos(r * .31 - t)) * 1.1;
      context.fillStyle = 'hsl(' + (209 + r) + ' 95% ' + (61 + z * .34) + '%)';
      context.fillRect(px, py, size, size);
    }
  }
}

function dataNetwork(t) {
  const levels = [3, 6, 8, 5, 3];
  let previous = [];
  levels.forEach((count, layer) => {
    const nodes = Array.from({ length: count }, (_, row) =>
      [(layer - 2) * 74, (row - (count - 1) / 2) * 23 + Math.sin(t + layer + row) * 4]);
    for (const [index, point] of nodes.entries()) {
      previous.forEach((other, j) => {
        if ((index + j) % 3 !== 0) path([other, point], '#456edb99', .9);
      });
    }
    for (const [index, [x, y]] of nodes.entries()) {
      context.beginPath();
      context.arc(x, y, 3.3, 0, tau);
      context.fillStyle = index === layer % count ? '#d2f779' : '#85adff';
      context.fill();
    }
    previous = nodes;
  });
}

const renderers = [voice, imageField, dataNetwork];
function draw() {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  const scale = Math.min(canvas.width / 395, canvas.height / 318);
  context.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
  renderers[mode](phase);
}

function tick(time) {
  if (previousTime === null || time - previousTime >= 32) {
    if (previousTime !== null) phase += Math.min(time - previousTime, 100) * .0004;
    previousTime = time;
    draw();
  }
  frame = requestAnimationFrame(tick);
}

function syncPlayback() {
  cancelAnimationFrame(frame);
  previousTime = null;
  const label = paused ? "Animar visualização" : "Pausar animação";
  motionButton.setAttribute("aria-label", label);
  motionButton.title = label;
  motionButton.firstElementChild.textContent = paused ? "▶" : "Ⅱ";
  if (visible && !document.hidden && !paused) frame = requestAnimationFrame(tick);
}

if (context) {
  controls.hidden = false;
  new ResizeObserver(() => {
    const bounds = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(bounds.width * ratio);
    canvas.height = Math.round(bounds.height * ratio);
    draw();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncPlayback();
  }).observe(canvas);
  controls.querySelectorAll("[data-mode]").forEach(button => {
    button.addEventListener("click", () => {
      mode = Number(button.dataset.mode);
      const [title, emphasis, story] = studyNotes[mode];
      const italic = document.createElement("em");
      italic.textContent = emphasis;
      document.querySelector("#study-title").replaceChildren(title + " ", italic);
      document.querySelector("#study-story").textContent = story;
      for (const option of controls.querySelectorAll("[data-mode]")) {
        option.setAttribute("aria-pressed", String(option === button));
      }
      document.querySelector("#visual-label").textContent = labels[mode];
      draw();
    });
  });
  motionButton.addEventListener("click", () => { paused = !paused; syncPlayback(); });
  reducedMotion.addEventListener("change", () => { paused = reducedMotion.matches; syncPlayback(); });
  document.addEventListener("visibilitychange", syncPlayback);
  syncPlayback();
}

const conversation = document.querySelector(".player audio");
const turns = document.querySelectorAll(".turns li");
function highlightTurn() {
  for (const turn of turns) {
    const active = conversation.currentTime >= Number(turn.dataset.start)
      && conversation.currentTime < Number(turn.dataset.end) && !conversation.ended;
    if (active) turn.setAttribute("aria-current", "true");
    else turn.removeAttribute("aria-current");
  }
}
for (const event of ["timeupdate", "seeked", "play", "ended"]) {
  conversation.addEventListener(event, highlightTurn);
}
