// Библиотека Supabase лежит в самой программе (vendor/supabase.js, версия зафиксирована), а не грузится из интернета.
import { play, ROLES, PAIRS, SHOWN_PAIRS, WEAPONS, OUTFITS, classOf, TIERS, tierOf } from "./pixel.js?v=ab89f21";
import { zavodScene, zavodMount, zavodSync, zavodIdle } from "./zavod.js?v=ab89f21";
const { createClient } = window.supabase;
import { SUPABASE_URL, SUPABASE_KEY, LOGIN_DOMAIN, DRIVE_URL, DOWNLOAD_URL } from "./config.js?v=ab89f21";

// Вход и настройки храним в файле программы (nga-store.json): localStorage у Chromium иногда пропадает целиком.
// Старое значение из localStorage один раз переносим в файл. Без программы (запуск из браузера) работает как раньше.
const LS = window.nga?.store ? {
  getItem: (k) => { let v = nga.store.get(k); if (v == null && (v = localStorage.getItem(k)) != null) nga.store.set(k, v); return v; },
  setItem: (k, v) => { nga.store.set(k, String(v)); localStorage.setItem(k, v); },
  removeItem: (k) => { nga.store.set(k, null); localStorage.removeItem(k); },
} : localStorage;
const sb = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storage: LS } });
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
// Деньги: балансы и заработок в $, цена задачи в своей валюте (₽ / ₴ / $) с пересчётом по курсу.
const CUR = { RUB: "₽", UAH: "₴", USD: "$" };
const num = (n) => (Number(n) || 0).toLocaleString("ru-RU", { maximumFractionDigits: 2 });
const money = (n) => (Number(n) < 0 ? "−$" : "$") + num(Math.abs(Number(n) || 0));
const inUsd = (amount, cur) => (Number(amount) || 0) / (S.rates[cur] || 1);
const priceShort = (t) => (t.currency === "USD" ? money(t.price) : `${num(t.price)} ${CUR[t.currency] || "₽"}`);
const priceFull = (t) => priceShort(t) + (t.currency !== "USD" && Number(t.price) ? ` ≈ ${money(inUsd(t.price, t.currency))}` : "");
const rateLine = () => `курс: $1 = ${num(S.rates.RUB)} ₽ · ${num(S.rates.UAH)} ₴`;
const splitOf = (id) => S.split.filter((x) => x.task_id === id);
// участники задачи: исполнитель + все из делёжки (общая задача: сдать может любой, XP получает каждый)
const inTask = (t, uid) => t.assignee === uid || splitOf(t.id).some((x) => x.user_id === uid);
const crewOf = (t) => [...new Set([t.assignee, ...splitOf(t.id).map((x) => x.user_id)].filter(Boolean))].map((id) => S.people.get(id)).filter(Boolean);
// Задача с клиентом: доли по ролям (как role_pay в базе). Свободную задачу считаем так, будто её взял uid.
function rolePay(t, uid, sp = splitOf(t.id)) {
  const out = new Map(), add = (id, p, w) => { if (!id) return; const x = out.get(id) || { pct: 0, what: [] }; x.pct += p; x.what.push(w); out.set(id, x); };
  const c = S.clients.find((x) => x.id === t.client_id);
  if (c?.is_new) add(c.lead, 10, "привёл");
  if (sp.length) sp.forEach((x) => add(x.user_id, 30 * x.pct / 100, "сделал")); else add(t.assignee || uid, 30, "сделал");
  add(t.ad || [...S.people.values()].find((p) => p.role === "sensei")?.id, 30, "арт.дир");
  for (const [id, x] of out) if (S.people.get(id)?.squad) { x.pct += 10; x.what.push("спецотряд"); }
  return out;
}
const senseiName = () => [...S.people.values()].find((p) => p.role === "sensei")?.name || "Сенсей";
// доля человека в задаче: с клиентом — по ролям; без клиента — делёжка (или 100%) × личный процент
function cutPct(t, uid) {
  const p = S.people.get(uid), sp = splitOf(t.id);
  if (!p) return 100;
  if (t.client_id) return p.role === "sensei" ? 100 : rolePay(t, uid).get(uid)?.pct || 0;
  return (sp.length ? Number(sp.find((x) => x.user_id === uid)?.pct || 0) : 100) * Number(p.share ?? 100) / 100;
}
const priceIn = (t, v) => (t.currency === "USD" ? money(v) : `${num(Math.round(v))} ${CUR[t.currency] || "₽"}`);
// белым и крупно доля, серым полная цена (у сенсея и при 100% только цена)
function priceCut(t) {
  const who = t.assignee || S.me.id, pct = cutPct(t, who);
  if (!Number(t.price) || pct >= 100 || pct <= 0) return `<span class="money">${priceShort(t)}</span>`;
  return `<span class="money"><small>${priceShort(t)}</small>${priceIn(t, (t.price * pct) / 100)}</span>`;
}
const day = (d) => new Date(d).toLocaleDateString("ru-RU", { day: "numeric", month: "short" }).replace(".", "");
const time = (d) => new Date(d).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });

const DIFF = { 1: ["Лёгкая", 10], 2: ["Средняя", 25], 3: ["Сложная", 50] };
const STATUS = { open: "свободная", work: "в работе", review: "на проверке", done: "принято" };
const RANKS = ["Новобранец", "Ученик", "Подмастерье", "Боец", "Мастер кисти", "Ветеран", "Профи", "Легенда", "Миф"];
const CLIP = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M21 12.5 12.8 20.7a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4L16 8"/></svg>`;
const BELL = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/></svg>`;
const PLUS = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`;

const S = { me: null, people: new Map(), tasks: [], notes: [], ledger: [], fileCount: {}, rates: { USD: 1 }, split: [], chs: [], rounds: [], cdone: [], tiers: [],
  cfg: { classes: {}, economy: {}, looks: {} }, wops: [], wallet: { coins: 0, gems: 0 }, view: "board", tab: "all", period: "month", open: null, week: 0, day: null, fold: {}, ev: [], files: [], stars: 5, bell: false, uploading: "" };
const balanceOf = (id) => S.ledger.filter((l) => l.user_id === id).reduce((s, l) => s + Number(l.amount), 0);
const signed = (n) => `<span class="op ${n < 0 ? "minus" : "plus"}">${n < 0 ? "−" : "+"}$${num(Math.abs(n))}</span>`;
const size = (b) => !b ? "" : b > 1e9 ? (b / 1e9).toFixed(1) + " ГБ" : b > 1e6 ? (b / 1e6).toFixed(1) + " МБ" : Math.ceil(b / 1e3) + " КБ";
const localInput = (d) => { if (!d) return ""; const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };

// ---------- мелочи ----------
const isBoss = () => ["sensei", "admin"].includes(S.me?.role);
const nameOf = (p) => (p ? (p.role === "sensei" ? "Сенсей" : p.name) : "—");
const av = (p, size) => p ? `<span class="av a${p.color}"${size ? ` style="width:${size}px;height:${size}px;font-size:${Math.round(size * .42)}px"` : ""}>${esc(p.name[0]?.toUpperCase())}</span>` : "";
const layer = (id) => $("#" + id) || Object.assign(document.body.appendChild(document.createElement("div")), { id });
const close = (id) => { const el = $("#" + id); if (el) el.innerHTML = ""; };

// ---------- настройки (хранятся на этом компе) ----------
const ACCENTS = { amber: ["#e2a874", "#f6cfa3", "226,168,116"], mint: ["#7fd1a8", "#bdebd2", "127,209,168"], sky: ["#7ab8f0", "#bcdcfa", "122,184,240"],
  sakura: ["#f09ab8", "#f9cadb", "240,154,184"], violet: ["#a99bf0", "#d3cbfa", "169,155,240"], red: ["#f07a6e", "#f9b8b0", "240,122,110"] };
const MONO = ["#f2f2ef", "#ffffff", "242,242,239"];
const SET = { zoom: 100, accent: "amber", anim: true, notif: true, sound: true, ...JSON.parse(LS.getItem("nga-settings") || "{}") };
delete SET.grace; // Грейс выключить нельзя: старая настройка из 0.2.x стирается

// ---------- звуки: синтез на лету, мягкие и короткие ----------
let AC;
function tone(f, dur, { type = "sine", vol = 0.05, at = 0, to } = {}) {
  const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur + 0.02);
}
const SND = {
  tick: () => tone(1800, 0.04, { vol: 0.025, to: 1400 }),
  open: () => { tone(420, 0.12, { vol: 0.03, to: 660 }); tone(880, 0.08, { vol: 0.015, at: 0.05 }); },
  take: () => { tone(523, 0.12, { vol: 0.045 }); tone(784, 0.18, { vol: 0.04, at: 0.07 }); },
  send: () => { tone(600, 0.1, { vol: 0.04, to: 900 }); tone(1200, 0.16, { vol: 0.03, at: 0.08 }); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, { vol: 0.045, at: i * 0.07, type: "triangle" })),
  fix: () => { tone(330, 0.16, { vol: 0.05, type: "triangle", to: 260 }); tone(247, 0.22, { vol: 0.045, type: "triangle", at: 0.12 }); },
  ping: () => { tone(1320, 0.25, { vol: 0.035 }); tone(1760, 0.3, { vol: 0.025, at: 0.06 }); },
  coin: () => { tone(988, 0.08, { vol: 0.04, type: "square" }); tone(1319, 0.22, { vol: 0.035, type: "square", at: 0.07 }); },
};
const sfx = (k) => { if (!SET.sound) return; try { AC ||= new AudioContext(); SND[k](); } catch {} };
// свой цвет: HSV-палитра
const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (c) => "#" + c.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("");
function hsv2rgb(h, s, v) {
  const f = (n) => { const k = (n + h / 60) % 6; return 255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))); };
  return [f(5), f(3), f(1)];
}
function rgb2hsv([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b);
  const h = !d ? 0 : mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
  return [(h + 360) % 360, mx ? d / mx : 0, mx];
}
const accOf = (hex) => { const c = hex2rgb(hex); return [hex, rgb2hex(c.map((x) => x + (255 - x) * 0.45)), c.join(",")]; };
const accHex = () => SET.accent === "custom" ? SET.custom : (ACCENTS[SET.accent] || ACCENTS.amber)[0];
function applySettings() {
  LS.setItem("nga-settings", JSON.stringify(SET));
  // 08.12: интерфейс пока чёрно-белый, свой цвет акцента вернём, когда будем красить
  const [a, a2, rgb] = MONO, r = document.documentElement.style;
  r.setProperty("--acc", a); r.setProperty("--acc2", a2); r.setProperty("--acc-rgb", rgb);
  if (window.nga?.zoom) window.nga.zoom(SET.zoom / 100); else r.zoom = SET.zoom / 100;
}
const setZoom = (z) => { SET.zoom = Math.min(160, Math.max(70, z)); applySettings(); };
applySettings();
function settingsModal() {
  const w = layer("modal");
  const tog = (k) => `<span class="tog${SET[k] ? " on" : ""}" data-set="${k}"></span>`;
  const draw = () => {
    w.innerHTML = `<div class="modalw" data-m="bg"><div class="nt" style="width:480px"><h3>Настройки</h3><div class="set">
      <div class="row"><b>Масштаб интерфейса<small>Ещё Ctrl + / Ctrl − / Ctrl 0</small></b><div class="zoom"><div class="btn" data-z="-10">−</div><span>${SET.zoom}%</span><div class="btn" data-z="10">+</div></div></div>
      <div class="row"><b>Цвет акцента</b>${Object.entries(ACCENTS).map(([k, [c]]) => `<span class="sw-c${SET.accent === k ? " on" : ""}" data-accent="${k}" style="background:${c}"></span>`).join("")}
        <span class="sw-c sw-rgb${SET.accent === "custom" ? " on" : ""}" data-accent="custom" title="Свой цвет"${SET.accent === "custom" ? ` style="--c:${SET.custom}"` : ""}></span></div>
      ${SET.accent === "custom" ? `<div class="picker"><div class="sv" id="pk-sv"><i id="pk-dot"></i></div><div class="hue" id="pk-hue"><i id="pk-hd"></i></div>
        <div class="pk-ft"><span class="pk-prev" id="pk-prev"></span><input class="inp" id="pk-hex" maxlength="7" spellcheck="false"><span class="hint">Тяни по квадрату и полоске</span></div></div>` : ""}
      <div class="row"><b>Анимации<small>Взял задачу, сдал, приняли, деньги пришли</small></b>${tog("anim")}</div>
      <div class="row"><b>Звуки<small>Тихие щелчки, сдача, приёмка, алармы</small></b>${tog("sound")}</div>
      <div class="row"><b>Уведомления Windows<small>Когда окно программы свёрнуто или не в фокусе</small></b>${tog("notif")}</div>
    </div><div class="ntf"><span class="sp"></span><div class="btn go" data-m="ok">Готово</div></div></div></div>`;
  };
  // палитра: квадрат насыщенность/яркость + полоска тона, цвет меняется на лету
  const hsv = rgb2hsv(hex2rgb(SET.custom || "#e2a874"));
  const paint = (fromInput) => {
    if (!$("#pk-sv")) return;
    const hex = rgb2hex(hsv2rgb(...hsv));
    $("#pk-sv").style.background = `linear-gradient(transparent,#000),linear-gradient(90deg,#fff,hsl(${hsv[0]},100%,50%))`;
    Object.assign($("#pk-dot").style, { left: hsv[1] * 100 + "%", top: (1 - hsv[2]) * 100 + "%", background: hex });
    Object.assign($("#pk-hd").style, { left: (hsv[0] / 360) * 100 + "%", background: `hsl(${hsv[0]},100%,50%)` });
    $("#pk-prev").style.background = hex;
    if (!fromInput) $("#pk-hex").value = hex;
    SET.custom = hex; applySettings();
    $(".sw-rgb")?.style.setProperty("--c", hex);
  };
  const drag = (el, fn) => el && (el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    const go = (ev) => { const b = el.getBoundingClientRect(); fn(Math.min(1, Math.max(0, (ev.clientX - b.left) / b.width)), Math.min(1, Math.max(0, (ev.clientY - b.top) / b.height))); paint(); };
    go(e); el.onpointermove = go; el.onpointerup = () => { el.onpointermove = null; w.dragEnd = Date.now(); };
  });
  const wire = () => {
    drag($("#pk-sv"), (x, y) => { hsv[1] = x; hsv[2] = 1 - y; });
    drag($("#pk-hue"), (x) => { hsv[0] = x * 359.9; });
    if ($("#pk-hex")) $("#pk-hex").oninput = (e) => { const v = e.target.value.trim(); if (/^#?[0-9a-f]{6}$/i.test(v)) { hsv.splice(0, 3, ...rgb2hsv(hex2rgb(v[0] === "#" ? v : "#" + v))); paint(true); } };
    paint();
  };
  draw(); wire();
  w.onclick = (e) => {
    if (Date.now() - (w.dragEnd || 0) < 80) return; // отпустил мышь после перетаскивания — это не клик
    const el = e.target.closest("[data-m],[data-set],[data-z],[data-accent]");
    if (!el) return;
    if (el.dataset.m) { if (el.dataset.m !== "bg" || e.target === el) w.innerHTML = ""; return; }
    if (el.dataset.set) SET[el.dataset.set] = !SET[el.dataset.set];
    if (el.dataset.accent) { if (el.dataset.accent === "custom") { SET.custom ||= accHex(); hsv.splice(0, 3, ...rgb2hsv(hex2rgb(SET.custom))); } SET.accent = el.dataset.accent; }
    if (el.dataset.z) setZoom(SET.zoom + Number(el.dataset.z)); else applySettings();
    draw(); wire();
  };
}

function toast(msg, bad) {
  const el = layer("toastw");
  el.innerHTML = `<div class="toast${bad ? " bad" : ""}">${esc(msg)}</div>`;
  clearTimeout(toast.t); toast.t = setTimeout(() => (el.innerHTML = ""), 3500);
}
const errText = (e) => (e?.message || String(e)).replace(/^.*?exception:\s*/i, "");

async function rpc(fn, args) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) { toast(errText(error), true); throw error; }
  return data;
}

const chXp = (id, from = new Date(0)) => S.cdone.filter((d) => d.user_id === id && d.status === "done" && new Date(d.decided_at) >= from).reduce((s, d) => s + (d.xp || 0), 0);
function xpOf(id) { return S.tasks.filter((t) => inTask(t, id) && t.status === "done").reduce((s, t) => s + (t.xp || 0), 0) + chXp(id); }
function level(xp) {
  const l = Math.floor(Math.sqrt(xp / 15)) + 1, lo = 15 * (l - 1) ** 2, hi = 15 * l ** 2;
  return { l, p: (xp - lo) / (hi - lo), rank: RANKS[Math.min(l - 1, RANKS.length - 1)] };
}
function calcXp(t, stars) {
  const q = [0.6, 0.75, 0.9, 1.05, 1.2][stars - 1];
  let k = 1;
  if (t.deadline && t.submitted_at) {
    const d = new Date(t.submitted_at) - new Date(t.deadline);
    if (d <= -864e5) k = 1.1; else if (d > 0) k = Math.max(0.5, 1 - 0.2 * Math.ceil(d / 864e5));
  }
  const r = t.rounds === 0 ? 1.2 : t.rounds === 1 ? 0.9 : t.rounds === 2 ? 0.8 : 0.7;
  return { xp: Math.round(DIFF[t.difficulty][1] * q * k * r), q, k, r };
}
function deadline(t) {
  if (t.status === "done") return ["", t.accepted_at ? day(t.accepted_at) : ""];
  if (!t.deadline) return ["", "без срока"];
  const d = new Date(t.deadline), ms = d - Date.now();
  if (ms < 0) { const days = Math.ceil(-ms / 864e5); return ["late", `просрочка ${days} д`]; }
  if (ms < 864e5) {
    const today = d.toDateString() === new Date().toDateString();
    return ["soon", `${today ? "сегодня" : "завтра"} ${time(d)}`];
  }
  return ["", "до " + day(d)];
}

// ---------- данные ----------
async function loadAll() {
  const uid = (await sb.auth.getUser()).data.user?.id;
  const [p, t, n, l, f, r, sp, ch, ro, cd, bt, cf, wo, wa, cl] = await Promise.all([
    sb.from("profiles").select("*").order("created_at"),
    sb.from("tasks").select("*").order("created_at", { ascending: false }),
    sb.from("notifications").select("*").order("created_at", { ascending: false }).limit(40),
    sb.from("ledger").select("*").order("created_at", { ascending: false }),
    sb.from("files").select("task_id"),
    sb.from("fx_rates").select("*"),
    sb.from("task_split").select("*"),
    sb.from("challenges").select("*").order("created_at"),
    sb.from("challenge_rounds").select("*").gt("ends", new Date(Date.now() - 62 * 864e5).toISOString()),
    sb.from("challenge_done").select("*"),
    sb.from("bonus_tiers").select("*").order("xp"),
    sb.from("app_settings").select("*"),
    sb.from("wallet_ops").select("*").order("created_at", { ascending: false }),
    sb.rpc("wallet_of", { p_user: uid }),
    sb.from("clients").select("*").order("name"),
  ]);
  S.people = new Map((p.data || []).map((x) => [x.id, x]));
  S.me = S.people.get(uid) || null;
  S.tasks = t.data || [];
  S.notes = n.data || [];
  S.ledger = l.data || [];
  S.rates = { USD: 1, ...Object.fromEntries((r.data || []).map((x) => [x.currency, Number(x.per_usd)])) };
  S.split = sp.data || [];
  S.clients = cl.data || [];
  S.chs = ch.data || []; S.rounds = ro.data || []; S.cdone = cd.data || []; S.tiers = bt.data || [];
  S.cfg = { classes: {}, economy: {}, looks: {}, ...Object.fromEntries((cf.data || []).map((x) => [x.key, x.value])) };
  S.wops = wo.data || [];
  S.wallet = (Array.isArray(wa.data) ? wa.data[0] : wa.data) || { coins: 0, gems: 0 };
  S.fileCount = {};
  for (const x of f.data || []) S.fileCount[x.task_id] = (S.fileCount[x.task_id] || 0) + 1;
}
async function loadSheet() {
  const [e, f] = await Promise.all([
    sb.from("task_events").select("*").eq("task_id", S.open).order("created_at"),
    sb.from("files").select("*").eq("task_id", S.open).order("created_at"),
  ]);
  S.ev = e.data || []; S.files = f.data || [];
}
async function refresh() {
  await loadAll();
  if (S.open) await loadSheet();
  render();
}

// живой синк: любое изменение в базе → перечитать и перерисовать
function live() {
  let timer;
  sb.channel("nga").on("postgres_changes", { event: "*", schema: "public" }, (p) => {
    if (p.table === "notifications" && p.eventType === "INSERT" && p.new.user_id === S.me?.id) pop(p.new);
    clearTimeout(timer); timer = setTimeout(refresh, 250);
  }).subscribe();
}

