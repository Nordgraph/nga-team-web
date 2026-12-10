// Завод (08.12): экран-игра в стиле коврика. Слева Грейс, справа «Склад.» с полкой-инвентарём.
// Сенсей отправил посылку: коробка падает сверху, Грейс ловит и швыряет её прямо в ячейку на полке.
// Парень сдал: коробка вылетает из своей ячейки и падает в стопку «приёмка» у ног Грейс; Сенсей жмёт стопку, Грейс вскрывает.
// Грейс пока три позы-картинки; потом каждая сценка станет покадровой анимацией (меняются только POSE и сценки ниже).
const POSE = { idle: "grace/zavod/idle-hd.webp", carry: "grace/zavod/carry-hd.webp", open: "grace/zavod/open-hd.webp" };
const SAY = { idle: "на смене", carry: "ловит коробку", open: "вскрывает" };
const BOX = "grace/zavod/box.webp";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const two = (n) => String(n).padStart(2, "0");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const $z = (s) => document.querySelector(s);
let Z = null; // { api, prev: Map(id → статус), q: очередь сценок }

// api: { boss, task(id), open(id), mine(t), crew(t) → [имена], dl(t) → [класс, текст], xp(t), notMine(t), drive, me }
export function zavodScene(api, tasks) {
  for (const p of [...Object.values(POSE), BOX]) new Image().src = p; // прогрев, чтобы смена позы не мигала
  return `<div class="zg" id="zv">
    <div class="zg-c"><i></i><i></i><i></i><i></i></div>
    <span class="zg-l tl">nga://zavod &nbsp;///</span>
    <span class="zg-l tr">grace &nbsp;[ <b id="zg-say">${SAY.idle}</b> ]</span>
    <span class="zg-l bl">склад${api.drive ? ` &nbsp;/&nbsp; <a data-drive="root" title="Вся папка NGA Team на Диске">диск</a>` : ""}</span>
    <span class="zg-l br">${api.me}</span>
    <div class="zg-glow"></div>
    <div class="zg-grace"><img id="zg-gi" class="p-idle" src="${POSE.idle}" alt=""></div>
    <div class="zg-pile" id="zg-pile">${pile(api, tasks)}</div>
    <div class="zg-floor"></div>
    <div class="zg-main">
      <div class="zg-h"><h1>Склад.</h1><small id="zg-sum">${summary(api, tasks)}</small>
        ${api.boss ? `<div class="zg-btn" id="zsend">+ Посылка</div>` : ""}</div>
      <div class="zg-rule"><span id="zg-cnt">${counts(tasks)}</span></div>
      <div class="zg-grid" id="zg-grid">${grid(api, tasks)}</div>
    </div>
    <div class="zg-fx" id="zg-fx"></div></div>`;
}

