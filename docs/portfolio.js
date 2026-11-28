const canvas = document.querySelector("canvas");
const context = canvas.getContext("2d");
const controls = document.querySelector(".controls");
const motionButton = document.querySelector("#motion");
const labels = ["Linha do tempo das vozes A e B", "Campo de pixels sintético", "Rede de dados sintética"];
const conversation = document.querySelector(".player audio");
const turns = document.querySelectorAll(".turns li");
const voiceSegments = timeDialogue([
  { speaker: "Voz A", words: "Como você procura uma foto?" },
  { speaker: "Voz B", words: "Eu descrevo o que lembro dela." },
  { speaker: "Voz A", words: "Uma bicicleta encostada no muro?" },
  { speaker: "Voz B", words: "Isso. Foi pra isso que fiz a busca." }
]);

function timeDialogue(lines) {
  const wordsPerMinute = 162;
  const charactersPerSecond = 14;
  const orientSeconds = 0.30;
  const speakerGap = 0.28;
  let nextStart = 0;
  return lines.map(({speaker, words}) => {
    const spokenSeconds = words.trim().split(/\s+/).length * 60 / wordsPerMinute;
    const readingSeconds = words.length / charactersPerSecond;
    const pauses = (words.match(/[.!?]\s+/g) || []).length * 0.25;
    const from = nextStart;
    const to = from + Math.max(spokenSeconds, readingSeconds) + orientSeconds + pauses;
    nextStart = to + speakerGap;
    return {speaker, words, from, to};
  });
}
let voiceTime = 0;
const studyNotes = [
  ["Quem falou", "quando?", "Duas pessoas conversam sobre a busca de fotos por descrição. Cada faixa reúne as falas de uma mesma pessoa."],
  ["Busca", "multimodal", "CLIP permite representar uma descrição e as imagens no mesmo espaço, para ordenar um acervo pela proximidade com a consulta."],
  ["Produtos", "conectados", "Em um SaaS, eventos, integrações, dados e interfaces precisam funcionar como partes do mesmo sistema."]
];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const tau = Math.PI * 2;
let mode = Number(controls.querySelector('[aria-pressed="true"]').dataset.mode);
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

function voice() {
  const halfWidth = Math.min(370, canvas.width / (2 * context.getTransform().a) - 10);
  const startX = -halfWidth + 51;
  const width = halfWidth - startX;
  const end = voiceSegments[voiceSegments.length - 1].to;
  const time = voiceTime % (end + 0.9);
  context.font = "13px monospace";
  for (const [index, speaker] of ["Voz A", "Voz B"].entries()) {
    const y = -77 + index * 58;
    context.fillStyle = "#c7cbca";
    context.fillText(speaker, -halfWidth, y + 5);
    context.fillStyle = "#343a3c";
    context.fillRect(startX, y, width, 1);
    for (const {speaker: owner, from, to, words} of voiceSegments) {
      if (owner !== speaker) continue;
      const active = time >= from && time < to;
      context.globalAlpha = active ? 1 : 0.42;
      context.fillStyle = index ? "#b8aca0" : "#a6bdc4";
      context.fillRect(startX + width * from / end, y - 8, width * (to - from) / end, 16);
      context.globalAlpha = 1;
      if (active) {
        context.save();
        context.font = "16px sans-serif";
        context.fillStyle = "#f2f2eb";
        const offset = 4 * Math.min(1, (time - from) / 0.24);
        const left = Math.min(startX + width * from / end, halfWidth - context.measureText(words).width);
        context.fillText(words, left, y - 13 - offset);
        context.restore();
      }
    }
  }
  const x = startX + width * Math.min(1, time / end);
  context.fillStyle = "#f2f2eb";
  context.fillRect(x, -86, 1.5, 77);
  context.fillText("0 s", startX, 14);
  context.textAlign = "right";
  context.fillText(end.toLocaleString("pt-BR", {maximumFractionDigits: 1}) + " s", halfWidth, 14);
  context.textAlign = "left";
}

function imageField(t) {
  for (let y = -14; y <= 14; y++) {
    for (let x = -19; x <= 19; x++) {
      const r = Math.hypot(x + 2, y);
      const z = 48 * Math.cos(r * .31 - t) * Math.exp(-r / 18);
      const [px, py] = project(x * 8, y * 7, z);
      const size = 2.2 + (1 + Math.cos(r * .31 - t)) * 1.1;
      context.fillStyle = 'hsl(198 8% ' + (64 + z * .48) + '%)';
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
    if (previousTime !== null) {
      const elapsed = Math.min(time - previousTime, 100);
      phase += elapsed * .0004;
      if (mode === 0) voiceTime += elapsed / 1000;
    }
    previousTime = time;
    draw();
  }
  frame = requestAnimationFrame(tick);
}

function syncPlayback() {
  document.documentElement.classList.toggle("motion-paused", paused);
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
      if (mode === 0) voiceTime = 0;
      syncPlayback();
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

function highlightTurn() {
  for (const turn of turns) {
    const active = conversation.currentTime >= Number(turn.dataset.start)
      && conversation.currentTime < Number(turn.dataset.end) && !conversation.ended;
    if (active) turn.setAttribute("aria-current", "true");
    else turn.removeAttribute("aria-current");
  }
}
for (const event of ["timeupdate", "seeked", "play", "pause", "ended"]) {
  conversation.addEventListener(event, highlightTurn);
}