// ---------- отрисовка ----------
function render() {
  if (!S.me) return;
  renderSide();
  const m = $("#main");
  // ячейка прайса, в которой сейчас печатают, переживает живой синк (значение и курсор)
  const fo = document.activeElement?.dataset?.pr !== undefined ? document.activeElement : null, keep = fo && [fo.dataset.pr, fo.value, fo.selectionStart];
  const top = m.querySelector(".price")?.scrollTop; // и прокрутка прайса тоже, чтобы после сохранения не кидало вверх
  // Завод: сцена живёт между перерисовками (иначе анимации обрываются живым синком), обновляем только списки
  if (S.view === "zavod" && m.querySelector("#zv")) { zavodSync(zvApi(), zvTasks()); renderSheet(); renderBell(); return; }
  m.innerHTML = subsHtml() + (S.view === "zavod" ? zavodHtml() : S.view === "price" ? priceHtml() : S.view === "clients" ? clientsHtml() : S.view === "rating" ? ratingHtml() : S.view === "team" ? teamHtml() : S.view === "quests" ? questsHtml() : S.view === "profile" ? profileHtml() : S.view === "admin" && S.me.role === "sensei" ? adminHtml() : S.view === "shop" ? shopHtml() : boardHtml());
  m.querySelectorAll("canvas[data-pers]").forEach((c) => play(c, { ...persOpts(S.people.get(c.dataset.pers)), ...gearOpts(c.dataset.item), loop: c.dataset.mode ? 2400 : 0 }, c.dataset.mode || "idle"));
  if (S.view === "zavod") zavodMount(zvApi(), zvTasks());
  if (top && m.querySelector(".price")) m.querySelector(".price").scrollTop = top;
  if (keep) { const i = m.querySelector(`[data-pr="${keep[0]}"]`); if (i) { i.value = keep[1]; i.focus({ preventScroll: true }); i.setSelectionRange(keep[2], keep[2]); } }
  renderSheet();
  renderBell();
  const unread = S.notes.filter((n) => !n.read).length;
  document.title = (unread ? `(${unread}) ` : "") + "NGA Team";
}

// разделы в шапке: группа = пункт меню, внутри вкладки (Команда: люди + рейтинг, Справочник: прайс + клиенты)
const NAV = [["Задачи", ["board"], "nmine"], ["Завод", ["zavod"], "nzv"], ["Вызовы", ["quests"], "nq"], ["Команда", ["team", "rating"]], ["Справочник", ["price", "clients"]]];
const VNAME = { team: "Люди", rating: "Рейтинг и деньги", price: "Прайс", clients: "Клиенты" };
const hiddenViews = () => (S.me.role === "sensei" ? [] : S.cfg.menus?.[S.me.id] || []);
function subsHtml() {
  const g = NAV.find((x) => x[1].includes(S.view)), vis = g ? g[1].filter((v) => !hiddenViews().includes(v)) : [];
  return vis.length > 1 ? `<div class="subs">${vis.map((v) => `<span data-v="${v}" class="${v === S.view ? "on" : ""}">${VNAME[v]}</span>`).join("")}</div>` : "";
}
// что Грейс говорит: настроение + одна фраза-сводка
function graceSay() {
  const me = S.me, sensei = me.role === "sensei";
  const mineActive = S.tasks.filter((t) => inTask(t, me.id) && t.status === "work");
  const toReview = S.tasks.filter((t) => t.status === "review" && (sensei || t.created_by === me.id));
  const late = mineActive.filter((t) => t.deadline && new Date(t.deadline) < Date.now());
  if (sensei) return toReview.length ? ["focus", `${toReview.length} на проверке. Глянь и поставь оценку.`] : ["happy", "Раздай задачи, шеф."];
  if (late.length) return ["shocked", `Просрочка по «${late[0].title}». Жми!`];
  if (toReview.length && isBoss()) return ["focus", `${toReview.length} ждут твоей проверки.`];
  if (mineActive.length) return ["focus", `В работе ${mineActive.length}. Держим темп.`];
  return ["hi", "Погнали работать."];
}
function renderSide() {
  const me = S.me, sensei = me.role === "sensei";
  const mineActive = S.tasks.filter((t) => inTask(t, me.id) && t.status === "work");
  const toReview = S.tasks.filter((t) => t.status === "review" && (sensei || t.created_by === me.id));
  const L = level(xpOf(me.id));
  const cnt = {
    nmine: mineActive.length || (sensei && toReview.length) || "",
    nzv: zvTasks().filter((t) => (isBoss() && t.status === "review") || (inTask(t, me.id) && t.status === "work")).length || "",
    nq: (isBoss() ? S.cdone.filter((d) => d.status === "review" && (sensei || d.user_id !== me.id)).length : 0)
      || (curRounds().filter((r) => !S.cdone.some((d) => d.round_id === r.id && d.user_id === me.id)).length) || "",
  };
  const hidden = hiddenViews();
  if (hidden.includes(S.view)) S.view = MENU.find(([v]) => !hidden.includes(v))?.[0] || "profile";
  $("#nav").innerHTML = NAV.map(([nm, views, n]) => {
    const vis = views.filter((v) => !hidden.includes(v));
    return vis.length ? `<a data-v="${vis[0]}" class="${views.includes(S.view) ? "on" : ""}${n && cnt[n] ? " dot" : ""}">${nm}</a>` : "";
  }).join("");
  const unread = S.notes.filter((n) => !n.read).length;
  $("#meav").innerHTML = av(me, 40);
  $("#medot").hidden = !unread;
  $("#nbell").textContent = unread ? `${unread} новых` : "";
  $("#nav-admin").hidden = !sensei;
  $("#who").innerHTML = `<b>${esc(me.name)}</b><span>${sensei ? "Сенсей" : me.role === "admin" ? "Админ · " + L.rank : L.rank} · ур. ${L.l}</span><div class="lvlbar"><i style="width:${Math.max(2, L.p * 100)}%"></i></div>`;
  const m0 = new Date(); m0.setDate(1); m0.setHours(0, 0, 0, 0);
  const month = S.ledger.filter((l) => l.user_id === me.id && Number(l.amount) > 0 && (l.task_id || /^Премия/.test(l.comment)) && new Date(l.created_at) >= m0).reduce((x, l) => x + Number(l.amount), 0);
  $("#topbar").innerHTML = `<div data-v="shop"><span>за ${new Date().toLocaleString("ru-RU", { month: "long" })}</span><b>${money(month)}</b></div>
      <div data-v="shop"><span>баланс</span><b>${money(balanceOf(me.id))}</b></div>
      <div data-v="shop"><span>монеты</span><b>${num(S.wallet.coins)}</b></div>
      <div data-v="shop"><span>кристаллы</span><b>${num(S.wallet.gems)}</b></div>`;
  $("#mename").textContent = `${me.login} · ${{ sensei: "сенсей", admin: "админ", worker: "исполнитель" }[me.role]}`;
}

function card(t) {
  const a = S.people.get(t.assignee);
  const [cls, txt] = deadline(t);
  const fresh = S.notes.some((n) => !n.read && n.task_id === t.id);
  const meta = t.status === "done"
    ? `<span class="stars">${"★".repeat(t.stars)}<i>${"★".repeat(5 - t.stars)}</i></span><span class="sp"></span><span class="xp">+${t.xp} XP</span>`
    : `<span class="pill">${DIFF[t.difficulty][0]}</span><span class="xp">+${DIFF[t.difficulty][1]} XP</span><span class="sp"></span>${priceCut(t)}`;
  const files = S.fileCount[t.id];
  const extra = t.status === "done" ? `<span>${priceShort(t)}</span>`
    : (files ? `<span>${CLIP}${files}</span>` : "") + (t.rounds ? `<span style="color:var(--red)">правок: ${t.rounds}</span>` : "");
  const who = a ? crewOf(t).map((p) => av(p)).join("") : `<span>Кто возьмёт?</span>`;
  const look = t.status === "done" ? "done" : t.status === "review" ? "ready" : cls === "late" ? "over" : cls === "soon" ? "focus" : "";
  const stamp = t.status === "done" ? `<div class="stamp">Completed<i>${"★".repeat(t.stars || 0)}</i></div>` : "";
  return `<div class="t ${look}" data-t="${t.id}">${stamp}<div class="cl">${esc(t.client)}</div>
    <div class="tt${fresh ? " fresh" : ""}">${esc(t.title)}</div><div class="meta">${meta}</div>
    <div class="ft">${who}${extra}<span style="margin-left:auto" class="dl ${cls}">${txt}</span></div></div>`;
}

// Задачи (08.12, минимал): одно яркое пятно = твоя задача, рядом что ждёт тебя, остальное свёрнуто строками
const FOLD = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>`;
const DIR = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>`;
const HIST = []; // откуда пришли: Esc возвращает назад
const BF = JSON.parse(LS.getItem("nga-bfold") || "{}");
function boardHtml() {
  const me = S.me, boss = isBoss(), sensei = me.role === "sensei", now = Date.now();
  const byDl = (a, b) => (a.deadline ? +new Date(a.deadline) : Infinity) - (b.deadline ? +new Date(b.deadline) : Infinity);
  const late = (t) => t.status === "work" && t.deadline && new Date(t.deadline) < now;
  const mine = S.tasks.filter((t) => t.status === "work" && inTask(t, me.id)).sort(byDl);
  const review = S.tasks.filter((t) => t.status === "review" && (boss ? sensei || t.created_by === me.id : inTask(t, me.id)));
  const hot = boss ? S.tasks.filter((t) => late(t) && !inTask(t, me.id)) : [];
  const shown = new Set([...mine, ...review, ...hot].map((t) => t.id));
  const team = S.tasks.filter((t) => t.status === "work" && !shown.has(t.id)).sort(byDl);
  const free = S.tasks.filter((t) => t.status === "open").sort(byDl);
  const done = S.tasks.filter((t) => t.status === "done").sort((a, b) => new Date(b.accepted_at) - new Date(a.accepted_at)).slice(0, 15);
  const [mood, say] = graceSay();
  const crew = (t) => crewOf(t).map((p) => av(p, 34)).join("") || `<span class="av b-nobody">?</span>`;
  const left = (t) => { if (!t.deadline || !t.created_at) return 0; const a = +new Date(t.created_at), z = +new Date(t.deadline); return Math.min(100, Math.max(3, ((now - a) / (z - a)) * 100)); };
  const big = (t) => { const [cls, txt] = deadline(t);
    return `<div class="b-now" data-t="${t.id}"><div class="b-bar"><i style="width:${left(t)}%"></i></div><small>${esc(t.client || "")}</small><h2>${esc(t.title)}</h2>
      <div class="b-dl ${cls}">${cls === "late" ? "просрочка" : "сдать"}<b>${txt.replace(/^просрочка /, "")}</b></div>
      <div class="b-act">${DRIVE_URL ? `<span class="b-ib" data-drive="${t.id}" title="Папка задачи на Диске">${DIR}</span>` : ""}<span class="b-go">Сдать</span></div></div>`; };
  const row = (t, right) => { const [cls, txt] = deadline(t);
    return `<div class="b-row" data-t="${t.id}"><span class="b-crew">${crew(t)}</span><div class="b-rt"><b>${esc(t.title)}</b><span>${esc(t.client || "")}${t.client ? " · " : ""}<em class="${cls}">${txt}</em></span></div>${right ?? `<span class="b-hv">${Number(t.price) ? priceShort(t) : ""}</span>`}</div>`; };
  const fold = (k, nm, list) => list.length ? `<div class="b-f${BF[k] ? " o" : ""}" data-bf="${k}"><b>${nm}</b><span class="c">${list.length}</span>
      <span class="b-faces">${[...new Set(list.flatMap((t) => crewOf(t)))].slice(0, 5).map((p) => av(p, 24)).join("")}</span><i>${FOLD}</i></div>
      ${BF[k] ? `<div class="b-fo">${list.map((t) => row(t)).join("")}</div>` : ""}` : "";
  const waitRows = [...review.map((t) => row(t, `<span class="b-r">${boss ? "оценить →" : "на проверке"}</span>`)), ...hot.map((t) => row(t, `<span class="b-hot">горит</span>`))].join("");
  const nowCol = mine.length
    ? big(mine[0]) + mine.slice(1).map((t) => row(t)).join("")
    : `<div class="b-empty">Сейчас ничего нет<small>${free.length ? "Загляни в свободные ниже" : "Можно выдохнуть"}</small></div>`;
  const showNow = mine.length || !boss;
  return `<div class="b-wrap"><div class="b-hero"><div><h1>Задачи</h1><div class="b-sum"><span class="b-gm"><img src="grace/${mood}.png" alt=""></span>${esc(say)}</div></div>
      ${boss ? `<div class="b-new" id="newtask">${PLUS}Новая задача</div>` : ""}</div>
    <div class="b-grid${showNow ? "" : " one"}">
      ${showNow ? `<div><div class="b-lab">Сейчас</div>${nowCol}</div>` : ""}
      <div><div class="b-lab">${boss ? "Ждут тебя" : "Ты сдал"}</div><div class="b-wait">${waitRows || `<div class="b-quiet">${boss ? "Ничего не ждёт" : "Пока ничего"}</div>`}</div></div>
    </div>
    <div class="b-folds">${fold("team", boss ? "В работе у команды" : "В работе у других", team)}${fold("free", "Свободные", free)}${fold("done", "Принято", done)}</div></div>`;
}

// ---------- завод: посылки по видео и продвижению (обычные задачи с пометкой zavod) ----------
const zvTasks = () => S.tasks.filter((t) => t.zavod);
const zvGuys = () => [...S.people.values()].filter((p) => p.role !== "sensei");
// две страницы: «Склад» (общая полка, видят все) и «Приёмка» (вернувшиеся коробки, только Сенсей и админы)
const zvApi = () => ({
  boss: isBoss(), open: openTask, task: (id) => S.tasks.find((t) => t.id === id),
  mine: (t) => inTask(t, S.me.id),
  crew: (t) => crewOf(t).map((p) => p.name),
  dl: deadline, xp: (t) => DIFF[t.difficulty]?.[1] || 0, drive: !!DRIVE_URL,
  me: (() => { const L = level(xpOf(S.me.id)); return `ур <b>${L.l}</b> &nbsp;·&nbsp; монеты <b>${num(S.wallet.coins)}</b> &nbsp;·&nbsp; кристаллы <b>${num(S.wallet.gems)}</b>`; })(),
  notMine: (t) => toast(`Это коробка: ${crewOf(t).map((p) => p.name).join(" и ")}. Открыть могут только они`),
});
const zavodHtml = () => zavodScene(zvApi(), zvTasks());
function zavodSend() {
  const pick = { who: new Set(), diff: 2, cat: "Моушен" };
  const w = layer("modal");
  const draw = (v = {}) => {
    w.innerHTML = `<div class="modalw" data-m="bg"><div class="nt">
      <h3>Новая посылка</h3>
      <div class="fld"><span class="cap">Что собрать</span><input class="inp" id="zs-title" placeholder="Рилс по рефу: бэкстейдж съёмки" value="${esc(v.title || "")}"></div>
      <div class="fld"><span class="cap">ТЗ и ссылка на видео-реф</span><textarea class="inp" id="zs-brief" style="height:84px;line-height:1.5" placeholder="https://… вот такое видео, сделать похожее про нас: длина, музыка, текст">${esc(v.brief || "")}</textarea></div>
      <div class="fld"><span class="cap">Раздел на Диске · видос ляжет в «раздел / ${new Date().getFullYear()} / ${String(new Date().getMonth() + 1).padStart(2, "0")} — ${MONTHS[new Date().getMonth()]} / посылка»</span>
        <input class="inp" id="zs-cat" list="dcats" value="${esc(v.cat ?? pick.cat)}" placeholder="Моушен">${catList()}</div>
      <div class="fld"><span class="cap">Кому · можно нескольких, тогда это общая посылка</span><div class="who2">
        ${zvGuys().map((p) => `<span class="chip${pick.who.has(p.id) ? " on" : ""}" data-zw="${p.id}">${av(p)}${p.id === S.me.id ? "Себе" : esc(p.name)}</span>`).join("")}</div></div>
      <div class="three" style="grid-template-columns:1fr 1fr">
        <div class="fld"><span class="cap">Сложность</span><div class="seg">${[1, 2, 3].map((d) => `<span data-zd="${d}" class="${pick.diff === d ? "on" : ""}">${DIFF[d][0]} · ${DIFF[d][1]} XP</span>`).join("")}</div></div>
        <div class="fld"><span class="cap">Срок</span><input class="inp" id="zs-dl" type="datetime-local" value="${esc(v.dl || "")}"></div>
      </div>
      <div class="hint">Без денег: за посылку капают XP, монеты и кристаллы${pick.who.size > 1 ? ", каждому из получателей полностью" : ""}.</div>
      <div class="err" id="zs-err"></div>
      <div class="ntf"><span class="sp"></span><div class="btn" data-m="cancel">Отмена</div><div class="btn go" data-m="save">Отправить на склад</div></div>
    </div></div>`;
  };
  const vals = () => ["title", "brief", "dl", "cat"].reduce((o, k) => ((o[k] = $("#zs-" + k)?.value ?? ""), o), {});
  draw(); $("#zs-title").focus();
  w.onclick = async (e) => {
    const el = e.target.closest("[data-zw],[data-zd],[data-m]");
    if (!el) return;
    if (el.dataset.m === "bg" && e.target !== el) return;
    if (el.dataset.m === "cancel" || el.dataset.m === "bg") return (w.innerHTML = "");
    if (el.dataset.zw || el.dataset.zd) {
      const v = vals();
      if (el.dataset.zw) pick.who.has(el.dataset.zw) ? pick.who.delete(el.dataset.zw) : pick.who.add(el.dataset.zw);
      if (el.dataset.zd) pick.diff = +el.dataset.zd;
      return draw(v);
    }
    if (el.dataset.m === "save") {
      const v = vals();
      if (!v.title.trim()) return ($("#zs-err").textContent = "Впиши, что собрать");
      if (!pick.who.size) return ($("#zs-err").textContent = "Выбери, кому посылка");
      if (!v.cat.trim()) return ($("#zs-err").textContent = "Впиши раздел на Диске, например Моушен");
      el.classList.add("off");
      try {
        // общая посылка: первый получатель = исполнитель, все вместе в делёжке поровну (остаток копейки последнему)
        const who = [...pick.who], eq = Math.floor(10000 / who.length) / 100;
        const split = who.length > 1 ? who.map((user_id, i) => ({ user_id, pct: i < who.length - 1 ? eq : Math.round((100 - eq * (who.length - 1)) * 100) / 100 })) : [];
        const id = await rpc("create_task", { p_title: v.title, p_client: "Завод", p_brief: v.brief, p_difficulty: pick.diff,
          p_price: 0, p_currency: "USD", p_deadline: v.dl ? new Date(v.dl).toISOString() : null, p_assignee: who[0], p_split: split });
        await rpc("set_task_drive", { p_task: id, p_cat: v.cat.trim() });
        await rpc("set_task_zavod", { p_task: id, p_on: true });
        w.innerHTML = ""; sfx("send"); toast("Посылка уехала на склад"); await refresh();
      } catch { el.classList.remove("off"); }
    }
  };
}

