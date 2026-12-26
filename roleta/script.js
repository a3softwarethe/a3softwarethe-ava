/* ==========================================================
   ROLETA DA SORTE — A3 Software
   JavaScript puro, sem bibliotecas, funciona offline.
   Ideia central: o vencedor é escolhido ANTES (aleatório de
   verdade) e a animação apenas mostra esse resultado.
   ========================================================== */
"use strict";

// ---------- Atalho para buscar elementos ----------
const $ = (id) => document.getElementById(id);

// ---------- Estado do jogo ----------
const state = {
  people: [],        // [{id, name}]
  removed: new Set(),// ids de quem já saiu (modo "remover vencedor")
  history: [],       // [{round, name, date}]
  round: 0,
  mode: "wheel",     // wheel | machine | cards
  spinning: false,
  rotation: 0,       // rotação atual da roleta (radianos)
  nextId: 1,
  muted: false,
};

const COLORS = ["#3b82f6", "#8b5cf6", "#22d3ee", "#ec4899", "#f59e0b", "#10b981", "#ef4444", "#6366f1"];
const MESSAGES = ["Quem será o escolhido?", "A sorte está lançada!", "Preparando o grande resultado..."];
const DEMO = ["Ana Souza", "Bruno Lima", "Carla Mendes", "Diego Alves", "Elisa Rocha", "Felipe Costa", "Gabriela Nunes", "Henrique Dias", "Isabela Martins", "João Pereira"];

// ==========================================================
// 1. SORTEIO ALEATÓRIO (seguro)
// ==========================================================

/** Número inteiro aleatório de 0 até n-1, com a mesma chance para todos.
 *  Usa crypto.getRandomValues e "rejeição" para evitar viés. */
function randInt(n) {
  const buf = new Uint32Array(1);
  const limit = Math.floor(0x100000000 / n) * n;
  do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
  return buf[0] % n;
}
/** Número decimal aleatório entre 0 e 1 (usado só em efeitos visuais). */
const randFloat = () => randInt(1000000) / 1000000;
/** Embaralha uma lista (Fisher-Yates) sem alterar a original. */
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = randInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** Participantes que ainda podem ser sorteados. */
const pool = () => state.people.filter((p) => !state.removed.has(p.id));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ==========================================================
// 2. SOM (Web Audio, sem arquivos externos)
// ==========================================================
let audioCtx = null;
/** Toca um beep. Cria o AudioContext no primeiro clique (exigência dos navegadores). */
function tone(freq, dur = 0.08, type = "square", vol = 0.06, delay = 0) {
  if (state.muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const t = audioCtx.currentTime + delay;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t + dur);
  } catch (e) { /* sem áudio: o jogo segue normalmente */ }
}
const tickSound = () => tone(600 + randInt(300), 0.05, "square", 0.05);
/** Fanfarra de vitória. */
function fanfare() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.25, "triangle", 0.12, i * 0.13)); }

// ==========================================================
// 3. MENSAGENS (toast e status)
// ==========================================================
let toastTimer;
function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.classList.remove("hidden");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add("hidden"), 3500);
}
const setStatus = (msg) => { $("status").textContent = msg; };

// ==========================================================
// 4. PARTICIPANTES
// ==========================================================