const onShelf = (tasks) => tasks.filter((t) => t.status === "work" || t.status === "open");
const back = (tasks) => tasks.filter((t) => t.status === "review").sort((a, b) => a.id - b.id);
function counts(tasks) {
  const m0 = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  return `${two(onShelf(tasks).length)} на складе &nbsp;·&nbsp; ${two(back(tasks).length)} вернулись &nbsp;·&nbsp; ${two(tasks.filter((t) => t.status === "done" && new Date(t.accepted_at) >= m0).length)} закрыто за месяц`;
}
function summary(api, tasks) {
  const b = back(tasks).length;
  if (api.boss) return b ? `Вернулось коробок: ${b}.<br>Жми стопку у Грейс, она вскроет.` : "Отправь посылку: Грейс поймает<br>и закинет на полку.";
  const mine = onShelf(tasks).filter(api.mine);
  if (!mine.length) return "Твоих коробок нет.<br>Отдыхай, пока Сенсей не прислал.";
  const near = mine.sort((a, b) => new Date(a.deadline || 9e15) - new Date(b.deadline || 9e15))[0];
  return `${mine.length === 1 ? "У тебя одна коробка" : `Твоих коробок: ${mine.length}`},<br>ближайшая ${api.dl(near)[1]}.`;
}
// стопка у ног Грейс: вернувшиеся коробки ждут приёмки
function pile(api, tasks) {
  const l = back(tasks); if (!l.length) return "";
  const top = l[0];
  const n = Math.min(3, l.length);
  return `<span class="cap" style="bottom:calc(${(n - 1) * 26}% + 84px)">приёмка · ${l.length}</span><div class="zg-stack${api.boss ? " hot" : ""}" id="zg-stack" data-zb="${top.id}" title="#${top.id} ${esc(top.title)} · ${esc(api.crew(top).join(", "))}">
    ${l.slice(0, 3).map((t, i) => `<img src="${BOX}" style="bottom:${i * 26}%;left:${(i % 2) * 10}%" alt="">`).join("")}</div>`;
}
const rank = (api, t) => (t.status === "review" ? 3 : api.mine(t) ? 1 : 2);
function grid(api, tasks) {
  const live = tasks.filter((t) => ["work", "open", "review"].includes(t.status)).sort((a, b) => rank(api, a) - rank(api, b) || a.id - b.id);
  const cells = live.map((t) => slot(api, t));
  while (cells.length < Math.max(8, Math.ceil(cells.length / 4) * 4)) cells.push(`<div class="zg-it empty"></div>`);
  return cells.join("");
}
function slot(api, t) {
  const mine = api.mine(t) && t.status !== "review", st = t.status === "review" ? " back" : "";
  const [dc, dt] = api.dl(t), d = Math.min(3, Math.max(1, t.difficulty || 1));
  return `<div class="zg-it t${d}${mine ? " mine" : ""}${st}" data-zb="${t.id}" title="#${t.id} ${esc(t.title)}">
    <div class="id"><span>#${t.id}</span><span class="tr">${"■".repeat(d)}${"□".repeat(3 - d)}</span></div>
    <h3>${esc(t.title)}</h3>
    <div class="ft"><span>${esc(api.crew(t).join(" + ").toLowerCase() || "?")}</span><span class="dl ${t.status === "review" ? "" : dc}">${t.status === "review" ? "у Грейс" : dt}</span></div>
    <div class="rw"><span>+${api.xp(t)} xp</span>${mine ? `<span class="go">Открыть</span>` : ""}</div></div>`;
}

export function zavodMount(api, tasks) {
  Z = { api, prev: new Map(tasks.map((t) => [t.id, t.status])), q: Promise.resolve(), pend: new Set(), extra: 0 };
  $z("#zv").addEventListener("click", (e) => {
    const g = e.target.closest("[data-zb]");
    if (g) { e.stopPropagation(); clickBox(+g.dataset.zb); }
  });
}

// обновили данные: полку перерисовать сразу (новые ячейки ждут свою коробку), стопку — после сценок
export function zavodSync(api, tasks) {
  if (!alive()) return;
  Z.api = api;
  const acts = [];
  for (const t of tasks) {
    const was = Z.prev.get(t.id);
    if (was === t.status) continue;
    Z.prev.set(t.id, t.status);
    if ((was === undefined || was === "open") && t.status === "work") acts.push(["send", t.id]);
    else if (was === "review" && t.status === "work") acts.push(["redo", t.id]);
    else if (was === "work" && t.status === "review") acts.push(["back", t.id]);
  }
  const from = new Map(acts.filter((a) => a[0] === "back").map(([, id]) => [id, rectOf(`#zg-grid [data-zb="${id}"]`)])); // откуда вылетит сданная
  $z("#zg-grid").innerHTML = grid(api, tasks); $z("#zg-cnt").innerHTML = counts(tasks); $z("#zg-sum").innerHTML = summary(api, tasks);
  for (const [k, id] of acts) if (k !== "back") Z.pend.add(id);
  for (const id of Z.pend) $z(`#zg-grid [data-zb="${id}"]`)?.classList.add("wait"); // ячейка ждёт, пока в неё долетит коробка
  const paintPile = () => ($z("#zg-pile").innerHTML = pile(api, tasks));
  if (!acts.length) return paintPile();
  for (const [k, id] of acts) queue(() => (k === "send" ? catchAndThrow(id) : k === "redo" ? throwTo(id, true) : arrive(from.get(id))));
  queue(async () => { Z.extra = 0; paintPile(); });
}
const queue = (fn) => (Z.q = Z.q.then(() => (alive() ? fn() : null)).catch((e) => console.warn("zavod:", e)));
const alive = () => Z && $z("#zv");