// ---------- календарь: лента недели, день с историей, месяц ----------
const CAL = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>`;
const ymd = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const monday = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
function dayEvents(key, list) {
  const ev = [], who = (t) => (t.assignee ? " · " + nameOf(S.people.get(t.assignee)) : "");
  for (const t of list) {
    if (t.deadline && t.status !== "done" && ymd(t.deadline) === key) ev.push(["dl", t.deadline, t.id, `Дедлайн «${t.title}»${who(t)}`]);
    if (ymd(t.created_at) === key) ev.push(["new", t.created_at, t.id, `Новая задача «${t.title}»`]);
    if (t.submitted_at && ymd(t.submitted_at) === key) ev.push(["sub", t.submitted_at, t.id, `Сдана «${t.title}»${who(t)}`]);
    if (t.accepted_at && ymd(t.accepted_at) === key) ev.push(["ok", t.accepted_at, t.id, `Принята ${"★".repeat(t.stars || 0)} «${t.title}»${who(t)} · +${t.xp} XP`]);
  }
  for (const d of S.cdone) if (d.status === "done" && d.decided_at && ymd(d.decided_at) === key) {
    const r = S.rounds.find((x) => x.id === d.round_id), c = r && S.chs.find((x) => x.id === r.challenge_id);
    ev.push(["chl", d.decided_at, null, `Вызов «${c?.title || "…"}» · ${nameOf(S.people.get(d.user_id))} · +${d.xp} XP`]);
  }
  return ev.sort((a, b) => new Date(a[1]) - new Date(b[1]));
}
function weekHtml(list) {
  const mon = monday(Date.now()); mon.setDate(mon.getDate() + S.week * 7);
  const today = ymd(Date.now());
  const cell = (i) => {
    const d = new Date(mon); d.setDate(mon.getDate() + i);
    const k = ymd(d), ev = dayEvents(k, list);
    const dots = [...ev.filter((e) => e[0] === "dl"), ...ev.filter((e) => e[0] === "ok")].slice(0, 3).map((e) => `<u class="${e[0]}"></u>`).join("");
    return `<div class="wd${k === today ? " today" : ""}${k === S.day ? " on" : ""}" data-day="${k}"><span class="cap">${d.toLocaleDateString("ru-RU", { weekday: "short" })}</span><b>${d.getDate()}</b><i>${dots}</i></div>`;
  };
  const month = mon.toLocaleDateString("ru-RU", { month: "long" });
  return `<div class="week"><span class="wk-nav" data-wk="-1">‹</span>${[0, 1, 2, 3, 4, 5, 6].map(cell).join("")}<span class="wk-nav" data-wk="1">›</span>
      <div class="btn wk-cal" data-cal="1">${CAL}${month}</div></div>${S.day ? dayHtml(list) : ""}`;
}
function dayHtml(list) {
  const ev = dayEvents(S.day, list), d = new Date(S.day + "T12:00");
  return `<div class="dayp"><div class="dp-h"><b>${d.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" })}</b><span class="sp"></span><span class="x" data-day="${S.day}">✕</span></div>
    ${ev.map(([k, at, id, txt]) => `<div class="dp-r"${id ? ` data-t="${id}"` : ""}><span class="tm">${time(at)}</span><u class="${k}"></u><span class="t2">${esc(txt)}</span></div>`).join("") || `<div class="empty">В этот день пусто</div>`}</div>`;
}
function calModal() {
  const w = layer("modal"), m = new Date(S.day ? S.day + "T12:00" : Date.now()); m.setDate(1);
  const draw = () => {
    const first = monday(m), today = ymd(Date.now());
    const rows = Math.ceil(((m.getDay() + 6) % 7 + new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate()) / 7);
    const cells = Array.from({ length: rows * 7 }, (_, i) => { const d = new Date(first); d.setDate(first.getDate() + i); return d; });
    w.innerHTML = `<div class="modalw" data-m="bg"><div class="nt cal" style="width:380px"><div class="cal-h"><span class="wk-nav" data-mm="-1">‹</span><b>${m.toLocaleDateString("ru-RU", { month: "long", year: "numeric" }).replace(" г.", "")}</b><span class="wk-nav" data-mm="1">›</span></div>
      <div class="cal-g">${["пн", "вт", "ср", "чт", "пт", "сб", "вс"].map((x) => `<span class="cap">${x}</span>`).join("")}${cells.map((d) => {
        const k = ymd(d), ev = dayEvents(k, S.tasks);
        return `<span class="cd${d.getMonth() !== m.getMonth() ? " out" : ""}${k === today ? " today" : ""}${k === S.day ? " on" : ""}" data-cd="${k}">${d.getDate()}${ev.length ? `<u class="${ev.some((e) => e[0] === "dl") ? "dl" : "ok"}"></u>` : ""}</span>`;
      }).join("")}</div>
      <div class="ntf"><div class="btn" data-cd="${today}">Сегодня</div><span class="sp"></span><div class="btn" data-m="x">Закрыть</div></div></div></div>`;
  };
  draw();
  w.onclick = (e) => {
    const el = e.target.closest("[data-mm],[data-cd],[data-m]");
    if (!el) return;
    if (el.dataset.m) { if (el.dataset.m !== "bg" || e.target === el) w.innerHTML = ""; return; }
    if (el.dataset.mm) { m.setMonth(m.getMonth() + Number(el.dataset.mm)); return draw(); }
    S.day = el.dataset.cd; S.week = Math.round((monday(S.day + "T12:00") - monday(Date.now())) / (7 * 864e5));
    w.innerHTML = ""; render();
  };
}

// ---------- рейтинг и деньги ----------
function periodStart() {
  const d = new Date();
  if (S.period === "week") return new Date(d - 7 * 864e5);
  if (S.period === "month") return new Date(d.getFullYear(), d.getMonth(), 1);
  return new Date(0);
}
function stats(id) {
  const from = periodStart();
  const done = S.tasks.filter((t) => inTask(t, id) && t.status === "done" && new Date(t.accepted_at) >= from);
  const n = done.length;
  return {
    xp: done.reduce((s, t) => s + t.xp, 0) + chXp(id, from),
    onTime: n ? Math.round((100 * done.filter((t) => !t.deadline || new Date(t.submitted_at) <= new Date(t.deadline)).length) / n) : null,
    stars: n ? (done.reduce((s, t) => s + t.stars, 0) / n).toFixed(1) : null,
    earned: S.ledger.filter((l) => l.user_id === id && l.task_id && new Date(l.created_at) >= from).reduce((s, l) => s + Number(l.amount), 0),
  };
}
function moves(list) {
  return list.map((l) => {
    const p = S.people.get(l.user_id);
    const from = l.task_id ? "задача" : nameOf(S.people.get(l.author));
    const orig = l.orig_currency && l.orig_currency !== "USD" ? ` · ${num(l.orig_amount)} ${CUR[l.orig_currency]}` : "";
    return `<div class="pay">${av(p, 20)}<span class="t2">${esc(l.comment || "без комментария")}</span><span class="from">${esc(from + orig)}</span>${signed(Number(l.amount))}</div>`;
  }).join("") || `<div class="empty">Движений пока нет</div>`;
}
function ratingHtml() {
  const month = new Date().toLocaleString("ru-RU", { month: "long" });
  const label = { week: "за неделю", month: `за ${month}`, all: "за всё время" }[S.period];
  const rows = [...S.people.values()]
    .map((p) => ({ p, s: stats(p.id), L: level(xpOf(p.id)) }))
    .sort((a, b) => b.s.xp - a.s.xp || b.L.l - a.L.l);
  const me = S.me, sensei = me.role === "sensei";
  const wallet = sensei
    ? `<div class="wbox"><img src="grace/happy.png" alt=""><div class="cap">Балансы команды</div><div class="big">${money(S.ledger.reduce((s, l) => s + Number(l.amount), 0))}</div>
        <div style="font-size:12px;color:var(--dim);margin-top:4px">всего причитается команде · ${rateLine()}</div></div>
       <div class="pays"><div class="cap" style="margin-bottom:4px">Последние движения</div>${moves(S.ledger.slice(0, 12))}</div>`
    : `<div class="wbox"><img src="grace/happy.png" alt=""><div class="cap">Мой баланс · ${esc(me.name)}</div><div class="big">${money(balanceOf(me.id))}</div>
        <div style="font-size:12px;color:var(--dim);margin-top:4px">столько тебе сейчас причитается</div>
        <div class="wrow"><div><span class="cap">Заработал ${label}</span><b>${money(stats(me.id).earned)}</b></div></div></div>
       <div class="pays"><div class="cap" style="margin-bottom:4px">Движения по счёту</div>${moves(S.ledger.filter((l) => l.user_id === me.id).slice(0, 12))}</div>`;
  return `<div class="head"><h1>Рейтинг и деньги</h1>
      <div class="tabs">${[["week", "Неделя"], ["month", month[0].toUpperCase() + month.slice(1)], ["all", "Всё время"]].map(([k, n]) => `<span data-period="${k}" class="${S.period === k ? "on" : ""}">${n}</span>`).join("")}</div></div>
    <div class="rgrid"><div class="lb">
      <div class="hdr cap"><span></span><span>Кто</span><span>XP</span><span>В срок</span><span>Оценка</span><span>Заработал</span></div>
      ${rows.map(({ p, s, L }, i) => `<div class="pl${i === 0 && s.xp ? " first" : ""}"><span class="pos">${i + 1}</span>
        <div class="nm" data-prof="${p.id}">${av(p)}<div><b class="${p.gear?.title ? "glow" : ""}">${esc(p.name)}</b><small>ур. ${L.l} · ${esc(classOf(rolesOf(p), S.cfg.classes).name)}${p.role === "sensei" ? " · сенсей" : p.role === "admin" ? " · админ" : ""}</small><div class="lvlbar"><i style="width:${Math.round(L.p * 100)}%"></i></div></div></div>
        <div class="k"><b class="acc">${s.xp}</b></div><div class="k"><b class="${s.onTime === 100 ? "ok" : ""}">${s.onTime == null ? "—" : s.onTime + "%"}</b></div>
        <div class="k"><b>${s.stars ? s.stars + " ★" : "—"}</b></div><div class="k"><b>${money(s.earned)}</b></div></div>`).join("") || `<div class="empty">В команде пока никого, пригласи людей на экране «Команда»</div>`}
      <div class="formula" style="margin-top:6px"><b>Как считаются очки за задачу:</b> сложность (лёгкая 10 · средняя 25 · сложная 50) × оценка (1★ 0.6 … 5★ 1.2) × сроки (на сутки раньше 1.1 · в срок 1.0 · −0.2 за каждый день просрочки) × правки (с первого раза 1.2 · 1 круг 0.9 · 2 круга 0.8 · 3+ 0.7). Уровень растёт от всех очков за всё время.</div>
    </div><div class="wallet">${wallet}</div></div>`;
}

// ---------- профиль ----------
const rolesOf = (p) => (p?.roles?.length ? p.roles : p?.spec ? [p.spec] : []);
const gearOpts = (...items) => Object.assign({}, ...items.filter(Boolean).map((k) => SHOP[k]?.[3] || {}));
const lookOf = (p) => { const c = classOf(rolesOf(p), S.cfg.classes), l = S.cfg.looks?.[p?.id] || {}; return { ...c, outfit: l.outfit || c.outfit, weapon: l.weapon || "finger" }; };
const persOpts = (p, outcome = "win") => ({ ...lookOf(p), ...gearOpts(...Object.values(p?.gear || {})), tier: !p || p.role === "sensei" ? 4 : tierOf(level(xpOf(p.id)).l), acc: accHex(), outcome });
const specName = (p) => classOf(rolesOf(p), S.cfg.classes).name;
const roleLine = (p) => rolesOf(p).map((r) => ROLES[r]?.[0]).filter(Boolean).join(" & ") || "роль не выдана";
function personStats(id) {
  const done = S.tasks.filter((t) => inTask(t, id) && t.status === "done").sort((a, b) => new Date(b.accepted_at) - new Date(a.accepted_at));
  const n = done.length, withDl = done.filter((t) => t.deadline);
  // доход = выплаты за задачи + премии (ручные ± балансом не считаем)
  const income = S.ledger.filter((l) => l.user_id === id && Number(l.amount) > 0 && (l.task_id || /^Премия/.test(l.comment)));
  const byMonth = {};
  for (const l of income) { const k = l.created_at.slice(0, 7); byMonth[k] = (byMonth[k] || 0) + Number(l.amount); }
  const keys = Object.keys(byMonth).sort(), now = new Date();
  const months = keys.length ? (now.getFullYear() - +keys[0].slice(0, 4)) * 12 + now.getMonth() + 1 - +keys[0].slice(5, 7) + 1 : 0;
  const earned = income.reduce((x, l) => x + Number(l.amount), 0);
  const best = [...keys].sort((a, b) => byMonth[b] - byMonth[a])[0];
  return {
    done, n, L: level(xpOf(id)), xp: xpOf(id),
    stars: n ? (done.reduce((x, t) => x + t.stars, 0) / n).toFixed(1) : null,
    five: done.filter((t) => t.stars === 5).length, clean: done.filter((t) => !t.rounds).length, hard: done.filter((t) => t.difficulty === 3).length,
    onTime: withDl.filter((t) => new Date(t.submitted_at) <= new Date(t.deadline)).length, withDl: withDl.length,
    night: done.filter((t) => t.submitted_at && new Date(t.submitted_at).getHours() < 5).length,
    ch: S.cdone.filter((d) => d.user_id === id && d.status === "done").length,
    bonus: income.filter((l) => !l.task_id).length, earned, avg: months ? earned / months : 0,
    best: best ? [new Date(best + "-15").toLocaleString("ru-RU", { month: "long", year: "numeric" }).replace(" г.", ""), byMonth[best]] : null,
    work: S.tasks.filter((t) => inTask(t, id) && t.status !== "done").length,
  };
}
const ACH = [
  ["⚔", "Первая кровь", "Первая принятая задача", (s) => s.n, 1],
  ["10", "Десятка", "10 принятых задач", (s) => s.n, 10],
  ["50", "Полтос", "50 принятых задач", (s) => s.n, 50],
  ["◎", "Снайпер", "5 задач на 5★", (s) => s.five, 5],
  ["✓", "Чистая работа", "10 задач с первого раза", (s) => s.clean, 10],
  ["◷", "Пунктуальный", "10 задач сдал в срок", (s) => s.onTime, 10],
  ["▲", "Тяжеловес", "5 сложных задач", (s) => s.hard, 5],
  ["☾", "Ночная смена", "Сдал задачу с 0 до 5 утра", (s) => s.night, 1],
  ["✦", "Вызов принят", "10 вызовов засчитано", (s) => s.ch, 10],
  ["∞", "Марафонец", "50 вызовов засчитано", (s) => s.ch, 50],
  ["$", "Первая сотка", "Заработал $100", (s) => s.earned, 100],
  ["$$", "Тысячник", "Заработал $1000", (s) => s.earned, 1000],
  ["♛", "Премиальный", "Получил премию за месяц", (s) => s.bonus, 1],
  ["V", "Ветеран", "Дорос до 5 уровня", (s) => s.L.l, 5],
  ["✺", "Аура", "9 уровень: перс в ауре", (s) => s.L.l, 9],
];
function profileHtml() {
  const p = S.people.get(S.prof) || S.me;
  const pick = [...S.people.values()].map((x) => `<span class="${x.id === p.id ? "on" : ""}" data-prof="${x.id}">${av(x, 18)}${esc(x.name)}</span>`).join("");
  const tile = (k, v, sub = "") => `<div class="tile"><span class="cap">${k}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ""}</div>`;
  const s = personStats(p.id), got = ACH.filter((a) => a[3](s) >= a[4]).length, L = s.L, tier = persOpts(p).tier, cls = classOf(rolesOf(p), S.cfg.classes);
  const body = `<div class="tiles">
      ${tile("Заработал всего", money(s.earned), s.best ? `лучший: ${s.best[0]} · ${money(s.best[1])}` : "")}${tile("Средний доход", money(s.avg), "в месяц")}
      ${tile("Опыт", s.xp, `ур. ${L.l} · ${L.rank}`)}${tile("Задач принято", s.n, s.work ? `ещё ${s.work} в работе` : "")}
      ${tile("Средняя оценка", s.stars ? s.stars + " ★" : "—", s.n ? `на 5★: ${s.five}` : "")}${tile("С первого раза", s.n ? Math.round((100 * s.clean) / s.n) + "%" : "—", s.withDl ? `в срок ${Math.round((100 * s.onTime) / s.withDl)}%` : "")}
      ${tile("Вызовов", s.ch, "засчитано")}${tile("Ачивки", `${got} / ${ACH.length}`)}</div>
    <div class="cap" style="margin:20px 0 10px">Ачивки</div>
    <div class="achs">${ACH.map(([ic, nm, d, f, need]) => { const v = Math.min(f(s), need), ok = v >= need;
      return `<div class="ach${ok ? " got" : ""}"><span class="ic">${ic}</span><div><b>${nm}</b><small>${d}</small>${ok ? "" : `<div class="lvlbar"><i style="width:${Math.round((100 * v) / need)}%"></i></div>`}</div></div>`; }).join("")}</div>
    <div class="cap" style="margin:20px 0 6px">Последние работы</div>
    ${s.done.slice(0, 6).map((t) => `<div class="pay" data-t="${t.id}" style="cursor:pointer"><span class="t2">${esc(t.title)}</span><span class="from">${esc(t.client)} · ${day(t.accepted_at)}</span><span class="stars">${"★".repeat(t.stars)}</span><span class="xp">+${t.xp} XP</span></div>`).join("") || `<div class="empty">Пока ничего не сдано</div>`}`;
  return `<div class="head"><h1>Профиль</h1><div class="tabs ppl">${pick}</div></div>
    <div class="prof"><div class="pcard">
      <canvas class="pix" width="210" data-pers="${p.id}"></canvas>
      <b class="pn${p.gear?.title ? " glow" : ""}">${esc(p.name)}</b>
      <div class="cls">${esc(cls.name)}</div>
      <small>${esc(roleLine(p))}</small>
      <div class="earn"><span class="cap">Заработал</span><b>${money(s.earned)}</b></div>
      <small>ур. ${L.l} · ${L.rank}${p.role === "sensei" ? " · сенсей" : ""}</small>
      <div class="lvlbar" style="width:100%"><i style="width:${Math.round(L.p * 100)}%"></i></div>
      <div class="hint">Облик: ${TIERS[tier]}${tier < 4 ? ` · следующий с ${[3, 5, 7, 9][tier]} ур.` : ""} · оружие: ${WEAPONS[lookOf(p).weapon]}</div>
      <div class="btn go" data-demo="${p.id}" style="margin-top:6px">Показать удар</div>
    </div><div class="pmain">${body}</div></div>`;
}

// ---------- вызовы: дейлики / викли / месячные ----------
const PERIOD = { day: "Дейлики", week: "Викли", month: "Месячные" };
const kyivToday = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Kyiv" });
const curRounds = () => S.rounds.filter((r) => new Date(r.ends) > Date.now() && r.starts <= kyivToday());
const chOf = (r) => S.chs.find((c) => c.id === r.challenge_id) || { title: "?", brief: "", xp: 0 };
const monthStart = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); };
const monthXp = (id) => S.tasks.filter((t) => inTask(t, id) && t.status === "done" && new Date(t.accepted_at) >= monthStart()).reduce((s, t) => s + (t.xp || 0), 0) + chXp(id, monthStart());
const bonusFor = (xp) => [...S.tiers].reverse().find((t) => xp >= t.xp);
function leftTxt(ends) {
  const ms = new Date(ends) - Date.now(), h = Math.floor(ms / 36e5);
  return h >= 48 ? `ещё ${Math.floor(h / 24)} дн` : h >= 1 ? `ещё ${h} ч` : `ещё ${Math.max(1, Math.round(ms / 6e4))} мин`;
}
const proofHtml = (t) => /^https?:\/\//i.test(t) ? `<a href="${esc(t)}" target="_blank" class="q-link">${esc(t.slice(0, 60))}</a>` : esc(t || "без описания");

function questsHtml() {
  const me = S.me, sensei = me.role === "sensei", boss = isBoss();
  const cur = curRounds();
  const qcard = (r) => {
    const c = chOf(r), d = S.cdone.find((x) => x.round_id === r.id && x.user_id === me.id);
    const done = S.cdone.filter((x) => x.round_id === r.id && x.status === "done").map((x) => av(S.people.get(x.user_id), 18)).join("");
    const act = !d ? `<div class="btn go" data-qsub="${r.id}">Сдать</div>`
      : d.status === "review" ? `<span class="hint">ждёт проверки</span>`
      : d.status === "done" ? `<span class="q-ok">✓ +${d.xp} XP</span>`
      : `<span class="hint" style="color:var(--red)">не засчитан${d.note ? ": " + esc(d.note) : ""}</span><div class="btn" data-qsub="${r.id}">Ещё раз</div>`;
    return `<div class="q${d?.status === "done" ? " done" : ""}"><div class="q-top"><b>${esc(c.title)}</b><span class="xp">+${c.xp} XP</span></div>
      <div class="q-brief">${esc(c.brief)}</div><div class="q-ft"><span>${leftTxt(r.ends)}</span><span class="q-av">${done}</span><span class="sp"></span>${act}</div></div>`;
  };
  const col = (p) => {
    const list = cur.filter((r) => r.period === p);
    return `<div><div class="ch"><span class="nm">${PERIOD[p]}</span><span class="c">${list.length}</span><span class="ln"></span></div>${list.map(qcard).join("") || `<div class="empty">Пока пусто</div>`}</div>`;
  };
  const tiersRow = (xp) => S.tiers.map((t) => `<span class="tier${xp >= t.xp ? " got" : ""}">${t.xp} XP → ${money(t.usd)}</span>`).join("") || `<span class="hint">Пороги не заданы</span>`;
  let prog;
  if (sensei) {
    const rows = [...S.people.values()].filter((p) => p.role !== "sensei").map((p) => { const x = monthXp(p.id), b = bonusFor(x);
      return `<div class="rv">${av(p, 22)}<b style="flex:1">${esc(p.name)}</b><span class="xp">${x} XP</span><span>${b ? money(b.usd) : "—"}</span></div>`; }).join("");
    prog = `<div class="qbox"><div class="cap">Премии за этот месяц (начислятся сами 1-го числа)</div>${rows || `<div class="empty">Пока никого</div>`}
      <div class="tiers">${tiersRow(0)}<span class="btn" id="qtiers" style="height:28px">Изменить пороги</span></div></div>`;
  } else {
    const x = monthXp(me.id), next = S.tiers.find((t) => x < t.xp), got = bonusFor(x);
    const pct = next ? Math.round((100 * x) / next.xp) : 100;
    prog = `<div class="qbox"><div class="cap">Мой опыт за месяц</div><div class="big" style="font:600 26px var(--num);margin:6px 0">${x} XP</div>
      <div class="lvlbar"><i style="width:${pct}%"></i></div>
      <div class="hint" style="margin-top:8px">${got ? `Уже на премию ${money(got.usd)}. ` : ""}${next ? `До ${money(next.usd)} осталось ${next.xp - x} XP` : "Максимальная премия твоя 🔥"}</div>
      <div class="tiers">${tiersRow(x)}</div></div>`;
  }
  const review = boss ? S.cdone.filter((d) => d.status === "review" && (sensei || d.user_id !== me.id)) : [];
  const rv = review.length ? `<div class="qbox"><div class="cap">Ждут проверки</div>${review.map((d) => {
    const r = S.rounds.find((x) => x.id === d.round_id), c = r ? chOf(r) : {};
    return `<div class="rv">${av(S.people.get(d.user_id), 22)}<div style="flex:1;min-width:0"><b>${esc(nameOf(S.people.get(d.user_id)))} · ${esc(c.title)}</b><div class="q-brief">${proofHtml(d.proof)}</div></div>
      <span class="xp">+${c.xp} XP</span><div class="btn bad" data-qno="${d.id}">Нет</div><div class="btn go" data-qok="${d.id}">Засчитать</div></div>`;
  }).join("")}</div>` : "";
  return `<div class="head"><h1>Вызовы</h1><div class="sp"></div>
      ${boss ? `<div class="btn" id="qdeck">Колода</div><div class="btn go" id="qbuild">${PLUS}Собрать вызов</div>` : ""}</div>
    <div class="qwrap"><div class="qtop">${prog}${rv || `<div class="qbox"><div class="cap">Как это работает</div><div class="q-brief" style="margin-top:6px">Каждый день, неделю и месяц выпадают новые вызовы. Сделал → «Сдать» со ссылкой или парой слов → Сенсей или админ засчитывает → опыт. Опыт за месяц превращается в премию по порогам.</div></div>`}</div>
    <div class="qgrid">${col("day")}${col("week")}${col("month")}</div></div>`;
}

function questBuilder(edit) {
  const st = { period: edit?.period || "day", now: !edit, deck: edit ? edit.active : true };
  const w = layer("modal");
  const keep = () => ({ title: $("#qb-title")?.value ?? "", brief: $("#qb-brief")?.value ?? "", xp: $("#qb-xp")?.value ?? "" });
  const draw = (v) => {
    const box = (k, txt) => `<div class="chk" data-qb="${k}" style="cursor:pointer"><i style="${st[k] ? "" : "background:#23252a;color:transparent"}">✓</i>${txt}</div>`;
    w.innerHTML = `<div class="modalw" data-m="bg"><div class="nt" style="width:560px"><h3>${edit ? "Править вызов" : "Собрать вызов"}</h3>
      <div class="fld"><span class="cap">Когда</span><div class="seg">${Object.entries(PERIOD).map(([k, n]) => `<span data-qp="${k}" class="${st.period === k ? "on" : ""}">${n.replace(/и$/, "")}</span>`).join("")}</div></div>
      <div class="fld"><span class="cap">Что сделать</span><input class="inp" id="qb-title" placeholder="Рилс с трендовым звуком"></div>
      <div class="fld"><span class="cap">Условия</span><textarea class="inp" id="qb-brief" style="height:80px;line-height:1.5" placeholder="Что именно, сколько, куда скинуть"></textarea></div>
      <div class="fld"><span class="cap">Опыт за выполнение</span><input class="inp" id="qb-xp" type="number" min="1" max="500" placeholder="${st.period === "day" ? 5 : st.period === "week" ? 30 : 100}" style="width:140px"></div>
      ${box("now", "Выдать прямо сейчас (в текущий день / неделю / месяц)")}
      ${box("deck", "Оставить в колоде, чтобы выпадал сам")}
      <div class="err" id="qb-err"></div>
      <div class="ntf"><span class="sp"></span><div class="btn" data-m="cancel">Отмена</div><div class="btn go" data-m="save">${edit ? "Сохранить" : "Готово"}</div></div></div></div>`;
    $("#qb-title").value = v.title; $("#qb-brief").value = v.brief; $("#qb-xp").value = v.xp;
  };
  draw(edit ? { title: edit.title, brief: edit.brief, xp: edit.xp } : { title: "", brief: "", xp: "" });
  w.onclick = async (e) => {
    const el = e.target.closest("[data-qp],[data-qb],[data-m]");
    if (!el) return;
    if (el.dataset.m === "bg" && e.target !== el) return;
    if (el.dataset.m === "cancel" || el.dataset.m === "bg") return (w.innerHTML = "");
    const v = keep();
    if (el.dataset.qp) st.period = el.dataset.qp;
    if (el.dataset.qb) st[el.dataset.qb] = !st[el.dataset.qb];
    if (el.dataset.m === "save") {
      const xp = parseInt(v.xp) || 0;
      if (!v.title.trim()) return ($("#qb-err").textContent = "Впиши, что сделать");
      if (xp < 1 || xp > 500) return ($("#qb-err").textContent = "Опыт от 1 до 500");
      if (!st.now && !st.deck) return ($("#qb-err").textContent = "Отметь хоть что-то: выдать сейчас или в колоду");
      await rpc("save_challenge", { p_id: edit?.id ?? null, p_period: st.period, p_title: v.title, p_brief: v.brief, p_xp: xp, p_active: st.deck, p_now: st.now });
      w.innerHTML = ""; toast(st.now ? "Вызов выдан команде" : "Вызов в колоде"); return refresh();
    }
    draw(v);
  };
}