/** Converte um texto (linhas) em lista de nomes limpos. Aceita CSV simples. */
function parseNames(text, isCsv = false) {
  let lines = text.split(/\r?\n/);
  if (isCsv) lines = lines.map((l) => l.split(/[;,]/)[0]); // usa a 1ª coluna
  lines = lines.map((l) => l.replace(/^["'\s\uFEFF]+|["'\s]+$/g, "").trim()).filter(Boolean);
  if (isCsv && /^(nome|nomes|name|names)$/i.test(lines[0] || "")) lines.shift(); // ignora cabeçalho
  return lines.map((n) => n.slice(0, 60));
}

/** Adiciona nomes à lista, perguntando o que fazer com duplicados. */
function addNames(names) {
  if (!names.length) return toast("Nenhum nome encontrado. Digite um nome por linha.");
  const existing = new Set(state.people.map((p) => p.name.toLowerCase()));
  const seen = new Set(existing);
  const dups = [];
  names.forEach((n) => { const k = n.toLowerCase(); if (seen.has(k)) dups.push(n); seen.add(k); });
  let keepDups = true;
  if (dups.length) {
    keepDups = confirm(`Foram encontrados ${dups.length} nome(s) repetido(s):\n${[...new Set(dups)].slice(0, 8).join(", ")}\n\nOK = manter repetidos\nCancelar = ignorar repetidos`);
  }
  const check = new Set(existing);
  let added = 0;
  names.forEach((n) => {
    const k = n.toLowerCase();
    if (check.has(k) && !keepDups) return;
    check.add(k); state.people.push({ id: state.nextId++, name: n }); added++;
  });
  toast(`${added} participante(s) adicionado(s).`);
  refresh();
}

function removePerson(id) {
  state.people = state.people.filter((p) => p.id !== id);
  state.removed.delete(id);
  refresh();
}

/** Redesenha lista, contador, roleta e cartões. */
function refresh() {
  const list = $("list"); list.innerHTML = "";
  $("count").textContent = state.people.length;
  if (!state.people.length) {
    const e = document.createElement("li"); e.className = "empty"; e.textContent = "Lista vazia. Adicione nomes acima.";
    list.appendChild(e);
  }
  state.people.forEach((p) => {
    const li = document.createElement("li");
    if (state.removed.has(p.id)) li.className = "out";
    const n = document.createElement("span"); n.className = "n"; n.textContent = p.name;
    const b = document.createElement("button"); b.textContent = "✕"; b.title = "Remover"; b.setAttribute("aria-label", "Remover " + p.name);
    b.onclick = () => { if (!state.spinning) removePerson(p.id); };
    li.append(n, b); list.appendChild(li);
  });
  drawWheel(); renderCards(); renderHistory();
}

// ==========================================================
// 5. ROLETA (desenho em canvas)
// ==========================================================
function drawWheel() {
  const cv = $("wheel"), ctx = cv.getContext("2d"), S = cv.width, c = S / 2, R = c - 14;
  const items = pool();
  ctx.clearRect(0, 0, S, S);
  ctx.save(); ctx.translate(c, c);
  // aro externo
  ctx.beginPath(); ctx.arc(0, 0, R + 10, 0, Math.PI * 2); ctx.fillStyle = "#1e1b4b"; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = "#22d3ee"; ctx.stroke();
  if (!items.length) {
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fillStyle = "#111836"; ctx.fill();
    ctx.fillStyle = "#94a0cf"; ctx.font = "bold 42px sans-serif"; ctx.textAlign = "center"; ctx.fillText("Adicione participantes", 0, 10);
    ctx.restore(); return;
  }
  const seg = (Math.PI * 2) / items.length;
  ctx.rotate(state.rotation);
  items.forEach((p, i) => {
    const a0 = -Math.PI / 2 + i * seg;           // o segmento 0 começa no topo
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a0, a0 + seg); ctx.closePath();
    ctx.fillStyle = COLORS[i % COLORS.length]; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = "#ffffff55"; ctx.stroke();
    // texto no meio do segmento
    ctx.save(); ctx.rotate(a0 + seg / 2); ctx.textAlign = "right"; ctx.textBaseline = "middle"; ctx.fillStyle = "#fff";
    const size = Math.max(10, Math.min(38, R * seg * 0.45));
    ctx.font = `bold ${size}px sans-serif`; ctx.shadowColor = "#0008"; ctx.shadowBlur = 4;
    const label = p.name.length > 18 ? p.name.slice(0, 17) + "…" : p.name;
    ctx.fillText(label, R - 26, 0); ctx.restore();
  });
  ctx.restore();
}

/** Gira a roleta até parar no índice `idx` do pool. A rotação final é CALCULADA a partir do vencedor. */
function spinWheel(idx, count) {
  return new Promise((resolve) => {
    const seg = (Math.PI * 2) / count;
    const offset = (randFloat() - 0.5) * 0.8 * seg;                 // ponto aleatório dentro do segmento
    const finalMod = (((-(idx + 0.5) * seg - offset) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const cur = ((state.rotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const delta = ((finalMod - cur) + Math.PI * 2) % (Math.PI * 2) + (5 + randInt(3)) * Math.PI * 2;
    const start = state.rotation, dur = 18000, t0 = performance.now();
    let lastSeg = -1;
    (function frame(now) {
      const t = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - t, 4);                           // acelera e desacelera suavemente
      state.rotation = start + delta * ease;
      const s = Math.floor((((-state.rotation) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)) / seg);
      if (s !== lastSeg) { lastSeg = s; tickSound(); const p = document.querySelector(".pointer"); p.classList.remove("tick"); void p.offsetWidth; p.classList.add("tick"); }
      drawWheel();
      t < 1 ? requestAnimationFrame(frame) : resolve();
    })(t0);
  });
}

// ==========================================================
// 6. MÁQUINA DE SORTEIO
// ==========================================================
async function spinMachine(winner, items) {
  const el = $("slotName"); el.classList.remove("final");
  let delay = 45, last = "";
  while (delay < 420) {
    let n; do { n = items[randInt(items.length)].name; } while (n === last && items.length > 1);
    last = n; el.textContent = n; tickSound();
    await sleep(delay); delay *= 1.09;
  }
  el.textContent = winner.name; el.classList.add("final"); tickSound();
}

// ==========================================================
// 7. CARTÕES MISTERIOSOS
// ==========================================================
let deck = []; // pessoas exibidas nos cartões

/** Desenha os cartões. Sem sorteio em andamento, mostra cartões fechados de exemplo. */
function renderCards(list) {
  const box = $("cards"); box.innerHTML = "";
  const n = list ? list.length : Math.min(8, Math.max(pool().length, 4));
  for (let i = 0; i < n; i++) {
    const card = document.createElement("div"); card.className = "card";
    card.innerHTML = '<div class="inner"><div class="face front">?</div><div class="face back"></div></div>';
    if (list) card.querySelector(".back").textContent = list[i].name;
    box.appendChild(card);
  }
}
async function spinCards(winner, items) {
  // monta o baralho: o vencedor + até 11 outros participantes, em ordem embaralhada
  const others = shuffle(items.filter((p) => p.id !== winner.id)).slice(0, 11);
  deck = shuffle([winner, ...others]);
  renderCards(deck);
  const cards = [...$("cards").children];
  // 1) embaralhar: troca a ordem visual várias vezes
  for (let r = 0; r < 8; r++) {
    cards.forEach((c) => { c.classList.remove("shuffle"); void c.offsetWidth; c.classList.add("shuffle"); c.style.order = randInt(100); });
    tickSound(); await sleep(380);
  }
  // 2) luz percorrendo os cartões, desacelerando até o vencedor
  const wi = deck.findIndex((p) => p.id === winner.id);
  let pos = randInt(cards.length), delay = 70;
  const steps = 14 + randInt(cards.length);
  for (let s = 0; s < steps || pos % cards.length !== wi; s++) {
    cards.forEach((c) => c.classList.remove("hl"));
    cards[pos % cards.length].classList.add("hl"); tickSound();
    await sleep(delay); delay = Math.min(delay * 1.1, 520); pos++;
  }
  cards.forEach((c) => c.classList.remove("hl"));
  const w = cards[wi]; w.classList.add("win", "flipped");
}

// ==========================================================
// 8. FLUXO PRINCIPAL DO SORTEIO
// ==========================================================
async function startDraw() {
  if (state.spinning) return;
  try {
    const items = pool();
    if (items.length < 2) {
      return toast(state.people.length < 2 ? "Adicione pelo menos 2 participantes." : "Todos já foram sorteados. Use “Reiniciar sorteio”.");
    }
    state.spinning = true; $("spinBtn").disabled = true; setDisabled(true);
    $("result").classList.add("hidden");

    // PASSO 1: escolher o vencedor (aleatório, independente da animação)
    const idx = randInt(items.length), winner = items[idx];

    // PASSO 2: mostrar mensagens e animar até o vencedor escolhido
    let m = 0; setStatus(MESSAGES[0]);
    const msgTimer = setInterval(() => setStatus(MESSAGES[++m % MESSAGES.length]), 1800);
    try {
      if (state.mode === "wheel") await spinWheel(idx, items.length);
      else if (state.mode === "machine") await spinMachine(winner, items);
      else await spinCards(winner, items);
    } finally { clearInterval(msgTimer); }

    // Efeito imediato: chamar finish() sem delay extra
    finish(winner);
  } catch (err) {
    console.error(err); toast("Ocorreu um erro no sorteio. Tente novamente.");
  } finally {
    state.spinning = false; $("spinBtn").disabled = false; setDisabled(false);
  }
}

/** Mostra resultado, registra no histórico e dispara os efeitos. */
function finish(winner) {
  state.round++;
  state.history.unshift({ round: state.round, name: winner.name, date: new Date() });
  if (document.querySelector('input[name="repeat"]:checked').value === "remove") state.removed.add(winner.id);
  setStatus("🎉 " + winner.name + " foi o escolhido!");
  $("winnerName").textContent = winner.name;
  $("result").classList.remove("hidden");
  fanfare(); celebrate();
  refresh();
  if (state.mode === "cards") { /* mantém o cartão revelado até o próximo sorteio */ }
}

function renderHistory() {
  const ol = $("history"); ol.innerHTML = "";
  if (!state.history.length) { const e = document.createElement("li"); e.className = "empty"; e.textContent = "Nenhum sorteio ainda."; ol.appendChild(e); return; }
  state.history.forEach((h) => {
    const li = document.createElement("li");
    const n = document.createElement("span"); n.className = "n"; n.textContent = `#${h.round} — ${h.name}`;
    const s = document.createElement("small"); s.textContent = h.date.toLocaleDateString("pt-BR") + " às " + h.date.toLocaleTimeString("pt-BR");
    li.append(n, s); ol.appendChild(li);
  });
}

/** Bloqueia controles durante a animação. */
function setDisabled(v) {
  document.querySelectorAll("#modeTabs button, #addBtn, #clearBtn, #resetBtn, #fileInput, input[name=repeat]").forEach((el) => (el.disabled = v));
}

// ==========================================================
// 9. CONFETES E FOGOS (canvas em tela cheia)
// ==========================================================
const fx = $("fx"), fctx = fx.getContext("2d");
let parts = [], fxRunning = false;
function resizeFx() { fx.width = innerWidth; fx.height = innerHeight; }
addEventListener("resize", resizeFx); resizeFx();

/** Cria uma explosão de partículas no ponto (x, y). */
function burst(x, y, n = 60, spark = false) {
  const hue = randInt(360);
  for (let i = 0; i < n; i++) {
    const a = randFloat() * Math.PI * 2, v = (spark ? 2 : 1) + randFloat() * (spark ? 7 : 5);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (spark ? 0 : 3), g: spark ? 0.08 : 0.15, life: 80 + randInt(50), max: 130,
      size: spark ? 2 + randFloat() * 2 : 5 + randFloat() * 6, color: spark ? `hsl(${hue},100%,65%)` : COLORS[randInt(COLORS.length)], rect: !spark, rot: randFloat() * 6 });
  }
  if (!fxRunning) { fxRunning = true; requestAnimationFrame(loopFx); }
}
function loopFx() {
  fctx.clearRect(0, 0, fx.width, fx.height);
  parts = parts.filter((p) => p.life > 0 && p.y < fx.height + 20);
  parts.forEach((p) => {
    p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= 0.99; p.life--; p.rot += 0.2;
    fctx.globalAlpha = Math.max(0, Math.min(1, p.life / 40)); fctx.fillStyle = p.color;
    if (p.rect) { fctx.save(); fctx.translate(p.x, p.y); fctx.rotate(p.rot); fctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); fctx.restore(); }
    else { fctx.beginPath(); fctx.arc(p.x, p.y, p.size / 2, 0, 7); fctx.fill(); }
  });
  fctx.globalAlpha = 1;
  parts.length ? requestAnimationFrame(loopFx) : ((fxRunning = false), fctx.clearRect(0, 0, fx.width, fx.height));
}
/** Celebração: chuva de confetes + fogos de artifício. */
function celebrate() {
  burst(innerWidth * 0.2, innerHeight * 0.6, 90); burst(innerWidth * 0.8, innerHeight * 0.6, 90);
  for (let i = 0; i < 6; i++) setTimeout(() => burst(innerWidth * (0.15 + randFloat() * 0.7), innerHeight * (0.12 + randFloat() * 0.4), 70, true), i * 350);
}

// ==========================================================
// 10. EVENTOS DOS BOTÕES
// ==========================================================
function setMode(mode) {
  state.mode = mode;
  document.querySelectorAll("#modeTabs button").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
  $("viewWheel").classList.toggle("hidden", mode !== "wheel");
  $("viewMachine").classList.toggle("hidden", mode !== "machine");
  $("viewCards").classList.toggle("hidden", mode !== "cards");
  $("spinBtn").textContent = { wheel: "GIRAR ROLETA!", machine: "ACIONAR MÁQUINA!", cards: "EMBARALHAR CARTÕES!" }[mode];
  if (mode === "cards") renderCards();
  setStatus("Pronto para sortear!");
}

document.querySelectorAll("#modeTabs button").forEach((b) => (b.onclick = () => { if (!state.spinning) setMode(b.dataset.mode); }));
$("spinBtn").onclick = startDraw;
$("againBtn").onclick = () => { $("result").classList.add("hidden"); startDraw(); };
$("closeBtn").onclick = () => $("result").classList.add("hidden");
$("addBtn").onclick = () => { addNames(parseNames($("nameInput").value)); $("nameInput").value = ""; };
$("nameInput").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.ctrlKey) $("addBtn").click(); });
$("clearBtn").onclick = () => {
  if (!state.people.length || confirm("Limpar toda a lista de participantes?")) { state.people = []; state.removed.clear(); refresh(); setStatus("Lista limpa. Carregue outra!"); }
};
$("resetBtn").onclick = () => { state.removed.clear(); refresh(); toast("Sorteio reiniciado. A lista original foi mantida."); };
$("clearHistory").onclick = () => { state.history = []; state.round = 0; renderHistory(); };
$("muteBtn").onclick = () => { state.muted = !state.muted; $("muteBtn").textContent = state.muted ? "🔇" : "🔊"; };

/** Leitura de arquivos TXT/CSV escolhidos pelo usuário. */
$("fileInput").onchange = (e) => {
  const file = e.target.files[0]; if (!file) return;
  if (!/\.(txt|csv)$/i.test(file.name)) { toast("Use um arquivo .txt ou .csv."); e.target.value = ""; return; }
  const reader = new FileReader();
  reader.onload = () => addNames(parseNames(String(reader.result), /\.csv$/i.test(file.name)));
  reader.onerror = () => toast("Não foi possível ler o arquivo.");
  reader.readAsText(file, "UTF-8");
  e.target.value = "";
};

// ---------- Início: carrega participantes de demonstração ----------
DEMO.forEach((n) => state.people.push({ id: state.nextId++, name: n }));
setMode("wheel");
refresh();