// ---------- Грейс ----------
function setPose(p, soft = true) {
  const img = $z("#zg-gi"); if (!img || img.className.includes("p-" + p)) return;
  const swap = () => { img.src = POSE[p]; img.className = "p-" + p; $z("#zg-say").textContent = SAY[p]; };
  if (!soft) return swap();
  img.classList.add("swap"); setTimeout(swap, 170);
}
// координаты в слое эффектов
function rectOf(sel) {
  const e = $z(sel), fx = $z("#zg-fx"); if (!e || !fx) return null;
  const r = e.getBoundingClientRect(), f = fx.getBoundingClientRect();
  return { x: r.left - f.left + r.width / 2, y: r.top - f.top + r.height / 2, w: r.width, h: r.height };
}
// физика: сцена падает с ускорением GRAV высот в секунду², коробки летят по честной параболе
const GRAV = 5.2;
// точка рук в позе «несёт»: считаем по контейнеру, чтобы не дёргать позу ради замера
function geo() {
  const c = rectOf(".zg-grace"), f = $z("#zg-fx").getBoundingClientRect(), h = c.h * 0.988, cy = c.y + c.h / 2 - h / 2;
  return { W: f.width, H: f.height, g: f.height * GRAV, box: h * 0.23, hand: [c.x + h * 0.135, cy - h * 0.2], base: [c.x, c.y + c.h / 2], h };
}
// где окажется точка, если Грейс качнётся (поворот вокруг ступней, как в body)
function lean(G, [x, y], [ty, sy, r]) {
  const [bx, by] = G.base, a = (r * Math.PI) / 180, dx = x - bx, dy = (y - by) * sy;
  return [bx + dx * Math.cos(a) - dy * Math.sin(a), by + dx * Math.sin(a) + dy * Math.cos(a) + (G.h * ty) / 100];
}
function flyer(G) {
  const b = document.createElement("img"); b.src = BOX; b.className = "zg-fly"; b.style.width = G.box + "px";
  $z("#zg-fx").appendChild(b); return b;
}
// кадр коробки: центр (x,y), поворот, масштаб, сплющивание sq (<1 плющит о низ)
const at = (x, y, G, r = 0, s = 1, sq = 1) =>
  ({ transform: `translate(${x - G.box / 2}px,${y - G.box * 0.53 + G.box * s * (1 - sq) * 0.5}px) rotate(${r}deg) scale(${s * (2 - sq)},${s * sq})` });
// полёт за T секунд: по x равномерно, по y с гравитацией, вращение равномерное
function arc(G, [x0, y0], [x1, y1], T, [r0, r1] = [0, 0], s0 = 1, s1 = s0) {
  const n = Math.max(10, Math.round(T * 60)), vy = (y1 - y0) / T - (G.g * T) / 2, k = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, t = u * T;
    k.push({ ...at(x0 + (x1 - x0) * u, y0 + vy * t + (G.g * t * t) / 2, G, r0 + (r1 - r0) * u, s0 + (s1 - s0) * u), t });
  }
  return k;
}
// приземление: шлёп, отскок формы, успокоилась
const squash = (G, x, y, r, s, k = 1) =>
  [[0, 1], [0.05, 1 - 0.2 * k], [0.13, 1 + 0.07 * k], [0.22, 1]].map(([t, q]) => ({ ...at(x, y, G, r, s, q), t }));
// подскок на месте высотой h
const hop = (G, [x0, y], x1, h, r, s) => arc(G, [x0, y], [x1, y], 2 * Math.sqrt((2 * h) / G.g), r, s);
// склеиваем отрезки в одну анимацию, чтобы между ними не было ни кадра пустоты
function fly(b, ...segs) {
  let T = 0; const k = [];
  for (const sg of segs) { for (const f of sg) k.push({ ...f, t: T + f.t }); T += sg[sg.length - 1].t; }
  return b.animate(k.map(({ t, ...f }) => ({ ...f, offset: t / T })), { duration: T * 1000, easing: "linear", fill: "forwards" }).finished;
}
// Грейс телом: присела под весом, замах, доводка броска
const gi = () => $z("#zg-gi");
function body(frames, ms, easing = "ease-out", keep = false) {
  const g = gi(); if (!g) return { finished: Promise.resolve() };
  g.getAnimations().forEach((a) => a instanceof CSSAnimation || a.cancel());
  return g.animate(frames.map(([y, sy, r, o]) => ({ transform: `translateX(-50%) translateY(${y}%) rotate(${r}deg) scaleY(${sy})`, offset: o })), { duration: ms, easing, fill: keep ? "forwards" : "none" });
}