function deckModal() {
  const w = layer("modal");
  const draw = () => {
    w.innerHTML = `<div class="modalw" data-m="bg"><div class="nt" style="width:640px;max-height:84vh;overflow-y:auto"><h3>Колода вызовов</h3>
      <div class="hint">Отсюда прога сама вытягивает вызовы: 3 на день, 2 на неделю, 1 на месяц. Выключенные не выпадают.</div>
      ${Object.entries(PERIOD).map(([p, n]) => `<div class="cap" style="margin-top:8px">${n}</div>${S.chs.filter((c) => c.period === p).map((c) => `<div class="rv">
        <div style="flex:1;min-width:0"><b>${esc(c.title)}</b><div class="q-brief">${esc(c.brief)}</div></div><span class="xp">+${c.xp}</span>
        <span class="tog${c.active ? " on" : ""}" data-dact="${c.id}" title="Выпадает сам"></span><div class="btn" data-dedit="${c.id}" style="height:30px">✎</div></div>`).join("")}`).join("")}
      <div class="ntf"><span class="sp"></span><div class="btn go" data-m="ok">Готово</div></div></div></div>`;
  };
  draw();
  w.onclick = async (e) => {
    const el = e.target.closest("[data-dact],[data-dedit],[data-m]");
    if (!el) return;
    if (el.dataset.m) { if (el.dataset.m !== "bg" || e.target === el) w.innerHTML = ""; return; }
    const c = S.chs.find((x) => x.id === +(el.dataset.dact || el.dataset.dedit));
    if (el.dataset.dedit) return questBuilder(c);
    await rpc("save_challenge", { p_id: c.id, p_period: c.period, p_title: c.title, p_brief: c.brief, p_xp: c.xp, p_active: !c.active, p_now: false });
    await refresh(); draw();
  };
}

// ---------- прайс ----------
// Разделы и услуги по умолчанию. Сенсей правит прямо в таблице, всё хранится в app_settings.prices:
// [{ t: "раздел", i: [[услуга, что входит, ₽, ₴, $], ...] }]
const PRICE_DEF = [
  ["Айдентика", [["Логотип", "2–3 концепта, 2 круга правок"], ["Фирменный стиль", "лого, цвета, шрифты, паттерн"], ["Брендбук", "правила использования, PDF"],
    ["Визитка", "2 стороны, макет в печать"], ["Упаковка / этикетка", "за 1 позицию"]]],
  ["Соцсети", [["Оформление профиля", "аватар, шапка, обложки хайлайтов"], ["Пост", "1 картинка"], ["Карусель", "до 10 слайдов"],
    ["Сторис", "1 экран"], ["Обложки хайлайтов", "набор до 8 штук"], ["Визуал на месяц", "12 постов + 20 сторис"]]],
  ["Реклама и полиграфия", [["Рекламный креатив", "1 макет под таргет"], ["Адаптация под размер", "за 1 размер"], ["Афиша / постер", ""],
    ["Флаер / листовка", "1–2 стороны"], ["Карточка товара", "маркетплейс: главная + 5 слайдов"]]],
  ["YouTube и видео", [["Превью YouTube", "1 обложка"], ["Оформление канала", "аватар + шапка"], ["Монтаж Reels / Shorts", "до 60 сек"],
    ["Анимация логотипа", "интро до 5 сек"], ["Моушн-ролик", "до 15 сек"]]],
  ["Иллюстрация и персонажи", [["Иллюстрация", "1 сцена"], ["Персонаж / маскот", "лист поз и эмоций"], ["Стикерпак", "до 10 стикеров"], ["Принт для мерча", "футболка, худи"]]],
  ["Сайты", [["Дизайн лендинга", "до 6 блоков, ПК + телефон"], ["Страница сайта", "за 1 страницу"], ["Лендинг под ключ", "дизайн + запуск"]]],
  ["Дополнительно", [["Доп. круг правок", ""], ["Срочно", "за 24–48 часов"], ["Исходники", "PSD / AI / Figma"]]],
];
const prices = () => S.cfg.prices || PRICE_DEF.map(([t, rows]) => ({ t, i: rows.map(([n, d]) => [n, d, "", "", ""]) }));
function priceHtml() {
  const ed = S.me.role === "sensei";
  const cell = (v, k, cls, ph) => ed ? `<input class="pi ${cls}" data-pr="${k}" value="${esc(v)}" placeholder="${ph}" spellcheck="false">`
    : `<span class="${cls}${!v && ph === "—" ? " no" : ""}">${esc(v) || (ph === "—" ? "—" : "")}</span>`;
  return `<div class="head"><h1>Прайс</h1><div class="btn go" data-split>${AIM} Как делим кэш</div><div class="sp"></div><span class="cap">${rateLine()}</span></div>
    <div class="price"><div class="ph"><span class="cap">Услуга</span><span class="cap">₽ · RUB</span><span class="cap">₴ · UAH</span><span class="cap">$ · USD</span></div>
    ${prices().map((s, a) => `<section class="ps"><div class="pt" data-psec="${a}"><span class="pn">${String(a + 1).padStart(2, "0")}</span>${cell(s.t, a, "pst", "Раздел")}${ed && !s.i.length ? `<span class="px" data-pdel="${a}">×</span>` : ""}</div>
      ${s.i.map((r, b) => `<div class="pr" data-prow="${a}.${b}"><div class="pnm">${cell(r[0], `${a}.${b}.0`, "pa", "Услуга")}${cell(r[1], `${a}.${b}.1`, "pb", "что входит")}</div>
        ${[2, 3, 4].map((c) => cell(r[c], `${a}.${b}.${c}`, "pc", "—")).join("")}${ed ? `<span class="px" data-pdel="${a}.${b}">×</span>` : ""}</div>`).join("")}
      ${ed ? `<div class="padd" data-padd="${a}">+ услуга</div>` : ""}</section>`).join("")}
    ${ed ? `<div class="padd" data-padd="new">+ раздел</div>` : ""}</div>`;
}
// Как делим кэш: [ситуация, тег, доля обычного, доля Ярика со спецом, исполнитель (если третий)]
const AIM = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>`;
const SPLIT = [
  ["Ты привёл клиента — а сделал другой", "разведка", 10, 50, 30],
  ["Ярик притащил заказ — а ты сделал", "миссия", 30, 60],
  ["Ты нашёл клиента и сделал — а арт.дир отдал Ярику", "кооп", 40, 50],
  ["Ты сам нашёл, сам повёл, сам сделал", "соло-рейд", 70, 20],
];
function splitModal() {
  const w = layer("modal");
  w.innerHTML = `<div class="modalw" data-m="bg"><div class="nt split" style="width:640px">
    <div class="sh"><h3>Как делим кэш</h3><span class="sp"></span><span class="lg"><i class="u"></i>ты</span><span class="lg"><i class="x"></i>спецотряд</span><span class="lg"><i></i>Ярик</span></div>
    <div class="sub">Больше вывез — жирнее доля.</div>
    ${SPLIT.map(([t, tag, u, y, o]) => `<div class="sq"><b>${t}</b><span>${tag}</span></div>
      <div class="sb"><div class="u" style="width:${u}%">${u}%</div><div class="x">${u + 10}%</div>${o ? `<div class="o" style="width:${o}%">${o}% исполнителю</div>` : ""}<div class="y">${y}–${y + 10}%</div></div>`).join("")}
    <div class="sbox"><div><b>${AIM}Спецотряд NGA</b></div><em>+10%</em></div>
    <div class="foot">Остальное идёт в бренд NGA: имя, портфолио, прайс, эта прога. (шучу, я просто куплю себе джип)</div>
    <div class="ntf"><span class="sp"></span><div class="btn" data-m="x">Понял</div></div></div></div>`;
  w.onclick = (e) => { const el = e.target.closest("[data-m]"); if (el && (el.dataset.m !== "bg" || e.target === el)) w.innerHTML = ""; };
}
async function savePrices(P) { await rpc("set_setting", { p_key: "prices", p_value: P }); S.cfg.prices = P; }
let pSave = Promise.resolve(); // недосохранённая ячейка: правки из меню ждут её, чтобы не затереть
// правка прайса из меню/кнопок: fn меняет копию, после сохранения перерисовка; вернёт ключ строки — её подсветим
async function editPrices(fn) {
  await pSave.catch(() => {});
  const P = structuredClone(prices()), hit = fn(P);
  try { await savePrices(P); } catch { return; }
  sfx("tick"); render();
  if (hit) { const r = $(`[data-prow="${hit}"]`); r?.scrollIntoView({ block: "nearest", behavior: "smooth" }); r?.classList.add("flash"); }
  return P;
}
const rowText = (r) => [r[0], [r[2], r[3], r[4]].filter(Boolean).join(" / ")].filter(Boolean).join(" — ");
function priceRowMenu(a, b) {
  const P = prices(), r = P[a].i[b], it = [["Скопировать строку", () => navigator.clipboard.writeText(rowText(r)).then(() => toast("Скопировал"))]];
  if (S.me.role !== "sensei") return it;
  const n = P[a].i.length, to = (x) => P.map((s, k) => k === x ? null : [`${String(k + 1).padStart(2, "0")} · ${s.t || "без названия"}`, () =>
    editPrices((Q) => { Q[k].i.push(...Q[a].i.splice(b, 1)); return `${k}.${Q[k].i.length - 1}`; })]).filter(Boolean);
  return [...it,
    ["Перенести в раздел…", () => setTimeout(() => ctxMenu(priceRowMenu.x, priceRowMenu.y, to(a)))],
    ...(b > 0 ? [["Выше", () => editPrices((Q) => { Q[a].i.splice(b - 1, 0, ...Q[a].i.splice(b, 1)); return `${a}.${b - 1}`; })]] : []),
    ...(b < n - 1 ? [["Ниже", () => editPrices((Q) => { Q[a].i.splice(b + 1, 0, ...Q[a].i.splice(b, 1)); return `${a}.${b + 1}`; })]] : []),
    "-",
    ["Вставить услугу ниже", () => editPrices((Q) => { Q[a].i.splice(b + 1, 0, ["", "", "", "", ""]); return `${a}.${b + 1}`; }).then((Q) => Q && $(`[data-pr="${a}.${b + 1}.0"]`)?.focus())],
    ["Дублировать", () => editPrices((Q) => { Q[a].i.splice(b + 1, 0, [...Q[a].i[b]]); return `${a}.${b + 1}`; })],
    ["Очистить цены", () => editPrices((Q) => { Q[a].i[b].splice(2, 3, "", "", ""); return `${a}.${b}`; })],
    "-", ["Удалить услугу", () => editPrices((Q) => { Q[a].i.splice(b, 1); }), "bad"]];
}
function priceSecMenu(a) {
  if (S.me.role !== "sensei") return null;
  const P = prices();
  return [
    ["Добавить услугу", () => editPrices((Q) => { Q[a].i.push(["", "", "", "", ""]); return `${a}.${Q[a].i.length - 1}`; }).then((Q) => Q && $(`[data-pr="${a}.${Q[a].i.length - 1}.0"]`)?.focus())],
    ["Новый раздел ниже", () => editPrices((Q) => { Q.splice(a + 1, 0, { t: "", i: [] }); }).then((Q) => Q && $(`[data-pr="${a + 1}"]`)?.focus())],
    ...(a > 0 ? [["Раздел выше", () => editPrices((Q) => { Q.splice(a - 1, 0, ...Q.splice(a, 1)); })]] : []),
    ...(a < P.length - 1 ? [["Раздел ниже", () => editPrices((Q) => { Q.splice(a + 1, 0, ...Q.splice(a, 1)); })]] : []),
    ...(P[a].i.length ? [] : ["-", ["Удалить раздел", () => editPrices((Q) => { Q.splice(a, 1); }), "bad"]])];
}

// ---------- клиенты (правит только Сенсей) ----------
function clientsHtml() {
  const ed = S.me.role === "sensei", team = [...S.people.values()].filter((p) => p.role !== "sensei");
  const orders = (c) => S.tasks.filter((t) => t.client_id === c.id).length;
  const lead = (c) => c.lead ? esc(S.people.get(c.lead)?.name || "—") : "никто";
  const row = (c) => `<div class="cr" data-cl="${c.id}">
    ${ed ? `<input class="ci cn" data-cf="name" value="${esc(c.name)}" placeholder="Имя клиента" spellcheck="false">` : `<b class="cn">${esc(c.name)}</b>`}
    ${ed ? `<select class="ci cs" data-cf="lead"><option value="">привёл: никто</option>${team.map((p) => `<option value="${p.id}"${c.lead === p.id ? " selected" : ""}>привёл: ${esc(p.name)}</option>`).join("")}</select>`
      : `<span class="cs">привёл: ${lead(c)}</span>`}
    ${ed ? `<input class="ci cnote" data-cf="note" value="${esc(c.note)}" placeholder="заметка">` : `<span class="cnote">${esc(c.note)}</span>`}
    <span class="co">${orders(c)} зак.</span>
    ${ed ? `<span class="cm" data-cmove="${c.id}">${c.is_new ? "в старые →" : "← в новые"}</span><span class="px" data-cdel="${c.id}">×</span>` : ""}</div>`;
  const col = (isNew, title, hint) => {
    const L = S.clients.filter((c) => c.is_new === isNew);
    return `<section class="cbox"><div class="ch"><b>${title}</b><span class="cnt">${L.length}</span><span class="sp"></span><span class="hint">${hint}</span></div>
      ${L.map(row).join("") || `<div class="empty">Пока пусто</div>`}${ed ? `<div class="cadd" data-cadd="${isNew ? 1 : 0}">+ клиент</div>` : ""}</section>`;
  };
  return `<div class="head"><h1>Клиенты</h1><div class="sp"></div><span class="cap">клиент в задаче сам считает доли</span></div>
    <div class="clients">${col(true, "Новые", "за привод платим")}${col(false, "Старые", "привод остаётся бренду")}</div>`;
}
const clientOf = (el) => Number(el.closest("[data-cl]")?.dataset.cl);
async function clientUpd(id, patch) {
  const { error } = await sb.from("clients").update(patch).eq("id", id);
  if (error) toast(errText(error).includes("unique") ? "Такой клиент уже есть" : errText(error), true);
}
document.addEventListener("change", (e) => {
  const f = e.target.dataset?.cf; if (!f) return;
  const v = e.target.value.trim();
  if (f === "name" && !v) return toast("Имя клиента не может быть пустым", true);
  clientUpd(clientOf(e.target), { [f]: f === "lead" ? v || null : v });
});

// ---------- команда ----------
function teamHtml() {
  const people = [...S.people.values()], workers = people.filter((p) => p.role !== "sensei");
  return `<div class="head"><h1>Команда</h1><div class="sp"></div><div class="btn" id="chpass">Сменить мой пароль</div></div>
    <div class="tgrid"><div>
      ${people.map((p) => {
        const L = level(xpOf(p.id)), cls = classOf(rolesOf(p), S.cfg.classes);
        const role = p.role === "sensei" ? `<span class="role own">Сенсей</span>` : p.role === "admin" ? `<span class="role adm">Админ</span>` : `<span class="role wrk">Исполнитель</span>`;
        return `<div class="mem${p.role === "sensei" ? " boss" : ""}"><span data-prof="${p.id}">${av(p)}</span><div class="nm" data-prof="${p.id}"><b>${esc(p.name)} <span class="cls">${esc(cls.name)}</span></b>
          <small>${esc(roleLine(p))} · ур. ${L.l} · ${L.rank}${p.role === "sensei" ? "" : ` · получает ${num(p.share)}% от цены`}</small></div>${role}</div>`;
      }).join("")}
      <div class="rights"><b>Админ может:</b> создавать, править и раздавать задачи, принимать работу и ставить оценки, засчитывать вызовы.<br><b>Только Сенсей:</b> роли, проценты, балансы, админка, приглашения, настройки (раздел «Админка»).</div>
    </div>
    <div class="debt"><div class="cap">Балансы</div>
      ${workers.map((p) => `<div class="bal">${av(p)}<b>${esc(p.name)}</b><span class="sum">${money(balanceOf(p.id))}</span></div>`).join("") || `<div class="empty">Пока никого</div>`}
      <div class="cap" style="margin:18px 0 2px">Последние движения</div>${moves(S.ledger.slice(0, 8))}
    </div></div>`;
}

// ---------- монеты, кристаллы, магазин ----------
// товар: [название, что даёт, цвет превью, что меняет в облике]
const SHOP = {
  trail_fire: ["Огненный след", "Удары и спеллы в огне", "#ff6a3d", { trail: "#ff6a3d" }],
  trail_neon: ["Неон", "Эффекты бирюзовым неоном", "#3df2ff", { trail: "#3df2ff" }],
  trail_toxic: ["Токсик", "Кислотно-зелёные эффекты", "#8cff3d", { trail: "#8cff3d" }],
  trail_gold: ["Золото", "Золотые удары и искры", "#ffd25a", { trail: "#ffd25a" }],
  title_glow: ["Светящееся имя", "Имя горит в рейтинге и профиле", "#f6cfa3", {}],
  halo_gold: ["Золотой нимб", "Нимб сразу и золотой", "#ffd25a", { halo: "#ffd25a" }],
  aura_early: ["Аура", "Аура вокруг перса, не дожидаясь 9 уровня", "#c9a6ff", { aura: true }],
};
const ECON = { coin_per_xp: 1, gem_5star: 1, gem_week: 1, gem_month: 3, gem_usd: 1, exchange: true,
  shop: { trail_fire: [200, 0], trail_neon: [200, 0], trail_toxic: [200, 0], trail_gold: [400, 0], title_glow: [300, 0], halo_gold: [0, 3], aura_early: [0, 8] } };
const econ = () => ({ ...ECON, ...S.cfg.economy });
const owned = (uid) => new Set(S.wops.filter((w) => w.user_id === uid && w.kind === "buy").map((w) => w.item));
const priceTxt = ([c, g]) => [c ? `🪙 ${num(c)}` : "", g ? `💎 ${num(g)}` : ""].filter(Boolean).join(" + ") || "бесплатно";
function shopHtml() {
  const me = S.me, e = econ(), have = owned(me.id), W = S.wallet;
  const card = (k) => {
    const [nm, desc, col] = SHOP[k], pr = e.shop[k] || ECON.shop[k], on = me.gear?.[k.split("_")[0]] === k;
    const btn = have.has(k) ? (on ? `<div class="btn" data-eq="${k}" data-off="1">Снять</div>` : `<div class="btn" data-eq="${k}">Надеть</div>`)
      : `<div class="btn go${W.coins >= pr[0] && W.gems >= pr[1] ? "" : " off"}" data-buy="${k}">${priceTxt(pr)}</div>`;
    return `<div class="item${on ? " on" : ""}"><canvas class="pix" width="${k.startsWith("trail") ? 228 : 120}" data-pers="${me.id}" data-item="${k}" data-mode="${k.startsWith("trail") ? "fight" : "idle"}"></canvas>
      <div class="it"><b style="color:${col}">${nm}</b><small>${desc}</small></div>${btn}</div>`;
  };
  return `<div class="head"><h1>Магазин</h1><span class="hint">монеты и кристаллы тратятся на облик Грейс</span></div>
    <div class="shop">
      <div class="wallet2">
        <div class="wv"><span class="cap">Монеты</span><b>🪙 ${num(W.coins)}</b><small>${e.coin_per_xp} за каждый XP: задачи и вызовы</small></div>
        <div class="wv"><span class="cap">Кристаллы</span><b>💎 ${num(W.gems)}</b><small>+${e.gem_5star} за задачу на 5★ · +${e.gem_week} за вызов недели · +${e.gem_month} за вызов месяца</small></div>
        <div class="wv"><span class="cap">Баланс</span><b>${money(balanceOf(me.id))}</b><small>деньги к выплате</small></div>
        <div class="wv xch"><span class="cap">Обменять кристаллы на $</span>
          ${e.exchange ? `<div class="xrow"><input class="inp" id="xn" type="number" min="1" max="${W.gems}" placeholder="сколько 💎"><div class="btn go${W.gems ? "" : " off"}" id="xchg">Обменять</div></div><small>1 💎 = ${money(e.gem_usd)}, падает на баланс как премия</small>` : `<small>Обмен сейчас выключен</small>`}</div>
      </div>
      <div class="cap" style="margin:18px 0 10px">Облик</div>
      <div class="items">${Object.keys(SHOP).map(card).join("")}</div>
    </div>`;
}
function econForm() {
  const e = econ(), f = (k, label) => `<label class="ef"><span>${label}</span><input class="inp" data-ek="${k}" type="number" min="0" step="any" value="${e[k]}"></label>`;
  return `<div class="efs">${f("coin_per_xp", "Монет за 1 XP")}${f("gem_5star", "💎 за задачу на 5★")}${f("gem_week", "💎 за вызов недели")}${f("gem_month", "💎 за вызов месяца")}${f("gem_usd", "$ за 1 💎 при обмене")}
      <label class="ef"><span>Обмен 💎 на $</span><span class="tog${e.exchange ? " on" : ""}" id="ek-ex"></span></label></div>
    <div class="cap" style="margin:14px 0 6px">Цены в магазине (🪙 монеты / 💎 кристаллы)</div>
    <div class="efs">${Object.keys(SHOP).map((k) => { const pr = e.shop[k] || ECON.shop[k];
      return `<label class="ef"><span>${SHOP[k][0]}</span><span class="pp"><input class="inp" data-sc="${k}" type="number" min="0" value="${pr[0]}"><input class="inp" data-sg="${k}" type="number" min="0" value="${pr[1]}"></span></label>`; }).join("")}</div>
    <div class="abtns"><div class="btn go" id="econsave">Сохранить экономику</div><span class="hint">Сейчас в среднем задача ≈ 30 XP = 30 🪙. Премии $ за месяц по порогам XP работают как раньше.</span></div>`;
}

// ---------- админка (только Сенсей) ----------
const MENU = [["profile", "Профиль"], ["board", "Задачи"], ["rating", "Рейтинг"], ["quests", "Вызовы"], ["shop", "Магазин"], ["team", "Команда"], ["price", "Прайс"], ["clients", "Клиенты"], ["zavod", "Завод"]];
function menusHtml() {
  const ppl = [...S.people.values()].filter((p) => p.role !== "sensei");
  return `<div class="mtab" style="--n:${MENU.length}"><div class="mrow mh"><span></span>${MENU.map(([, n]) => `<span>${n}</span>`).join("")}</div>
    ${ppl.map((p) => { const h = S.cfg.menus?.[p.id] || [];
      return `<div class="mrow"><span class="mp">${av(p)}${esc(p.name)}</span>${MENU.map(([v]) => `<span><span class="tog${h.includes(v) ? "" : " on"}" data-mn="${p.id}:${v}"></span></span>`).join("")}</div>`; }).join("")}</div>`;
}
function adminHtml() {
  const people = [...S.people.values()];
  const row = (p) => {
    const r = rolesOf(p), cls = classOf(r, S.cfg.classes), boss = p.role === "sensei";
    const chips = Object.entries(ROLES).map(([k, [nm]]) => { const n = r.indexOf(k);
      return `<span class="rchip${n >= 0 ? " on" : ""}" data-rl="${p.id}" data-rk="${k}">${n >= 0 ? `<i>${n + 1}</i>` : ""}${nm}</span>`; }).join("");
    const ctl = boss ? "" : `<span class="togl">админка<span class="tog${p.role === "admin" ? " on" : ""}" data-role="${p.id}"></span></span>
        <span class="togl">спецотряд<span class="tog${p.squad ? " on" : ""}" data-squad="${p.id}"></span></span>
        <span class="btn" data-share="${p.id}" title="Сколько % от цены задачи получает человек">${num(p.share)}%</span>
        <span class="btn" data-pm="${p.id}" title="Начислить или списать">± баланс</span>
        <span class="btn" data-reset="${p.id}">пароль</span>
        <span class="btn" data-remove="${p.id}" style="color:var(--red)">убрать</span>`;
    return `<div class="arow"><div class="ah">${av(p)}<b>${esc(p.name)}</b><span class="cls">${esc(cls.name)}</span><span class="hint lk">${OUTFITS[lookOf(p).outfit] || "Базовый"} · ${WEAPONS[lookOf(p).weapon]}</span><span class="actl"><span class="btn" data-look="${p.id}">облик и оружие</span>${ctl}</span></div>
      <div class="rchips">${chips}</div></div>`;
  };
  const pairs = Object.entries(PAIRS).filter(([k]) => SHOWN_PAIRS.has(k) || S.cfg.classes[k]).map(([k, [nm, wp]]) => {
    const o = S.cfg.classes[k] || {}, [a, b] = k.split("+");
    return `<div class="prow${o.name ? " edited" : ""}" data-cls="${k}"><span class="pk">${ROLES[a][0]} + ${ROLES[b][0]}</span><b>${esc(o.name || nm)}</b></div>`;
  }).join("");
  return `<div class="head"><h1>Админка</h1><span class="hint">видишь только ты</span><div class="sp"></div><div class="btn go" id="invite">${PLUS}Пригласить</div></div>
    <div class="admp">
      <div class="asec"><div class="cap">Люди, роли и деньги</div><div class="hint" style="margin:4px 0 10px">Роли дают название класса (пара из первых двух — особый класс), до трёх ролей. Облик и оружие у каждого свои.</div>${people.map(row).join("")}</div>
      <div class="asec"><div class="cap">Кто какие пункты меню видит</div><div class="hint" style="margin:4px 0 10px">Выключил пункт, и у человека он пропадает из меню сразу. Ты видишь всё всегда.</div>${menusHtml()}</div>
      <div class="asec"><div class="cap">Вызовы и премии</div><div class="abtns"><div class="btn" id="qbuild">${PLUS}Собрать вызов</div><div class="btn" id="qdeck">Колода вызовов</div><div class="btn" id="qtiers">Пороги премий</div></div></div>
      <div class="asec"><div class="cap">Экономика</div>${econForm()}</div>
      <div class="asec"><div class="cap">Комбо-классы (пара ролей → название класса)</div><div class="hint" style="margin:4px 0 10px">Жми на строку, чтобы переименовать. Облик и оружие выдаются каждому отдельно кнопкой «облик и оружие».</div><div class="pairs">${pairs}</div></div>
    </div>`;
}
function lookModal(uid) {
  const p = S.people.get(uid), cur = S.cfg.looks?.[uid] || {}, st = { outfit: cur.outfit || "", weapon: cur.weapon || "finger" }, w = layer("modal");
  const draw = () => {
    const chips = (list, key) => Object.entries(list).map(([k, n]) => `<span class="chip${st[key] === k ? " on" : ""}" data-lk="${key}" data-lv="${k}" style="padding-left:13px">${n}</span>`).join("");
    w.innerHTML = `<div class="modalw" data-m="bg"><div class="nt" style="width:600px"><h3>Облик и оружие: ${esc(p.name)}</h3>
      <canvas class="pix" width="180" id="lk-prev" style="align-self:center"></canvas>
      <div class="fld"><span class="cap">Облик</span><div class="who2"><span class="chip${!st.outfit ? " on" : ""}" data-lk="outfit" data-lv="" style="padding-left:13px">По первой роли</span>${chips(OUTFITS, "outfit")}</div></div>
      <div class="fld"><span class="cap">Оружие</span><div class="who2">${chips(WEAPONS, "weapon")}</div></div>
      <div class="ntf"><span class="sp"></span><div class="btn" data-m="cancel">Отмена</div><div class="btn go" data-m="save">Сохранить</div></div></div></div>`;
    const c = classOf(rolesOf(p), S.cfg.classes);
    play($("#lk-prev"), { ...persOpts(p), outfit: st.outfit || c.outfit, weapon: st.weapon }, "idle");
  };
  draw();
  w.onclick = async (e) => {
    const el = e.target.closest("[data-lk],[data-m]");
    if (!el) return;
    if (el.dataset.m === "bg" && e.target !== el) return;
    if (el.dataset.m === "cancel" || el.dataset.m === "bg") return (w.innerHTML = "");
    if (el.dataset.lk) { st[el.dataset.lk] = el.dataset.lv; return draw(); }
    const looks = { ...(S.cfg.looks || {}), [uid]: { ...(st.outfit ? { outfit: st.outfit } : {}), weapon: st.weapon } };
    await rpc("set_setting", { p_key: "looks", p_value: looks });
    w.innerHTML = ""; toast(`${p.name}: облик сохранён`); return refresh();
  };
}
function classModal(k) {
  const [nm0, wp0] = PAIRS[k], o = S.cfg.classes[k] || {}, st = { weapon: o.weapon || wp0 };
  const [a, b] = k.split("+"), w = layer("modal");
  const draw = (name) => {
    w.innerHTML = `<div class="modalw" data-m="bg"><div class="nt" style="width:520px"><h3>${ROLES[a][0]} + ${ROLES[b][0]}</h3>
      <div class="fld"><span class="cap">Название класса</span><input class="inp" id="cm-name" placeholder="${esc(nm0)}"></div>
      <div class="ntf"><div class="btn" data-m="reset">Вернуть как было</div><span class="sp"></span><div class="btn" data-m="cancel">Отмена</div><div class="btn go" data-m="save">Сохранить</div></div></div></div>`;
    $("#cm-name").value = name;
  };
  draw(o.name || "");
  w.onclick = async (e) => {
    const el = e.target.closest("[data-wp],[data-m]");
    if (!el) return;
    if (el.dataset.m === "bg" && e.target !== el) return;
    if (el.dataset.m === "cancel" || el.dataset.m === "bg") return (w.innerHTML = "");
    const name = $("#cm-name").value.trim();
    if (el.dataset.wp) { st.weapon = el.dataset.wp; return draw(name); }
    const next = { ...S.cfg.classes };
    if (el.dataset.m === "reset") delete next[k];
    else next[k] = { ...(name && name !== nm0 ? { name } : {}), ...(st.weapon !== wp0 ? { weapon: st.weapon } : {}) };
    if (next[k] && !Object.keys(next[k]).length) delete next[k];
    await rpc("set_setting", { p_key: "classes", p_value: next });
    w.innerHTML = ""; toast("Класс сохранён"); return refresh();
  };
}

function balanceModal(uid) {
  const workers = [...S.people.values()].filter((p) => p.role !== "sensei");
  const st = { user: uid, sign: -1, transfer: false, to: null, cur: "USD" };
  const w = layer("modal");
  const keep = () => ({ amount: $("#b-amount")?.value ?? "", c1: $("#b-c1")?.value ?? "", c2: $("#b-c2")?.value ?? "" });
  const draw = (v = { amount: "", c1: "", c2: "" }) => {
    const u = S.people.get(st.user), to = S.people.get(st.to);
    const chip = (p, key) => `<span class="chip${st[key] === p.id ? " on" : ""}" data-b${key}="${p.id}">${av(p)}${esc(p.name)} · ${money(balanceOf(p.id))}</span>`;
    const prev = (p, d) => p ? `<div>${av(p)}${esc(p.name)}<b><s>${money(balanceOf(p.id))}</s> → ${money(balanceOf(p.id) + d)}</b></div>` : "";
    w.innerHTML = `<div class="modalw" data-m="bg"><div class="nt" style="width:580px">
      <h3>Изменить баланс</h3>
      <div class="fld"><span class="cap">Кому</span><div class="who2">${workers.map((p) => chip(p, "user")).join("")}</div></div>
      <div class="two"><div class="fld"><span class="cap">Что делаем</span><div class="seg"><span data-bsign="1" class="${st.sign > 0 ? "on" : ""}">+ Начислить</span><span data-bsign="-1" class="minus${st.sign < 0 ? " on" : ""}">− Списать</span></div></div>
        <div class="fld"><span class="cap">Сумма</span><div style="display:flex;gap:8px"><input class="inp" id="b-amount" type="number" min="0" step="any" value="${esc(v.amount)}" placeholder="150">
          <div class="seg">${Object.entries(CUR).map(([k, c]) => `<span data-bcur="${k}" class="${st.cur === k ? "on" : ""}">${c}</span>`).join("")}</div></div></div></div>
      <div class="fld"><span class="cap">Комментарий${u ? " у " + esc(u.name) : ""}</span><input class="inp" id="b-c1" value="${esc(v.c1)}" placeholder="зп Эдику"></div>
      <div class="chk" data-btransfer style="cursor:pointer"><i style="${st.transfer ? "" : "background:#23252a;color:transparent"}">✓</i>Перевести эту сумму другому</div>
      ${st.transfer ? `<div class="who2" style="margin-top:-4px">${workers.filter((p) => p.id !== st.user).map((p) => chip(p, "to")).join("")}</div>
        <div class="fld"><span class="cap">Комментарий${to ? " у " + esc(to.name) : ""}</span><input class="inp" id="b-c2" value="${esc(v.c2)}" placeholder="зп от ${esc(u?.name || "")}"></div>` : ""}
      <div class="prev" id="b-prev"></div>
      <div class="err" id="b-err"></div>
      <div class="ntf"><span class="hint">${BELL}Аларм прилетит ${st.transfer ? "обоим" : "человеку"}</span><span class="sp"></span>
        <div class="btn" data-m="cancel">Отмена</div><div class="btn go" data-m="save">Записать</div></div></div></div>`;
    const upd = () => {
      const a = Math.abs(inUsd(parseFloat($("#b-amount").value) || 0, st.cur));
      $("#b-prev").innerHTML = prev(u, st.sign * a) + (st.transfer ? prev(to, -st.sign * a) : "") + (st.cur !== "USD" ? `<div class="hint">${rateLine()}</div>` : "");
    };
    $("#b-amount").oninput = upd; upd();
  };
  draw();
  w.onclick = async (e) => {
    const el = e.target.closest("[data-buser],[data-bto],[data-bsign],[data-bcur],[data-btransfer],[data-m]");
    if (!el) return;
    if (el.dataset.m === "bg" && e.target !== el) return;
    if (el.dataset.m === "cancel" || el.dataset.m === "bg") return (w.innerHTML = "");
    const v = keep();
    if (el.dataset.buser) { st.user = el.dataset.buser; if (st.to === st.user) st.to = null; }
    if (el.dataset.bto) st.to = el.dataset.bto;
    if (el.dataset.bsign) st.sign = +el.dataset.bsign;
    if (el.dataset.bcur) st.cur = el.dataset.bcur;
    if ("btransfer" in el.dataset) st.transfer = !st.transfer;
    if (el.dataset.m === "save") {
      const amt = Math.abs(Math.round((parseFloat(v.amount) || 0) * 100) / 100);
      if (!amt) return ($("#b-err").textContent = "Впиши сумму");
      if (st.transfer && !st.to) return ($("#b-err").textContent = "Выбери, кому перевести");
      await rpc("adjust_balance", { p_user: st.user, p_amount: st.sign * amt, p_currency: st.cur, p_comment: v.c1.trim(),
        p_to: st.transfer ? st.to : null, p_comment_to: (v.c2.trim() || v.c1.trim()) });
      w.innerHTML = ""; toast("Записал"); return refresh();
    }
    draw(v);
  };
}

async function invite() {
  const code = await rpc("create_invite");
  // В программе своей ссылки нет: шлём, где скачать, и код.
  const link = window.nga ? `Качай NGA Team: ${DOWNLOAD_URL} . При регистрации введи код ${code}` : `${location.origin}${location.pathname}#invite=${code}`;
  const w = layer("modal");
  w.innerHTML = `<div class="modalw" data-m="bg"><div class="nt" style="width:520px"><h3>Приглашение</h3>
    <div class="hint" style="font-size:12.5px">Скинь ${window.nga ? "это" : "ссылку"} человеку. Код одноразовый: по нему можно зарегистрироваться один раз.</div>
    <input class="inp" id="inv-link" readonly value="${esc(link)}">
    <div class="hint">Или код вручную: <b style="color:var(--acc);font-family:var(--num)">${code}</b></div>
    <div class="ntf"><span class="sp"></span><div class="btn" data-m="cancel">Закрыть</div><div class="btn go" data-m="copy">Скопировать ссылку</div></div></div></div>`;
  w.onclick = async (e) => {
    const el = e.target.closest("[data-m]");
    if (!el || (el.dataset.m === "bg" && e.target !== el)) return;
    if (el.dataset.m === "copy") { $("#inv-link").select(); await navigator.clipboard.writeText(link).catch(() => document.execCommand("copy")); return toast("Ссылка скопирована"); }
    w.innerHTML = "";
  };
}