// Сенсей отправил: коробка падает сверху, Грейс ловит, держит, потом кидает в ячейку
async function catchAndThrow(id) {
  const G = geo(), [hx, hy] = G.hand, top = -G.box;
  const b = flyer(G);
  await fly(b, arc(G, [hx + G.box * 0.35, top], [hx, hy], Math.sqrt((2 * (hy - top)) / G.g), [-18, 0]));
  b.remove(); setPose("carry", false);
  await body([[0, 1, 0, 0], [1.4, 0.962, 0, 0.3], [-0.3, 1.008, 0, 0.72], [0, 1, 0, 1]], 460).finished; // поймала: присела и выпрямилась
  await wait(260);
  await body([[0, 1, 0, 0], [0.4, 0.985, -2.6, 1]], 200, "cubic-bezier(.4,0,.6,1)", true).finished; // замах
  await throwTo(id, false, lean(G, [hx, hy], [0.4, 0.985, -2.6]));
}
// бросок в ячейку: дугой, с вращением, шлёп в ячейку и та проявляется
async function throwTo(id, fromPile, start) {
  const G = geo(), to = rectOf(`#zg-grid [data-zb="${id}"]`);
  let [x0, y0] = start || G.hand;
  if (fromPile) { const p = rectOf("#zg-stack"); if (p) [x0, y0] = [p.x, p.y]; }
  setPose("idle", false); Z.pend.delete(id);
  if (!fromPile) body([[0.4, 0.985, -2.6, 0], [-0.4, 1.01, 3, 0.25], [0, 1, 0, 1]], 520); // доводка тела за броском
  if (!to) return $z(`#zg-grid [data-zb="${id}"]`)?.classList.remove("wait");
  const b = flyer(G), s1 = Math.min(1, to.w / G.box / 1.6), T = Math.min(0.72, 0.48 + Math.hypot(to.x - x0, to.y - y0) / 3500);
  await fly(b, arc(G, [x0, y0], [to.x, to.y], T, [0, 360], 1, s1), squash(G, to.x, to.y, 360, s1, 0.7));
  b.remove(); const c = $z(`#zg-grid [data-zb="${id}"]`); c?.classList.remove("wait"); c?.classList.add("new");
}
// парень сдал: коробка вылетает из своей ячейки и падает на стопку у ног Грейс, пару раз подпрыгнув
async function arrive(from) {
  const G = geo(), p = $z("#zg-pile").getBoundingClientRect(), f = $z("#zg-fx").getBoundingClientRect();
  const k = Math.min(2, $z("#zg-pile").querySelectorAll("img").length + Z.extra++), w = p.width * 0.78, sp = w / G.box; // место на стопке, как в pile()
  const tx = p.left - f.left + (k % 2) * 0.1 * p.width + w / 2, fy = p.bottom - f.top - k * 0.26 * p.height - (w * 1.06) / 2;
  const x0 = from?.x ?? G.W, y0 = from?.y ?? fy - G.H * 0.3, s0 = from ? Math.min(1, from.w / G.box / 1.6) : 0.6;
  const d = tx < x0 ? 1 : -1, x1 = tx + d * w * 0.45, x2 = tx + d * w * 0.12, b = flyer(G); // летит влево — приземляется чуть правее и докатывается
  await fly(b,
    arc(G, [x0, y0], [x1, fy], Math.min(0.8, 0.52 + Math.hypot(tx - x0, fy - y0) / 3500), [0, -360], s0, sp),
    squash(G, x1, fy, -360, sp),
    hop(G, [x1, fy], x2, w * 0.3, [-360, -349], sp),
    squash(G, x2, fy, -349, sp, 0.5),
    hop(G, [x2, fy], tx, w * 0.08, [-349, -360], sp),
    squash(G, tx, fy, -360, sp, 0.25));
  b.remove();
}

function clickBox(id) {
  const { api } = Z, t = api.task(id); if (!t) return;
  if (!api.boss && !api.mine(t)) return api.notMine(t);
  if (api.boss && t.status === "review") setPose("open");
  api.open(id);
}
export const zavodIdle = () => { if (alive()) setPose("idle"); };