async function adminCall(body) {
  const { data, error } = await sb.functions.invoke("admin", { body });
  if (error) { let m = "Не получилось"; try { m = (await error.context.json()).error || m; } catch {} toast(m, true); throw error; }
  return data;
}

// ---------- загрузка на Google Drive ----------
// Диск по полочкам: Раздел / год / месяц задачи / #id задача. У старых задач без раздела — плоская папка, как было.
const MONTHS = ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
const DRIVE_CATS = ["Моушен", "Дизайн", "Рилсы", "Продвижение"];
const driveCats = () => [...new Set([...DRIVE_CATS, ...S.tasks.map((t) => t.drive_cat).filter(Boolean)])];
const catList = () => `<datalist id="dcats">${driveCats().map((c) => `<option value="${esc(c)}">`).join("")}</datalist>`;
const flatFolder = (t) => (t.zavod ? "Завод · " : "") + `#${t.id} ${t.title}`;
function drivePath(t) {
  if (!t.drive_cat) return [flatFolder(t)];
  const d = new Date(t.created_at);
  return [t.drive_cat, String(d.getFullYear()), `${String(d.getMonth() + 1).padStart(2, "0")} — ${MONTHS[d.getMonth()]}`, `#${t.id} ${t.title}`];
}
async function driveCall(body) {
  const token = (await sb.auth.getSession()).data.session.access_token;
  return fetch(DRIVE_URL, { method: "POST", body: JSON.stringify({ ...body, token }) }).then((r) => r.json());
}
async function openDrive(path) {
  toast("Открываю Диск…");
  const r = await driveCall({ action: "folder", path }).catch(() => ({}));
  if (!r.link) return toast(r.error === "Неизвестное действие" ? "Скрипт Диска ещё старый: обнови его, и папки начнут открываться" : `Диск: ${r.error || "нет связи"}`, true);
  window.open(r.link);
}
async function uploadFiles(list) {
  const t = S.tasks.find((x) => x.id === S.open);
  const call = driveCall;
  for (const file of list) {
    try {
      S.uploading = `${file.name}: готовлю…`; renderSheet();
      const s = await call({ action: "start", name: file.name, size: file.size, mime: file.type || "application/octet-stream", folder: flatFolder(t), path: drivePath(t), origin: location.origin });
      if (s.error || !s.url) throw new Error(s.error || "Drive не дал ссылку для загрузки");
      const CH = 8 * 1024 * 1024;
      let res;
      for (let o = 0; o < file.size || o === 0; o += CH) {
        const end = Math.min(o + CH, file.size);
        res = await fetch(s.url, { method: "PUT", headers: file.size ? { "Content-Range": `bytes ${o}-${end - 1}/${file.size}` } : {}, body: file.slice(o, end) });
        if (res.status !== 308 && !res.ok) throw new Error("Загрузка оборвалась, попробуй ещё раз");
        S.uploading = `${file.name}: ${Math.round((100 * end) / (file.size || 1))}%`; renderSheet();
        if (!file.size) break;
      }
      const meta = await res.json();
      const f = await call({ action: "finish", id: meta.id });
      if (f.error) throw new Error(f.error);
      const { error } = await sb.from("files").insert({ task_id: t.id, name: file.name.slice(0, 200), size: file.size, url: f.link, drive_id: meta.id });
      if (error) throw error;
      toast(`${file.name} загружен`);
    } catch (e) { toast(`${file.name}: ${errText(e)}`, true); }
  }
  S.uploading = ""; await refresh();
}

// ---------- шторка задачи ----------
const EV = { create: "Создал задачу", take: "Взял в работу", submit: "Сдал на проверку", fix: "Правки", accept: "Принято", comment: "Комментарий", recall: "Забрал обратно в работу" };
function fileIcon(name) {
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (["psd", "ai", "fig", "sketch"].includes(ext)) return ["psd", ext.toUpperCase()];
  if (["jpg", "jpeg", "png", "webp", "gif", "zip"].includes(ext)) return ["img", ext.toUpperCase()];
  if (["mp4", "mov", "webm"].includes(ext)) return ["vid", ext.toUpperCase()];
  if (ext === "pdf") return ["pdf", "PDF"];
  return ["img", "LINK"];
}

function renderSheet() {
  const w = layer("sheetw");
  const t = S.open && S.tasks.find((x) => x.id === S.open);
  if (!t) { w.innerHTML = ""; S.open = null; zvPlayer(null); zavodIdle(); return; }
  const me = S.me, a = S.people.get(t.assignee), boss = isBoss();
  const typing = w.querySelector("textarea")?.value || "";
  const cmt = w.querySelector("#cmt")?.value || "";
  let round = 0;
  const events = S.ev.map((e) => {
    const p = S.people.get(e.author);
    const label = e.kind === "fix" ? `Правки · круг ${++round}` : EV[e.kind];
    const cls = e.kind === "fix" ? "fix" : e.kind === "accept" ? "ok" : e.kind === "submit" ? "sub" : "";
    return `<div class="round ${cls}">${av(p) || `<span class="av a0">?</span>`}<div class="tx"><b>${esc(nameOf(p))} · ${label} · ${day(e.created_at)} ${time(e.created_at)}</b>${e.body ? `<p>${esc(e.body)}</p>` : ""}</div></div>`;
  }).join("");
  const files = S.files.map((f) => {
    const [c, l] = fileIcon(f.name);
    return `<a class="file" href="${esc(f.url)}" target="_blank" rel="noopener"><div class="ic ${c}">${l}</div><div style="min-width:0"><div class="nm">${esc(f.name)}</div><div class="sz">${size(f.size) ? size(f.size) + " · " : ""}${esc(nameOf(S.people.get(f.uploaded_by)))}</div></div></a>`;
  }).join("");

  // Шторка минимальная: главное сверху, остальное раскрывается кнопками.
  const F = S.fold, note = (ph) => `<textarea class="inp" placeholder="${ph}">${esc(typing)}</textarea>`;
  let foot = "";
  if (t.status === "open") foot = `<span class="hint">Свободная, бери</span><span class="sp"></span><div class="btn go" data-act="take">Взять задачу</div>`;
  else if (t.status === "work" && inTask(t, me.id))
    foot = `${F.note ? note("Что сделал и где лежит") : ""}<span class="lnk" data-fold="note">${F.note ? "убрать комментарий" : "+ комментарий к сдаче"}</span><span class="sp"></span><div class="btn go" data-act="submit">Сдать на проверку</div>`;
  else if (t.status === "review" && boss && (t.assignee !== me.id || me.role === "sensei")) {
    const c = S.stars ? calcXp(t, S.stars) : null;
    foot = `${F.fix ? note("Что поправить") : ""}
      <div class="rate">${[1, 2, 3, 4, 5].map((i) => `<span data-star="${i}" class="${i <= S.stars ? "on" : ""}">★</span>`).join("")}</div>
      <div class="calc" title="${c ? `${DIFF[t.difficulty][1]} × ${c.q} оценка × ${c.k} срок × ${c.r} правки` : ""}">${c ? `<b>+${c.xp} XP</b>` : "оценка"}</div><span class="sp"></span>
      <div class="btn bad" data-act="fix">${F.fix ? "Отправить на правки" : "На правки"}</div>
      <div class="btn go${S.stars ? "" : " off"}" data-act="accept">Принять</div>`;
  } else if (t.status === "review") foot = `<span class="hint">Ждёт проверки</span>${inTask(t, me.id) ? `<span class="sp"></span><div class="btn" data-act="recall">Забрать обратно в работу</div>` : ""}`;
  else if (t.status === "done") {
    const paid = S.ledger.filter((l) => l.task_id === t.id).reduce((s, l) => s + Number(l.amount), 0);
    foot = `<span class="hint">Принято ${"★".repeat(t.stars)} · +${t.xp} XP${paid ? ` · ${money(paid)} упало на балансы` : ""}</span>`;
  }
  else foot = `<span class="hint">В работе у ${esc(nameOf(a))}</span>`;

  const last = S.ev[S.ev.length - 1];
  const pct = cutPct(t, t.assignee || me.id), cut = Number(t.price) && pct > 0 && pct < 100;
  const long = (t.brief || "").length > 220 || (t.brief || "").split("\n").length > 4;
  const tg = (k, label, n) => `<span class="tg${F[k] ? " on" : ""}" data-fold="${k}">${label}${n ? `<i>${n}</i>` : ""}</span>`;
  w.innerHTML = `<div class="shade" data-act="close"></div><div class="sheet"><div class="scroll">
    <div class="top"><div style="flex:1;min-width:0"><div class="cap" style="color:var(--${t.status === "review" ? "ok" : t.status === "done" ? "blue" : "acc"})">${esc(t.client || "без клиента")} · ${STATUS[t.status]}</div><h2 style="margin-top:6px">${esc(t.title)}</h2></div>
      ${DRIVE_URL ? `<div class="btn" data-drive="${t.id}" title="Папка задачи на Диске">Диск</div>` : ""}
      <div class="btn" data-more="${t.id}" title="Ещё" style="width:36px;padding:0;justify-content:center">⋯</div>
      <div class="btn" data-act="close" style="width:36px;padding:0;justify-content:center">✕</div></div>
    <div class="facts2">
      <span>${a ? crewOf(t).map((p) => av(p, 20) + esc(nameOf(p))).join(" ") : "свободная"}</span>
      <span class="pr">${cut ? `<b>${priceIn(t, (t.price * pct) / 100)}</b><small>из ${priceShort(t)}</small>` : `<b>${priceFull(t)}</b>`}</span>
      <span style="color:var(--acc)">${DIFF[t.difficulty][0]} · ${DIFF[t.difficulty][1]} XP</span>
      <span class="${deadline(t)[0]}">${t.deadline ? `${CAL}${day(t.deadline)} ${time(t.deadline)}` : "без срока"}</span>
    </div>
    ${splitOf(t.id).length && Number(t.price) ? `<div class="hint">Делёжка: ${splitOf(t.id).map((x) => `${esc(nameOf(S.people.get(x.user_id)))} ${num(x.pct)}%`).join(" · ")}</div>` : ""}
    <div class="tz${long && !F.tz ? " clamp" : ""}" style="white-space:pre-wrap;user-select:text">${esc(t.brief) || "ТЗ пока нет"}</div>
    ${long ? `<span class="lnk" data-fold="tz" style="margin-top:-10px">${F.tz ? "свернуть ТЗ" : "развернуть ТЗ"}</span>` : ""}
    <div class="tgs">${tg("files", `${CLIP}Файлы`, S.files.length)}${tg("hist", "История", S.ev.length)}${tg("cmt", "Комментарий")}
      ${last && !F.hist ? `<span class="lastev">${esc(nameOf(S.people.get(last.author)))} · ${(EV[last.kind] || "").toLowerCase()} · ${time(last.created_at)}</span>` : ""}</div>
    ${F.files || S.uploading ? `<div class="fold">${files ? `<div class="files">${files}</div>` : ""}
      <div class="linkadd">${DRIVE_URL ? `<label class="btn go" style="cursor:pointer">${PLUS}Загрузить<input type="file" id="upl" multiple hidden></label>` : ""}
        <input class="inp" id="link" placeholder="${DRIVE_URL ? "или вставь ссылку" : "Вставь ссылку: Drive, Figma, облако…"}"><div class="btn" data-act="link">Добавить</div></div>
      <div class="hint"${S.uploading ? ` style="color:var(--acc)"` : ""}>${S.uploading ? "⇡ " + esc(S.uploading) : DRIVE_URL ? "Или перетащи файлы прямо в окно, лягут в Google Drive / NGA Team" : ""}</div></div>` : ""}
    ${F.hist ? `<div class="fold">${events || `<div class="empty">Пока пусто</div>`}</div>` : ""}
    ${F.cmt ? `<div class="cmt"><input class="inp" id="cmt" placeholder="Написать комментарий" value="${esc(cmt)}"><div class="btn" data-act="cmt">Отправить</div></div>` : ""}
  </div><div class="foot">${foot}</div></div>`;
  zvPlayer(t);
}

// Видос из коробки завода: плеер Диска слева от шторки. Живёт в своём слое, чтобы перерисовки шторки его не перезапускали.
function zvPlayer(t) {
  const vid = t?.zavod && [...S.files].reverse().find((f) => f.drive_id && fileIcon(f.name)[0] === "vid");
  const w = layer("zvplay"), src = vid ? `https://drive.google.com/file/d/${vid.drive_id}/preview` : "";
  if (!src) return (w.innerHTML = "");
  if (w.querySelector("iframe")?.getAttribute("src") === src) return;
  w.innerHTML = `<div class="zv-play"><div class="cap">${esc(vid.name)}</div><iframe src="${esc(src)}" allow="autoplay; fullscreen" allowfullscreen></iframe></div>`;
}

// ---------- свои окна вместо системных confirm/prompt ----------
// ask({title, text}) -> true/false;  ask({title, input:{...}}) -> строка или null
function ask({ title, text = "", input = null, ok = "Ок", danger = false }) {
  return new Promise((resolve) => {
    const w = layer("askw");
    w.innerHTML = `<div class="modalw" data-m="bg" style="z-index:45"><div class="nt" style="width:440px"><h3>${esc(title)}</h3>
      ${text ? `<div class="hint" style="font-size:13px;line-height:1.5">${esc(text)}</div>` : ""}
      ${input ? `<input class="inp" id="ask-in" type="${input.type || "text"}" placeholder="${esc(input.placeholder || "")}" autocomplete="off">` : ""}
      <div class="ntf"><span class="sp"></span><div class="btn" data-m="no">Отмена</div><div class="btn ${danger ? "bad" : "go"}" data-m="yes">${esc(ok)}</div></div></div></div>`;
    const inp = $("#ask-in");
    const key = (e) => {
      if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); done(true); }
      if (e.key === "Escape") { e.stopPropagation(); done(false); }
    };
    const done = (yes) => { w.innerHTML = ""; document.removeEventListener("keydown", key, true); resolve(input ? (yes ? inp.value : null) : yes); };
    document.addEventListener("keydown", key, true);
    w.onclick = (e) => {
      const el = e.target.closest("[data-m]");
      if (el?.dataset.m === "yes") done(true);
      else if (el?.dataset.m === "no" || e.target === el) done(false);
    };
    inp?.focus();
  });
}

// ---------- анимация в центре ----------
async function collapseSheet() {
  $("#sheetw .sheet")?.classList.add("out"); $("#sheetw .shade")?.classList.add("out");
  await new Promise((r) => setTimeout(r, 380));
  S.open = null; renderSheet();
}
function celebrate(img, title, sub) {
  if (!SET.anim) return toast(`${title} ${sub}`);
  const w = layer("celew");
  const sparks = Array.from({ length: 12 }, (_, i) => `<i class="spk" style="--a:${i * 30}deg"></i>`).join("");
  w.innerHTML = `<div class="cele"><div class="box"><div class="glow"></div><div class="ring"></div><div class="ring r2"></div>${sparks}
    <img src="grace/${img}.png" alt=""><h1>${esc(title)}</h1><p>${esc(sub)}</p></div></div>`;
  const el = w.firstElementChild;
  const bye = () => { if (el.classList.contains("bye")) return; el.classList.add("bye"); setTimeout(() => el.remove(), 450); };
  el.onclick = bye; setTimeout(bye, 2200);
}

function fight(title, sub, outcome = "win", who = S.me) {
  if (!SET.anim) return toast(`${title} ${sub}`);
  const w = layer("celew");
  w.innerHTML = `<div class="cele${outcome === "fix" ? " fixm" : ""}"><div class="box"><div class="glow"></div><canvas class="pix" width="532"></canvas><h1>${esc(title)}</h1><p>${esc(sub)}</p></div></div>`;
  const el = w.firstElementChild;
  play(el.querySelector("canvas"), persOpts(who, outcome));
  const bye = () => { if (el.classList.contains("bye")) return; el.classList.add("bye"); setTimeout(() => el.remove(), 450); };
  el.onclick = bye; setTimeout(bye, 2700);
}

async function sheetAct(act) {
  const t = S.tasks.find((x) => x.id === S.open);
  const text = $("#sheetw textarea")?.value.trim() || "";
  if (act === "close") { S.open = null; return renderSheet(); }
  if (act === "edit") return newTask(t);
  if (act === "take") { await rpc("take_task", { p_task: t.id }); sfx("take"); await collapseSheet(); fight("Задача твоя!", `«${t.title}» · погнали`); }
  if (act === "recall") { await rpc("recall_task", { p_task: t.id }); sfx("fix"); toast("Вернул в работу: дорабатывай и сдавай снова"); }
  if (act === "submit") { await rpc("submit_task", { p_task: t.id, p_body: text }); sfx("send"); await collapseSheet(); fight("Сдано на проверку!", `«${t.title}» · ждём вердикт`); }
  if (act === "fix") {
    if (!S.fold.fix) { S.fold.fix = true; renderSheet(); return $("#sheetw textarea")?.focus(); }
    if (!text) { $("#sheetw textarea")?.focus(); return toast("Напиши, что поправить", true); }
    await rpc("request_fix", { p_task: t.id, p_body: text }); sfx("fix"); await collapseSheet(); fight("Отправил на правки", `«${t.title}» · ${nameOf(S.people.get(t.assignee))} уже видит`, "fix");
  }
  if (act === "accept") {
    if (!S.stars) return toast("Поставь оценку звёздами", true);
    const xp = await rpc("accept_task", { p_task: t.id, p_stars: S.stars });
    sfx("win"); await collapseSheet(); fight("Принято!", `${nameOf(S.people.get(t.assignee))}: ${"★".repeat(S.stars)} · +${xp} XP${Number(t.price) ? ` · ${priceFull(t)}` : ""}`);
  }
  if (act === "del") {
    if (!(await ask({ title: "Удалить задачу?", text: `«${t.title}» удалится вместе с файлами в списке и историей. Вернуть не получится.`, ok: "Удалить", danger: true }))) return;
    const { error } = await sb.from("tasks").delete().eq("id", t.id);
    if (error) return toast(errText(error), true);
    S.open = null; toast("Задача удалена");
  }
  if (act === "link") {
    const url = $("#link").value.trim();
    if (!/^https?:\/\//i.test(url)) return toast("Нужна ссылка, начинается с http", true);
    let name;
    try { const u = new URL(url); name = decodeURIComponent(u.pathname.split("/").filter(Boolean).pop() || u.hostname); } catch { name = url; }
    if (/drive\.google|docs\.google/.test(url)) name = "Google Drive · " + name.slice(0, 20);
    const { error } = await sb.from("files").insert({ task_id: t.id, name: name.slice(0, 80), url });
    if (error) return toast(errText(error), true);
  }
  if (act === "cmt") {
    const body = $("#cmt").value.trim();
    if (!body) return;
    const { error } = await sb.from("task_events").insert({ task_id: t.id, kind: "comment", body });
    if (error) return toast(errText(error), true);
    $("#cmt").value = "";
  }
  if ($("#sheetw textarea") && ["submit", "fix", "accept"].includes(act)) $("#sheetw textarea").value = "";
  S.stars = 0;
  await refresh();
}

async function openTask(id) {
  if (S.open !== id) sfx("open");
  S.open = id; S.stars = 0; S.fold = S.tasks.find((x) => x.id === id)?.zavod ? { files: true } : {};
  layer("sheetw").innerHTML = "";
  await loadSheet();
  renderSheet();
}

// ---------- новая задача ----------
function newTask(edit) {
  const pick = { who: edit ? edit.assignee : null, diff: edit ? edit.difficulty : 2, cur: edit ? edit.currency : "RUB",
    cid: edit?.client_id || null, ad: edit?.ad || null,
    split: new Map(edit ? splitOf(edit.id).map((x) => [x.user_id, String(Number(x.pct))]) : []) };
  const people = [...S.people.values()];
  const w = layer("modal");
  const draw = () => {
    w.innerHTML = `<div class="modalw" data-m="bg"><div class="nt">
      <h3>${edit ? "Править задачу" : "Новая задача"}</h3>
      <div class="two"><div class="fld"><span class="cap">Что сделать</span><input class="inp" id="nt-title" placeholder="Обложки шортсов, пачка из 5"></div>
        <div class="fld"><span class="cap">Клиент</span><select class="inp" id="nt-cid"><option value="">без клиента (по личному %)</option>
          ${["Новые", "Старые"].map((g, i) => `<optgroup label="${g}">${S.clients.filter((c) => c.is_new === !i).map((c) => `<option value="${c.id}"${pick.cid === c.id ? " selected" : ""}>${esc(c.name)}</option>`).join("")}</optgroup>`).join("")}</select>
          ${pick.cid ? "" : `<input class="inp" id="nt-client" placeholder="или просто название проекта" style="margin-top:6px">`}</div></div>
      <div class="fld"><span class="cap">ТЗ</span><textarea class="inp" id="nt-brief" style="height:84px;line-height:1.5" placeholder="Что, в каком стиле, размеры, где рефы"></textarea></div>
      <div class="fld"><span class="cap">Раздел на Диске · файлы лягут в «раздел / год / месяц / задача»</span><input class="inp" id="nt-cat" list="dcats" placeholder="Дизайн">${catList()}</div>
      <div class="fld"><span class="cap">Кому</span><div class="who2">
        <span class="chip free${pick.who === null ? " on" : ""}" data-who="">Свободная, кто возьмёт</span>
        ${people.map((p) => `<span class="chip${pick.who === p.id ? " on" : ""}" data-who="${p.id}">${av(p)}${p.id === S.me.id ? "Себе" : esc(p.name)}</span>`).join("")}
      </div></div>
      <div class="three">
        <div class="fld"><span class="cap">Сложность</span><div class="seg">${[1, 2, 3].map((d) => `<span data-diff="${d}" class="${pick.diff === d ? "on" : ""}">${DIFF[d][0]}</span>`).join("")}</div></div>
        <div class="fld"><span class="cap">Цена <span id="nt-usd" style="color:var(--acc)"></span></span><div style="display:flex;gap:8px"><input class="inp" id="nt-price" type="number" min="0" step="any" placeholder="3000">
          <div class="seg">${Object.entries(CUR).map(([k, c]) => `<span data-cur="${k}" class="${pick.cur === k ? "on" : ""}">${c}</span>`).join("")}</div></div></div>
        <div class="fld"><span class="cap">Срок</span><input class="inp" id="nt-dl" type="datetime-local"></div>
      </div>
      <div class="fld"><span class="cap">Поделить между (необязательно, иначе всё исполнителю)</span><div class="who2">
        ${people.map((p) => `<span class="chip${pick.split.has(p.id) ? " on" : ""}" data-sp="${p.id}">${av(p)}${esc(p.name)}</span>`).join("")}</div>
        ${pick.split.size ? `<div class="who2" style="margin-top:8px">${[...pick.split].map(([id, pct]) => `<span class="chip on" style="gap:6px">${esc(S.people.get(id)?.name)}
          <input class="inp" data-pct="${id}" type="number" min="1" max="100" value="${esc(pct)}" style="width:64px;padding:4px 8px">%</span>`).join("")}<span class="hint" id="nt-sum"></span></div>` : ""}</div>
      ${pick.cid ? `<div class="fld"><span class="cap">Арт.дир</span><select class="inp" id="nt-ad"><option value="">${esc(senseiName())}</option>
        ${people.filter((p) => p.role !== "sensei").map((p) => `<option value="${p.id}"${pick.ad === p.id ? " selected" : ""}>${esc(p.name)}</option>`).join("")}</select></div>
        <div class="roles2" id="nt-roles"></div>` : ""}
      <div class="err" id="nt-err"></div>
      <div class="ntf"><span class="hint">${BELL}<span id="nt-hint"></span></span><span class="sp"></span>
        <div class="btn" data-m="cancel">Отмена</div><div class="btn go" data-m="save">${edit ? "Сохранить" : "Выдать задачу"}</div></div>
    </div></div>`;
  };
  const keep = () => {
    w.querySelectorAll("[data-pct]").forEach((i) => pick.split.set(i.dataset.pct, i.value));
    if ($("#nt-cid")) pick.cid = Number($("#nt-cid").value) || null;
    if ($("#nt-ad")) pick.ad = $("#nt-ad").value || null;
    return ["title", "client", "brief", "price", "dl", "cat"].reduce((o, k) => ((o[k] = $("#nt-" + k)?.value ?? ""), o), {});
  };
  const live = () => {
    const pr = parseFloat($("#nt-price").value) || 0;
    $("#nt-usd").textContent = pick.cur !== "USD" && pr ? `≈ ${money(inUsd(pr, pick.cur))}` : "";
    const sum = [...w.querySelectorAll("[data-pct]")].reduce((s, i) => s + (parseFloat(i.value) || 0), 0);
    if ($("#nt-sum")) $("#nt-sum").textContent = `вместе ${num(sum)}%${sum === 100 ? " ✓" : " (нужно 100)"}`;
    if (!$("#nt-roles")) return;
    keep();
    const sp = [...pick.split].map(([user_id, pct]) => ({ user_id, pct: parseFloat(pct) || 0 }));
    const R = rolePay({ id: -1, client_id: pick.cid, assignee: pick.who, ad: pick.ad }, null, sp), cur = { currency: pick.cur };
    const line = (name, pct, what, me) => `<span${me ? ' class="rme"' : ""}><b>${name}</b> ${num(pct)}%${pr ? ` · ${priceIn(cur, pr * pct / 100)}` : ""}<i>${what}</i></span>`;
    let rest = 100;
    const rows = [...R].filter(([id]) => S.people.get(id)?.role !== "sensei").map(([id, x]) => { rest -= x.pct; return line(esc(S.people.get(id)?.name), x.pct, x.what.join(" + ")); });
    if (!pick.who && !sp.length) { rows.push(line("Кто возьмёт", 30, "сделал · спецу 40%")); rest -= 30; }
    $("#nt-roles").innerHTML = rows.join("") + line(esc(senseiName()), rest, "остальное: арт.дир + бренд", true);
  };
  w.oninput = live;
  w.onchange = (e) => { if (["nt-cid", "nt-ad"].includes(e.target.id)) { const v = keep(); draw(); restore(v); hint(); live(); } };
  const restore = (v) => { for (const k in v) { const i = $("#nt-" + k); if (i) i.value = v[k]; } };
  const hint = () => {
    const p = S.people.get(pick.who);
    $("#nt-hint").textContent = edit && pick.who === edit.assignee ? "" : p ?(p.id === S.me.id ? "Задача сразу твоя" : `Аларм сразу прилетит: ${p.name}`) : "Аларм прилетит всей команде";
  };
  draw(); hint(); $("#nt-title").focus();
  if (edit) restore({ title: edit.title, client: edit.client, brief: edit.brief, price: Number(edit.price) || "", dl: localInput(edit.deadline), cat: edit.drive_cat || "" });
  else $("#nt-cat").value = "Дизайн";
  live();
  w.onclick = async (e) => {
    const el = e.target.closest("[data-who],[data-diff],[data-cur],[data-sp],[data-m]");
    if (!el) return;
    if (el.dataset.m === "bg" && e.target !== el) return;
    if (el.dataset.m === "cancel" || el.dataset.m === "bg") return (w.innerHTML = "");
    if ("who" in el.dataset || "diff" in el.dataset || el.dataset.cur || el.dataset.sp) {
      const v = keep();
      if ("who" in el.dataset) pick.who = el.dataset.who || null;
      if (el.dataset.diff) pick.diff = +el.dataset.diff;
      if (el.dataset.cur) pick.cur = el.dataset.cur;
      if (el.dataset.sp) { if (pick.split.has(el.dataset.sp)) pick.split.delete(el.dataset.sp); else pick.split.set(el.dataset.sp, ""); }
      draw(); restore(v); hint(); live(); return;
    }
    if (el.dataset.m === "save") {
      const v = keep();
      if (!v.title.trim()) return ($("#nt-err").textContent = "Впиши, что сделать");
      const split = [...pick.split].map(([user_id, pct]) => ({ user_id, pct: parseFloat(pct) || 0 }));
      if (split.length && split.reduce((s, x) => s + x.pct, 0) !== 100) return ($("#nt-err").textContent = "Проценты в делёжке должны давать ровно 100");
      el.classList.add("off");
      try {
        const args = { p_title: v.title, p_client: pick.cid ? S.clients.find((c) => c.id === pick.cid)?.name : v.client, p_brief: v.brief, p_difficulty: pick.diff,
          p_price: Math.max(0, Math.round((parseFloat(v.price) || 0) * 100) / 100), p_currency: pick.cur,
          p_deadline: v.dl ? new Date(v.dl).toISOString() : null, p_assignee: pick.who, p_split: split };
        const id = edit ? (await rpc("update_task", { p_task: edit.id, ...args }), edit.id) : await rpc("create_task", args);
        if ((v.cat.trim() || null) !== (edit?.drive_cat || null)) await rpc("set_task_drive", { p_task: id, p_cat: v.cat });
        if (pick.cid || edit?.client_id) await rpc("set_task_client", { p_task: id, p_client: pick.cid, p_ad: pick.cid ? pick.ad : null });
        w.innerHTML = ""; toast(edit ? "Сохранил" : "Задача выдана"); await refresh();
      } catch { el.classList.remove("off"); }
    }
  };
}

// ---------- алармы ----------
const NOTE_IC = { task: ["task", PLUS], take: ["task", PLUS], submit: ["ok", "✓"], fix: ["fix", "✎"], accept: ["ok", "★"], money: ["ok", "₽"], recall: ["fix", "↩"] };
const NOTE_TITLE = { task: "Новая задача", take: "Задачу взяли", submit: "Сдали на проверку", fix: "Правки", accept: "Работу приняли", money: "Баланс изменился", recall: "Забрали с проверки" };
function ago(d) {
  const m = Math.round((Date.now() - new Date(d)) / 6e4);
  if (m < 1) return "только что"; if (m < 60) return `${m} мин назад`;
  if (m < 1440) return `${Math.round(m / 60)} ч назад`; return day(d);
}
function renderBell() {
  const w = layer("npw");
  if (!S.bell) return (w.innerHTML = "");
  w.innerHTML = `<div class="np"><div class="hh"><b>Алармы</b><span>${S.notes.length ? "" : "пока тихо"}</span></div>
    ${S.notes.map((n) => {
      const [c, i] = NOTE_IC[n.kind] || ["task", "•"];
      return `<div class="ni${n.read ? "" : " new"}" data-n="${n.task_id ?? ""}"><div class="ic ${c}" style="font:600 14px var(--num)">${i}</div><div class="tx">${esc(n.body)}<small>${ago(n.created_at)}</small></div></div>`;
    }).join("")}</div>`;
}
async function toggleBell() {
  S.bell = !S.bell;
  $("#mm").hidden = true;
  render();
  if (S.bell && S.notes.some((n) => !n.read)) {
    await sb.rpc("mark_read");
    setTimeout(() => { S.notes.forEach((n) => (n.read = true)); }, 0);
  }
}
function pop(n) {
  // Важные новости для тебя: ещё и анимация в центре.
  sfx(n.kind === "money" ? "coin" : "ping");
  if (n.kind === "accept") celebrate("win", "Работу приняли!", n.body);
  if (n.kind === "money" && /Баланс \+/.test(n.body)) celebrate("happy", "Деньги пришли!", n.body);
  const w = layer("popw");
  w.innerHTML = `<div class="pop"><div class="gi"><img src="grace/hi.png" alt=""></div><div class="tx"><b>${NOTE_TITLE[n.kind] || "Аларм"}</b>${esc(n.body)}
    <div class="row2">${n.task_id ? `<div class="btn go" data-pop="${n.task_id}">Открыть</div>` : ""}<div class="btn" data-pop="">Ок</div></div></div></div>`;
  clearTimeout(pop.t); pop.t = setTimeout(() => (w.innerHTML = ""), 15000);
  if (SET.notif && !document.hasFocus() && window.Notification?.permission === "granted") {
    const sys = new Notification(NOTE_TITLE[n.kind] || "NGA Team", { body: n.body, icon: "grace/hi.png", tag: "nga-" + n.id });
    sys.onclick = () => { window.focus(); if (n.task_id) openTask(n.task_id); sys.close(); };
  }
}

// ---------- вход ----------
function showLogin() {
  $("#side").hidden = true; $("#main").hidden = true;
  const invite = new URLSearchParams(location.hash.slice(1)).get("invite") || "";
  let reg = !!invite;
  const w = layer("loginw");
  const draw = () => {
    w.innerHTML = `<div class="login"><form class="lbox" id="lf" autocomplete="on">
      <img class="gimg" src="grace/hi.png" alt="">
      <h2>NGA Team</h2><small>${reg ? "Регистрация по приглашению" : "Вход для своих"}</small>
      ${reg ? `<input class="inp" id="l-name" placeholder="Имя, как тебя звать в команде" autocomplete="nickname">` : ""}
      <input class="inp" id="l-login" placeholder="Логин (латиница)" autocomplete="username" autocapitalize="off">
      <input class="inp" id="l-pass" type="password" placeholder="Пароль" autocomplete="${reg ? "new-password" : "current-password"}">
      ${reg ? `<input class="inp" id="l-inv" placeholder="Инвайт-код" value="${esc(invite)}">` : ""}
      <div class="err" id="l-err"></div>
      <button class="btn go" type="submit">${reg ? "Зарегистрироваться" : "Войти"}</button>
      <div class="sw" id="l-sw">${reg ? "Уже есть аккаунт? <b>Войти</b>" : "Есть приглашение? <b>Регистрация</b>"}</div>
      ${canSwitch() ? `<div class="sw">Вернуться: ${Object.entries(accs()).map(([id, a]) => `<b data-acc="${id}">${esc(a.name)}</b>`).join(" · ")}</div>` : ""}
    </form></div>`;
    $("#l-sw").onclick = () => { reg = !reg; draw(); };
    w.querySelectorAll("[data-acc]").forEach((b) => (b.onclick = () => switchTo(b.dataset.acc)));
    $("#lf").onsubmit = submit;
  };
  async function submit(e) {
    e.preventDefault();
    const login = $("#l-login").value.trim().toLowerCase(), password = $("#l-pass").value;
    const err = (m) => ($("#l-err").textContent = m);
    const btn = $("#lf button"); btn.classList.add("off");
    try {
      if (reg) {
        const { data, error } = await sb.functions.invoke("signup", { body: { login, password, name: $("#l-name").value, invite: $("#l-inv").value } });
        if (error) { let m = "Не получилось"; try { m = (await error.context.json()).error || m; } catch {} return err(m); }
        if (data?.error) return err(data.error);
      }
      const { error } = await sb.auth.signInWithPassword({ email: `${login}@${LOGIN_DOMAIN}`, password });
      if (error) return err("Неверный логин или пароль");
      history.replaceState(null, "", location.pathname);
      w.innerHTML = "";
      await start();
    } finally { btn.classList.remove("off"); }
  }
  draw();
}

// ---------- быстрая смена аккаунта (временно, для теста беты) ----------
// Помним сессии всех, кто входил на этом компе. Кнопку видно, только если среди них есть Сенсей.
const ACC_KEY = "nga-accounts";
const SB_KEY = `sb-${new URL(SUPABASE_URL).hostname.split(".")[0]}-auth-token`;
const accs = () => JSON.parse(LS.getItem(ACC_KEY) || "{}");
const saveAccs = (a) => LS.setItem(ACC_KEY, JSON.stringify(a));
const canSwitch = () => Object.values(accs()).some((a) => a.role === "sensei");
function rememberMe(session) {
  if (!S.me || session?.user?.id !== S.me.id) return;
  const a = accs();
  a[S.me.id] = { name: S.me.name, role: S.me.role, access_token: session.access_token, refresh_token: session.refresh_token };
  saveAccs(a);
}
sb.auth.onAuthStateChange((_ev, session) => rememberMe(session));
async function switchTo(id) {
  const t = accs()[id];
  const { error } = await sb.auth.setSession({ access_token: t.access_token, refresh_token: t.refresh_token });
  if (error) { const a = accs(); delete a[id]; saveAccs(a); return toast("Вход в этот аккаунт устарел, зайди в него заново", true); }
  location.reload();
}
function addAccount() { LS.removeItem(SB_KEY); location.reload(); } // без signOut: он бы убил сохранённую сессию
function switchMenu() {
  const w = layer("modal");
  const list = Object.entries(accs()).map(([id, a]) => `<div class="btn${id === S.me.id ? " go" : ""}" data-sw="${id}" style="justify-content:flex-start">${esc(a.name)} · ${{ sensei: "сенсей", admin: "админ", worker: "исполнитель" }[a.role]}</div>`).join("");
  w.innerHTML = `<div class="modalw" data-m="bg"><div class="nt" style="width:360px"><h3>Войти как</h3>
    <div style="display:flex;flex-direction:column;gap:8px">${list}<div class="btn" data-sw="+">${PLUS}Добавить аккаунт</div></div></div></div>`;
  w.onclick = (e) => {
    const b = e.target.closest("[data-sw]");
    if (b) return b.dataset.sw === "+" ? addAccount() : b.dataset.sw === S.me.id ? (w.innerHTML = "") : switchTo(b.dataset.sw);
    if (e.target.dataset.m === "bg") w.innerHTML = "";
  };
}

// ---------- меню по правой кнопке ----------
function ctxMenu(x, y, items) {
  const w = layer("ctxw");
  w.innerHTML = `<div class="ctx">${items.map((it, i) => it === "-" ? "<hr>" : `<div class="ci${it[2] ? " " + it[2] : ""}" data-ci="${i}">${esc(it[0])}</div>`).join("")}</div>`;
  const m = w.firstElementChild, r = m.getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + "px";
  m.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + "px";
  sfx("tick");
  w.onclick = (e) => { const c = e.target.closest("[data-ci]"); w.innerHTML = ""; if (c) items[+c.dataset.ci][1](); };
}
async function taskAct(t, act) { const was = S.open; S.open = t.id; await sheetAct(act); if (S.open === t.id) S.open = was; }
function taskMenu(t) {
  const me = S.me, boss = isBoss(), it = [["Открыть", () => openTask(t.id)]];
  if (t.status === "open") it.push(["Взять задачу", () => taskAct(t, "take")]);
  if (t.status === "work" && inTask(t, me.id)) it.push(["Сдать на проверку", () => taskAct(t, "submit")]);
  if (t.status === "review" && inTask(t, me.id)) it.push(["Забрать обратно в работу", () => taskAct(t, "recall")]);
  if (t.status === "review" && boss) it.push(["Проверить и оценить", () => openTask(t.id)]);
  if (boss && t.status !== "done") it.push(["Править", () => newTask(t)]);
  if (DRIVE_URL) it.push(["Папка на Диске", () => openDrive(drivePath(t))]);
  it.push(["Скопировать название", () => navigator.clipboard.writeText(t.title).then(() => toast("Скопировал"))]);
  if (boss) it.push("-", [t.zavod ? "Удалить коробку" : "Удалить задачу", () => taskAct(t, "del"), "bad"]);
  return it;
}
// ПКМ по строке или карточке: её же кнопки становятся пунктами меню
const ROWS = ".q,.rv,.cr,.item,.ni,.arow";
function rowMenu(row) {
  const it = [...row.querySelectorAll(".btn,.tog,[data-cmove],[data-cdel]")].filter((b) => b.offsetParent).map((b) => {
    let l = b.textContent.trim().replace(/\s+/g, " ");
    if (b.classList.contains("tog")) l = `${b.closest(".togl")?.textContent.trim() || b.title || "Переключатель"}: ${b.classList.contains("on") ? "выключить" : "включить"}`;
    else if (l === "×") l = "Удалить";
    else if (l === "✎") l = "Править";
    else if (/^[\d.,%\s$₽₴]+$/.test(l)) l = `${b.dataset.share ? "Личный процент" : b.title || "Значение"}: ${l}`;
    else if (/🪙|💎/.test(l)) l = `Купить за ${l}`;
    return [l.charAt(0).toUpperCase() + l.slice(1), () => b.click(), /^(удал|убрать|нет)/i.test(l) ? "bad" : ""];
  });
  if (!it.length && row.matches("[data-n]")) it.push(["Открыть", () => row.click()]);
  return it.length ? it : null;
}
function personMenu(p) {
  const it = [["Профиль", () => { S.view = "profile"; S.prof = p.id; S.open = null; render(); }]];
  if (S.me.role === "sensei" && p.role !== "sensei") it.push(["Изменить баланс", () => balanceModal(p.id)], ["Личный процент", () => askShare(p)]);
  return it;
}
async function askShare(p) {
  const v = await ask({ title: `Личный процент: ${p.name}`, text: `Сколько % от цены задачи получает человек (сейчас ${num(p.share)}%). Остальное остаётся тебе.`, input: { type: "number", placeholder: "например 70" }, ok: "Сохранить" });
  if (v === null || v === "") return;
  await rpc("set_share", { p_user: p.id, p_share: Number(v) }); toast(`${p.name}: ${num(v)}% от задач`); return refresh();
}
document.addEventListener("contextmenu", (e) => {
  const prow = e.target.closest("[data-prow]"), psec = e.target.closest("[data-psec]");
  if (S.me && (prow || psec)) {
    e.preventDefault(); document.activeElement?.blur(); // недописанная ячейка сохранится до действия из меню
    const [a, b] = (prow ? prow.dataset.prow : psec.dataset.psec).split(".").map(Number);
    const items = prow ? priceRowMenu(a, b) : priceSecMenu(a);
    priceRowMenu.x = e.clientX; priceRowMenu.y = e.clientY;
    return items && ctxMenu(e.clientX, e.clientY, items);
  }
  if (e.target.closest("input,textarea")) return;
  e.preventDefault();
  if (!S.me) return;
  const t = e.target.closest("[data-t],[data-zb]"), p = e.target.closest("[data-prof]"), row = e.target.closest(ROWS);
  let items;
  if (t) items = taskMenu(S.tasks.find((x) => x.id === +(t.dataset.t || t.dataset.zb)));
  else if (p) { items = personMenu(S.people.get(p.dataset.prof)); const r = row && rowMenu(row); if (r) items.push("-", ...r); }
  else if (row) items = rowMenu(row);
  else if (e.target.closest("#main") && S.view === "board") items = [...(isBoss() ? [["Новая задача", () => newTask()]] : []), ["Календарь", calModal], ["Обновить", refresh]];
  else if (e.target.closest("#main") && S.view === "zavod") items = [...(isBoss() ? [["Отправить посылку", zavodSend]] : []), ...(DRIVE_URL ? [["Папка на Диске", () => openDrive([])]] : []), ["Обновить", refresh]];
  else if (e.target.closest("#main")) items = [["Обновить", refresh]];
  if (items) ctxMenu(e.clientX, e.clientY, items);
});
document.addEventListener("mousedown", (e) => { if (!e.target.closest(".ctx")) close("ctxw"); }, true);

// ---------- запуск ----------
async function start() {
  await sb.rpc("challenges_tick"); // вытянуть вызовы на сегодня и начислить премии, если начался новый месяц
  if (!start.tick) start.tick = setInterval(() => sb.rpc("challenges_tick").then(refresh), 30 * 6e4);
  await loadAll();
  if (!S.me) {
    // Выкидываем только если база прямо сказала «вход недействителен» или профиля нет.
    // Сеть отвалилась (запуск до Wi-Fi, после сна) — не выходим, а пробуем снова: раньше тут терялся вход.
    const { data, error } = await sb.auth.getUser();
    if ([401, 403].includes(error?.status) || (data?.user && S.people.size)) { window.nga?.log?.(`выход: ${error?.status || "нет профиля"}`); await sb.auth.signOut({ scope: "local" }); return showLogin(); }
    toast("Нет связи с базой, пробую снова…", true);
    return setTimeout(start, 5000);
  }
  rememberMe((await sb.auth.getSession()).data.session);
  sb.functions.invoke("rates").then(({ data }) => { if (data?.ok && !data.fresh) refresh(); }); // курс обновляется не чаще раза в 6 ч
  $("#switch").hidden = !canSwitch();
  $("#side").hidden = false; $("#main").hidden = false;
  render();
  if (!start.live) { live(); start.live = true; }
}

document.addEventListener("click", async (e) => {
  if (window.Notification?.permission === "default") Notification.requestPermission();
  if (e.target.closest("#meb")) { $("#mm").hidden = !$("#mm").hidden; if (S.bell) { S.bell = false; renderBell(); } return; }
  if (!e.target.closest("#mm")) $("#mm").hidden = true; else if (e.target.closest("a,[data-v]")) setTimeout(() => ($("#mm").hidden = true));
  const bf = e.target.closest("[data-bf]");
  if (bf) { BF[bf.dataset.bf] = !BF[bf.dataset.bf]; LS.setItem("nga-bfold", JSON.stringify(BF)); sfx("tick"); return render(); }
  const el = e.target.closest("[data-v],[data-tab],[data-t],[data-act],[data-star],[data-n],[data-pop],[data-period],[data-role],[data-pm],[data-reset],[data-remove],#bell,#newtask,#logout,#switch,#settings,[data-share],[data-qsub],[data-qok],[data-qno],#qbuild,#qdeck,#qtiers,#invite,#chpass,[data-prof],[data-rl],[data-cls],[data-look],[data-demo],[data-buy],[data-eq],#xchg,#econsave,#ek-ex,[data-fold],[data-more],[data-wk],[data-day],[data-cal],#zsend,[data-drive],[data-mn]");
  if (!el) {
    if (S.bell && !e.target.closest(".np")) { S.bell = false; render(); }
    return;
  }
  try {
    if (el.id === "bell") return toggleBell();
    if (S.bell && !el.closest(".np")) S.bell = false;
    if (el.id === "newtask") return newTask();
    if (el.id === "zsend") return zavodSend();
    if (el.dataset.drive) return openDrive(el.dataset.drive === "root" ? [] : drivePath(S.tasks.find((x) => x.id === +el.dataset.drive)));
    if (el.dataset.mn) {
      const [uid, v] = el.dataset.mn.split(":"), M = structuredClone(S.cfg.menus || {}), h = new Set(M[uid] || []);
      h.has(v) ? h.delete(v) : h.add(v); M[uid] = [...h];
      await rpc("set_setting", { p_key: "menus", p_value: M }); sfx("tick"); return refresh();
    }
    if (el.id === "logout") { const a = accs(); delete a[S.me.id]; saveAccs(a); await sb.auth.signOut(); return location.reload(); }
    if (el.id === "switch") return switchMenu();
    if (el.id === "settings") return settingsModal();
    if (el.dataset.fold) { S.fold[el.dataset.fold] = !S.fold[el.dataset.fold]; sfx("tick"); renderSheet(); if (el.dataset.fold === "cmt") $("#cmt")?.focus(); return; }
    if (el.dataset.more) { const r = el.getBoundingClientRect(); return ctxMenu(r.right - 200, r.bottom + 6, taskMenu(S.tasks.find((x) => x.id === +el.dataset.more)).slice(1)); }
    if (el.dataset.wk) { S.week += Number(el.dataset.wk); sfx("tick"); return render(); }
    if ("day" in el.dataset) { S.day = S.day === el.dataset.day ? null : el.dataset.day; sfx("tick"); return render(); }
    if (el.dataset.cal) return calModal();
    if (el.dataset.v || el.dataset.tab || el.dataset.period) sfx("tick");
    if (el.dataset.v) { if (el.dataset.v !== S.view) HIST.push(S.view); S.view = el.dataset.v; S.open = null; if (el.dataset.v === "profile") S.prof = S.me.id; return render(); }
    if (el.dataset.prof) { S.view = "profile"; S.prof = el.dataset.prof; return render(); }
    if (el.dataset.demo) { const p = S.people.get(el.dataset.demo), c = lookOf(p); return fight(c.name, `${WEAPONS[c.weapon]} · вот так ${p.id === S.me.id ? "ты бьёшь" : "бьёт " + p.name}`, "win", p); }
    if (el.dataset.rl) {
      const p = S.people.get(el.dataset.rl), k = el.dataset.rk, r = [...rolesOf(p)];
      if (r.includes(k)) r.splice(r.indexOf(k), 1); else if (r.length >= 3) return toast("Не больше трёх ролей", true); else r.push(k);
      await rpc("set_roles", { p_user: p.id, p_roles: r }); sfx("tick"); toast(`${p.name}: ${classOf(r, S.cfg.classes).name}`); return refresh();
    }
    if (el.dataset.cls) return classModal(el.dataset.cls);
    if (el.dataset.look) return lookModal(el.dataset.look);
    if (el.dataset.buy) { await rpc("buy_item", { p_item: el.dataset.buy }); sfx("coin"); toast(`Куплено и надето: ${SHOP[el.dataset.buy][0]}`); return refresh(); }
    if (el.dataset.eq) { await rpc("equip", { p_slot: el.dataset.eq.split("_")[0], p_item: el.dataset.off ? null : el.dataset.eq }); sfx("tick"); return refresh(); }
    if (el.id === "xchg") {
      const n = parseInt($("#xn").value) || 0;
      if (n < 1) return toast("Впиши, сколько кристаллов", true);
      const usd = await rpc("exchange_gems", { p_n: n }); sfx("coin"); toast(`+${money(usd)} на баланс`); return refresh();
    }
    if (el.id === "econsave") {
      const v = {}; for (const i of document.querySelectorAll("[data-ek]")) v[i.dataset.ek] = Number(i.value) || 0;
      v.exchange = $("#ek-ex").classList.contains("on");
      v.shop = Object.fromEntries(Object.keys(SHOP).map((k) => [k, [Number($(`[data-sc="${k}"]`).value) || 0, Number($(`[data-sg="${k}"]`).value) || 0]]));
      await rpc("set_setting", { p_key: "economy", p_value: v }); toast("Экономика сохранена"); return refresh();
    }
    if (el.id === "ek-ex") return el.classList.toggle("on");
    if (el.dataset.tab) { S.tab = el.dataset.tab; return render(); }
    if (el.dataset.t) return openTask(+el.dataset.t);
    if (el.dataset.star) { S.stars = +el.dataset.star; return renderSheet(); }
    if ("n" in el.dataset) { S.bell = false; render(); if (el.dataset.n) openTask(+el.dataset.n); return; }
    if ("pop" in el.dataset) { $("#popw").innerHTML = ""; if (el.dataset.pop) openTask(+el.dataset.pop); return; }
    if (el.dataset.act) return await sheetAct(el.dataset.act);
    if (el.dataset.period) { S.period = el.dataset.period; return render(); }
    if (el.dataset.role) { const p = S.people.get(el.dataset.role); await rpc("set_role", { p_user: p.id, p_role: p.role === "admin" ? "worker" : "admin" }); toast(p.role === "admin" ? `${p.name} больше не админ` : `${p.name} теперь админ`); return refresh(); }
    if (el.dataset.pm) return balanceModal(el.dataset.pm);
    if (el.id === "invite") return invite();
    if (el.dataset.qsub) {
      const r = S.rounds.find((x) => x.id === +el.dataset.qsub), c = chOf(r);
      const proof = await ask({ title: `Сдать: ${c.title}`, text: "Ссылка на работу (Drive, Instagram, что угодно) или пара слов, что сделал.", input: { placeholder: "https://… или описание" }, ok: "Сдать" });
      if (proof === null) return;
      await rpc("submit_challenge", { p_round: r.id, p_proof: proof.trim() });
      celebrate("happy", "Вызов сдан!", `«${c.title}» · ждём ок от админа`); return refresh();
    }
    if (el.dataset.qok) { await rpc("decide_challenge", { p_done: +el.dataset.qok, p_ok: true, p_note: "" }); toast("Засчитано"); return refresh(); }
    if (el.dataset.qno) {
      const note = await ask({ title: "Не засчитать?", text: "Напиши коротко, что не так. Человек сможет сдать ещё раз.", input: { placeholder: "почему" }, ok: "Не засчитать", danger: true });
      if (note === null) return;
      await rpc("decide_challenge", { p_done: +el.dataset.qno, p_ok: false, p_note: note.trim() }); toast("Вернул на доработку"); return refresh();
    }
    if (el.id === "qbuild") return questBuilder();
    if (el.id === "qdeck") return deckModal();
    if (el.id === "qtiers") {
      const cur = S.tiers.map((t) => `${t.xp}=${Number(t.usd)}`).join(", ");
      const v = await ask({ title: "Пороги премий за месяц", text: `Формат: опыт=доллары через запятую. Сейчас: ${cur || "нет"}. Человек получает самую большую премию, до которой дотянул.`, input: { placeholder: "150=10, 300=25, 600=60" }, ok: "Сохранить" });
      if (v === null || !v.trim()) return;
      const tiers = v.split(",").map((x) => x.split("=").map((y) => parseFloat(y))).filter(([a, b]) => a > 0 && b > 0).map(([xp, usd]) => ({ xp: Math.round(xp), usd }));
      if (!tiers.length) return toast("Не понял формат, пример: 150=10, 300=25", true);
      await rpc("set_bonus_tiers", { p: tiers }); toast("Пороги сохранены"); return refresh();
    }
    if (el.dataset.share) return askShare(S.people.get(el.dataset.share));
    if (el.dataset.reset) {
      const p = S.people.get(el.dataset.reset);
      const pass = await ask({ title: `Новый пароль для ${p.name}`, text: "Минимум 6 символов. Скинь его человеку, он сможет сменить сам.", input: { placeholder: "Новый пароль" }, ok: "Сменить" });
      if (!pass) return;
      await adminCall({ action: "reset_password", user_id: p.id, password: pass }); return toast(`Пароль для ${p.name} обновлён`);
    }
    if (el.dataset.remove) {
      const p = S.people.get(el.dataset.remove);
      if (!(await ask({ title: `Убрать ${p.name} из команды?`, text: "Аккаунт удалится вместе с его балансом. Вернуть не получится.", ok: "Убрать", danger: true }))) return;
      await adminCall({ action: "remove_user", user_id: p.id }); toast(`${p.name} убран`); return refresh();
    }
    if (el.id === "chpass") {
      const pass = await ask({ title: "Сменить пароль", text: "Минимум 6 символов.", input: { type: "password", placeholder: "Новый пароль" }, ok: "Сменить" });
      if (!pass) return;
      const { error } = await sb.auth.updateUser({ password: pass });
      return error ? toast(errText(error), true) : toast("Пароль сменён");
    }
  } catch (err) { console.error(err); }
});
document.addEventListener("change", (e) => { if (e.target.id === "upl" && e.target.files.length) uploadFiles([...e.target.files]); });
// прайс: ячейка сохраняется, когда из неё ушли; строки и разделы добавляются и удаляются тут же
document.addEventListener("change", (e) => {
  const k = e.target.dataset?.pr; if (k === undefined) return;
  const P = structuredClone(prices()), [a, b, c] = k.split(".").map(Number), v = e.target.value.trim();
  if (b === undefined) P[a].t = v; else P[a].i[b][c] = v;
  pSave = savePrices(P); pSave.catch(() => {});
});
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-split]")) return splitModal();
  const q = e.target.closest("[data-squad]");
  if (q) { const p = S.people.get(q.dataset.squad); return rpc("set_squad", { p_user: p.id, p_on: !p.squad }).then(() => { toast(`${p.name}: ${p.squad ? "больше не спецотряд" : "теперь спецотряд"}`); refresh(); }).catch(() => {}); }
  const c = e.target.closest("[data-cadd],[data-cmove],[data-cdel]");
  if (c && S.me?.role === "sensei") return (async () => {
    if (c.dataset.cadd) {
      const name = (await ask({ title: "Новый клиент", input: { placeholder: "Имя клиента" }, ok: "Добавить" }))?.trim(); if (!name) return;
      const { error } = await sb.from("clients").insert({ name, is_new: c.dataset.cadd === "1" });
      if (error) return toast(errText(error).includes("unique") ? "Такой клиент уже есть" : errText(error), true);
    } else if (c.dataset.cmove) { const x = S.clients.find((k) => k.id === +c.dataset.cmove); await clientUpd(x.id, { is_new: !x.is_new }); }
    else {
      const x = S.clients.find((k) => k.id === +c.dataset.cdel);
      if (!(await ask({ title: `Удалить клиента «${x.name}»?`, text: "У его задач останется имя, но доли снова будут считаться по личному проценту.", ok: "Удалить", danger: true }))) return;
      const { error } = await sb.from("clients").delete().eq("id", x.id); if (error) return toast(errText(error), true);
    }
    sfx("tick"); refresh();
  })();
  const el = e.target.closest("[data-padd],[data-pdel]"); if (!el || S.me?.role !== "sensei") return;
  const add = el.dataset.padd;
  editPrices((P) => {
    if (add === "new") P.push({ t: "", i: [] });
    else if (add) { P[+add].i.push(["", "", "", "", ""]); return `${add}.${P[+add].i.length - 1}`; }
    else { const [a, b] = el.dataset.pdel.split(".").map(Number); b === undefined ? P.splice(a, 1) : P[a].i.splice(b, 1); }
  }).then((P) => P && add && $(add === "new" ? `[data-pr="${P.length - 1}"]` : `[data-pr="${add}.${P[+add].i.length - 1}.0"]`)?.focus());
});
// Выделял текст и отпустил мышь на тёмном фоне: это не клик по фону, окно не закрываем.
let downEl = null;
document.addEventListener("mousedown", (e) => (downEl = e.target), true);
document.addEventListener("click", (e) => {
  const t = e.target;
  if ((t.dataset?.m === "bg" || t.classList?.contains("shade")) && downEl !== t) e.stopImmediatePropagation();
}, true);
document.addEventListener("dragover", (e) => { if (S.open && DRIVE_URL && e.dataTransfer.types.includes("Files")) e.preventDefault(); });
document.addEventListener("drop", (e) => {
  if (!S.open || !DRIVE_URL || !e.dataTransfer.files.length) return;
  e.preventDefault(); uploadFiles([...e.dataTransfer.files]);
});
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey && ["=", "+", "-", "0"].includes(e.key)) {
    e.preventDefault(); setZoom(e.key === "0" ? 100 : SET.zoom + (e.key === "-" ? -10 : 10)); return toast(`Масштаб ${SET.zoom}%`);
  }
  // Esc: закрывает верхнее (окно, меню, шторку, уведомления), а если ничего не открыто, ведёт на прошлый экран
  if (e.key === "Escape" && !e.defaultPrevented) {
    if ($("#modal")?.innerHTML) return close("modal");
    if ($("#ctxw")?.innerHTML) return close("ctxw");
    if (!$("#mm").hidden) return ($("#mm").hidden = true);
    if (S.bell) { S.bell = false; return renderBell(); }
    if (S.open) { S.open = null; return renderSheet(); }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return e.target.blur();
    if (HIST.length) { S.view = HIST.pop(); return render(); }
  }
  if (e.key === "Enter" && e.target.id === "cmt") sheetAct("cmt");
  if (e.key === "Enter" && e.target.id === "link") sheetAct("link");
});

// ---------- обновления (только в программе, в браузере этого блока нет) ----------
if (window.nga) {
  const u = $("#upd");
  let cur = "", manual = false, ready = false;
  const show = (html, go) => { u.innerHTML = html; u.classList.toggle("go", !!go); };
  const idle = () => show(`v${cur} · <span>Проверить обновления</span>`);
  u.hidden = false;
  window.nga.version().then((v) => { cur = v; idle(); });
  window.nga.onUpdate(({ state, version, percent, message }) => {
    if (ready) return;
    if (state === "checking" && manual) show("Проверяю обновления…");
    if (state === "available") { show(`Качаю v${version}…`); toast(`Есть новая версия v${version}, качаю`); }
    if (state === "progress") show(`Качаю обновление: ${percent}%`);
    if (state === "none") { idle(); if (manual) toast("У тебя последняя версия"); manual = false; }
    if (state === "error") { idle(); if (manual) toast(`Не удалось обновиться: ${message}`, true); manual = false; }
    if (state === "ready") { ready = true; show(`v${version} готова · <span>Перезапустить</span>`, true); toast(`Обновление v${version} готово, жми «Перезапустить» внизу слева`); }
  });
  u.onclick = () => (ready ? window.nga.install() : ((manual = true), window.nga.check()));
}

// ---------- обновления веб-версии (телефон): метку версии и version.txt кладёт «выкатить на телефон.ps1» ----------
const WEB = document.querySelector('meta[name="nga-web"]')?.content;
if (!window.nga && WEB) {
  const u = $("#upd");
  let fresh = "";
  const reload = () => location.replace(`${location.pathname}?v=${fresh}${location.hash}`); // новый адрес = телефон берёт свежие файлы, а не из кеша
  const idle = () => { u.innerHTML = fresh ? `Есть новая версия · <span>Обновить</span>` : `веб-версия ${WEB} · <span>Проверить обновления</span>`; u.classList.toggle("go", !!fresh); };
  const check = async (manual) => {
    try {
      const v = (await (await fetch(`version.txt?t=${Date.now()}`, { cache: "no-store" })).text()).trim();
      if (v && v !== WEB) { fresh = v; layer("updw").innerHTML = `<div class="updbar" data-webupd>Есть новая версия <b>Обновить</b></div>`; }
      else if (manual) toast("У тебя последняя версия");
    } catch { if (manual) toast("Не удалось проверить, нет сети?", true); }
    idle();
  };
  u.hidden = false; idle();
  u.onclick = () => (fresh ? reload() : check(true));
  document.addEventListener("click", (e) => e.target.closest("[data-webupd]") && reload());
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && check());
  setInterval(check, 5 * 60e3); check();
}

(async () => {
  const { data } = await sb.auth.getSession();
  window.nga?.log?.(`окно: файл ${window.nga?.store ? "есть" : "нет"}, вход ${data.session ? "есть" : "нет"}, цвет ${SET.accent}`);
  if (data.session) await start(); else showLogin();
})();
