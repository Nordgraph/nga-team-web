// Пиксельная Грейс: перс растёт с уровнем, класс даёт предмет и удар/спелл.
// Всё рисуется в маленький растр (W×H) и потом крупными квадратами на canvas.

export const WEAPONS = {
  katana: "катана", hammer: "кувалда", brush: "кисть", spray: "баллончик", phone: "телефон", sound: "звуковая волна",
  book: "книга", camera: "камера", murasame: "катана в стиле Акаме",
  sks: "СКС", bokken: "деревянный боккен", nodachi: "нодати", orb: "нейро-сфера", prompt: "планшет с промптом", scepter: "скипетр", berettas: "двойные беретты", finger: "пальцы-пистолет",
};
// роль: [название, оружие]
export const ROLES = {
  founder: ["Founder", "scepter"], ad: ["Art Director", "brush"], lead: ["Lead Designer", "katana"], content: ["Content Producer", "camera"],
  design: ["Designer", "katana"], art: ["Illustrator", "spray"], reels: ["Reels Maker", "phone"], motion: ["Motion Designer", "sound"],
  d3: ["3D Artist", "hammer"], smm: ["SMM & Copywriter", "book"],
  jun: ["Junior Designer", "bokken"], mid: ["Middle Designer", "katana"], sen: ["Senior Designer", "nodachi"],
  aim: ["AI Master", "orb"], aiu: ["AI User", "prompt"],
};
const ORDER = Object.keys(ROLES);
// особый класс на каждую пару ролей: [название, оружие]
export const PAIRS = {
  "founder+ad": ["Creative Overlord", "murasame"], "founder+lead": ["Design Chief", "katana"], "founder+content": ["Media Mogul", "camera"],
  "founder+design": ["Studio Head", "katana"], "founder+art": ["Art Patron", "brush"], "founder+reels": ["Viral King", "phone"],
  "founder+motion": ["Motion Mogul", "sound"], "founder+d3": ["Forge Master", "hammer"], "founder+smm": ["Brand Voice", "book"],
  "ad+lead": ["Visual Commander", "brush"], "ad+content": ["Creative Producer", "camera"], "ad+design": ["Style Warden", "katana"],
  "ad+art": ["Master Painter", "brush"], "ad+reels": ["Trend Director", "phone"], "ad+motion": ["Cinematic Director", "camera"],
  "ad+d3": ["World Builder", "hammer"], "ad+smm": ["Story Director", "book"],
  "lead+content": ["Gunslinger", "berettas"], "lead+design": ["Blade Master", "katana"], "lead+art": ["Ink Samurai", "katana"],
  "lead+reels": ["Reel Ronin", "phone"], "lead+motion": ["Motion Ronin", "sound"], "lead+d3": ["Iron Architect", "hammer"], "lead+smm": ["Pixel Scribe", "book"],
  "content+design": ["Content Smith", "katana"], "content+art": ["Street Artist", "spray"], "content+reels": ["Viral Hunter", "phone"],
  "content+motion": ["Clip Maker", "camera"], "content+d3": ["Render Producer", "hammer"], "content+smm": ["Hype Machine", "book"],
  "design+art": ["Graffiti Samurai", "spray"], "design+reels": ["Thumbnail Sniper", "phone"], "design+motion": ["Kinetic Blade", "katana"],
  "design+d3": ["Forge Designer", "hammer"], "design+smm": ["Copy Blade", "book"],
  "art+reels": ["Neon Tagger", "spray"], "art+motion": ["Animator", "brush"], "art+d3": ["Sculptor", "hammer"], "art+smm": ["Zine Maker", "book"],
  "reels+motion": ["Edit Demon", "sound"], "reels+d3": ["VFX Hunter", "phone"], "reels+smm": ["Algorithm Whisperer", "phone"],
  "motion+d3": ["Render Wizard", "sound"], "motion+smm": ["Voice of the Feed", "sound"], "d3+smm": ["Lore Smith", "hammer"],
  "founder+jun": ["Rookie Founder", "bokken"], "founder+mid": ["Startup Samurai", "katana"], "founder+sen": ["Grand Founder", "nodachi"],
  "founder+aim": ["Machine Emperor", "orb"], "founder+aiu": ["Prompt Founder", "prompt"],
  "ad+jun": ["Art Cadet", "brush"], "ad+mid": ["Art Captain", "brush"], "ad+sen": ["Art Sage", "nodachi"], "ad+aim": ["Neural Director", "orb"], "ad+aiu": ["Prompt Director", "prompt"],
  "lead+jun": ["Squad Mentor", "bokken"], "lead+mid": ["Blade Lead", "katana"], "lead+sen": ["Shogun", "nodachi"], "lead+aim": ["Cyber Shogun", "orb"], "lead+aiu": ["Augmented Lead", "prompt"],
  "content+jun": ["Content Rookie", "camera"], "content+mid": ["Content Ranger", "camera"], "content+sen": ["Content Veteran", "camera"],
  "content+aim": ["Synthetic Producer", "orb"], "content+aiu": ["AI Content Machine", "prompt"],
  "design+jun": ["Fresh Blade", "bokken"], "design+mid": ["Sharp Blade", "katana"], "design+sen": ["Elder Blade", "nodachi"], "design+aim": ["Neural Designer", "orb"], "design+aiu": ["Prompt Designer", "prompt"],
  "art+jun": ["Sketch Kid", "spray"], "art+mid": ["Ink Ranger", "spray"], "art+sen": ["Old Master", "brush"], "art+aim": ["Dream Painter", "orb"], "art+aiu": ["Diffusion Artist", "prompt"],
  "reels+jun": ["Scroll Rookie", "phone"], "reels+mid": ["Feed Hunter", "phone"], "reels+sen": ["Viral Veteran", "phone"], "reels+aim": ["Algo Wizard", "orb"], "reels+aiu": ["Auto Editor", "prompt"],
  "motion+jun": ["Keyframe Kid", "sound"], "motion+mid": ["Tempo Ranger", "sound"], "motion+sen": ["Timeline Sage", "sound"], "motion+aim": ["Synth Animator", "orb"], "motion+aiu": ["Prompt Animator", "prompt"],
  "d3+jun": ["Poly Rookie", "hammer"], "d3+mid": ["Mesh Smith", "hammer"], "d3+sen": ["Forge Elder", "hammer"], "d3+aim": ["Neural Sculptor", "orb"], "d3+aiu": ["Gen Sculptor", "prompt"],
  "smm+jun": ["Caption Kid", "book"], "smm+mid": ["Hashtag Ranger", "book"], "smm+sen": ["Word Sage", "book"], "smm+aim": ["Ghostwriter AI", "orb"], "smm+aiu": ["Prompt Scribe", "prompt"],
  "jun+mid": ["Rising Blade", "katana"], "jun+sen": ["Sensei & Pupil", "bokken"], "mid+sen": ["Veteran Blade", "nodachi"],
  "jun+aim": ["Neural Rookie", "orb"], "jun+aiu": ["Prompt Rookie", "prompt"], "mid+aim": ["Cyber Ronin", "orb"], "mid+aiu": ["Augmented Blade", "prompt"],
  "sen+aim": ["Cyber Sage", "orb"], "sen+aiu": ["Prompt Sage", "prompt"], "aim+aiu": ["Singularity", "orb"],
};
// 01.12: пар слишком много, показываем только эти. Остальные спрятаны (не удалены): такая пара даёт класс первой роли.
export const SHOWN_PAIRS = new Set([
  "founder+ad", "lead+content", "jun+aiu", "founder+lead", "lead+design", "design+art",
  "content+reels", "reels+motion", "art+d3", "content+smm", "lead+sen", "ad+aim",
]);
export const pairKey = (a, b) => [a, b].sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y)).join("+");
// класс по ролям: одежда первой роли, оружие и имя от роли или пары; over — правки Сенсея из админки
export function classOf(roles = [], over = {}) {
  const r = (roles || []).filter((x) => ROLES[x]);
  if (!r.length) return { name: "No Class", weapon: "finger", outfit: null, roles: r };
  if (r.length === 1) return { name: ROLES[r[0]][0], weapon: ROLES[r[0]][1], outfit: r[0], roles: r };
  const k = pairKey(r[0], r[1]), o = over[k] || {};
  if (!SHOWN_PAIRS.has(k) && !o.name && !o.weapon) return { name: ROLES[r[0]][0], weapon: ROLES[r[0]][1], outfit: r[0], roles: r };
  return { name: (o.name || PAIRS[k][0]) + (r.length > 2 ? " Prime" : ""), weapon: o.weapon || PAIRS[k][1], outfit: r[0], roles: r, pair: k };
}
// одежда: куртка j/J и полоски
const OUTFIT = {
  founder: ["#1d1b16", "#3a3122", "#d9b25a"], ad: ["#3a1d22", "#5a2a32"], lead: ["#1c2433", "#2c3a52"], content: ["#2a2f22", "#414a33"],
  design: ["#25272e", "#3b3e48"], art: ["#2f2238", "#463352"], reels: ["#1f3236", "#2f4b50"], motion: ["#20283a", "#33405c"],
  d3: ["#352619", "#523a26"], smm: ["#1f3327", "#2f4d3b"],
  jun: ["#34363d", "#4b4e57"], mid: ["#26262c", "#3c3c45"], sen: ["#1a1a1f", "#2f2f37", "#c3122f"],
  aim: ["#10242e", "#1c3c4a", "#3df2ff"], aiu: ["#1e2430", "#2e3748"],
  dante: ["#8e1620", "#b8232e", "#2a0d10"],
};
export const OUTFITS = {
  design: "Базовый", founder: "Крылья", dante: "Красный плащ (Данте)", ad: "Берет", lead: "Тёмные очки", content: "Кепка",
  art: "Бандана", reels: "Шапка с помпоном", motion: "Наушники", d3: "Гогглы", smm: "Круглые очки",
  jun: "Заколка", mid: "Чёрная повязка", sen: "Белая повязка", aim: "Визор", aiu: "Антенна",
};
export const TIERS = ["Худи", "Олимпийка", "Нимб", "Цепь и сияние", "Аура"];
export const tierOf = (lvl) => (lvl <= 2 ? 0 : lvl <= 4 ? 1 : lvl <= 6 ? 2 : lvl <= 8 ? 3 : 4);

// Грейс анфас, 22×35. Правая рука (справа на экране) рисуется кодом, чтобы махать.
const BODY = [
  "......................",
  "......................",
  ".......kkkkkkkk.......",
  ".....kkhhhhhhhhkk.....",
  "....khhhhhhhhhhhhk....",
  "...khhhhhhhhhhkhkhk...",
  "...khhhhhhhhhhhkhhk...",
  "..khhhhhhhhhhhkhkhhk..",
  "..khHhhhhhhhhhhhhhHk..",
  "..khHhhhhhhhhssshhHk..",
  "..khHhhhhsssssssshHk..",
  "..khHhskkssskkssshHk..",
  "..khHhseissseisshhHk..",
  "..khHhsssssssssShHHk..",
  "..khHhssssmmsssShHHk..",
  "..khHhhSssssssShhHHk..",
  "...kHHk..sSSs..kHHk...",
  "......kvvjjjjvvk......",
  "....kjjjjjJjjjjjjk....",
  "...kjvjjjjJjjjjjjk....",
  "...kjvkjjjJjjjjjjk....",
  "...kjvkjjjJjjjjjjk....",
  "...kjvkjjjJjjjjjjk....",
  "...kvvkvvvvvvvvvvk....",
  "......krrrrrrrrrk.....",
  ".....krRccRrrRrrRk....",
  "....kRrRrcccRrRrRrk...",
  "....kkkkkkkkkkkkkkk...",
  ".......knnkknnk.......",
  ".......knnkkcck.......",
  ".......knnkknnk.......",
  ".......knnkknnk.......",
  "......koookkoook......",
  "......kOOOkkOOOk......",
  "......kkkkkkkkkk......",
];

const C = {
  k: "#060608", j: "#25272e", J: "#3b3e48", h: "#f1f1f4", H: "#b4b8c3", s: "#f3dccd", S: "#d6b09e",
  e: "#1d1d24", i: "#8d93a3", m: "#b9786c", r: "#1f2026", R: "#363841", c: "#a9adb7", o: "#ebebef", O: "#8f939c",
  w: "#ececf0", paper: "#ece6d9", ink: "#9a948a", red: "#ff5a52", blade: "#dfe4ec", steel: "#9aa0ab", wood: "#4a4e59",
  crim: "#c3122f", crim2: "#5e0716", wing: "#141419", wing2: "#2a2b33",
  gold: "#e3bd5c", gold2: "#a9842f", beret: "#9b2d37", gun: "#2c2f36",
};

export const W = 76, H = 44;
const OX = 4, OY = 6; // где стоит перс в растре
const SH = [OX + 17, OY + 19]; // правое плечо
const CARD = [58, 15, 12, 15]; // карточка-цель x,y,w,h

function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const lerp = (a, b, p) => a + (b - a) * p;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ease = (p) => 1 - (1 - clamp01(p)) ** 3;

function raster() {
  const px = new Array(W * H).fill(null);
  const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (c && x >= 0 && y >= 0 && x < W && y < H) px[y * W + x] = c; };
  const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c); };
  const line = (x0, y0, x1, y1, fn) => {
    const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let s = 0; s <= n; s++) fn(Math.round(lerp(x0, x1, s / n)), Math.round(lerp(y0, y1, s / n)), s / n);
  };
  return { px, set, rect, line };
}

// ---------- перс ----------
// длинный красный плащ: полы до колен по бокам юбки, низ чуть колышется
function drawCoat(R, x0, y0, t) {
  const { set } = R, sway = Math.floor(t / 600) % 2, red = "#b8232e", dark = "#7a121b";
  for (let j = 0; j < 8; j++) {
    const w = 3 + (j > 3 ? 1 : 0), y = y0 + 24 + j, dx = j === 7 ? sway : 0;
    for (let i = 0; i < w; i++) {
      set(x0 + 3 - i + (j > 3 ? 0 : 1) - dx, y, i === w - 1 ? C.k : i ? red : dark);
      set(x0 + 17 + i - (j > 3 ? 0 : 1) + dx, y, i === w - 1 ? C.k : i ? red : dark);
    }
  }
  for (let i = 0; i < 4; i++) { set(x0 + 1 + i, y0 + 32, C.k); set(x0 + 17 + i, y0 + 32, C.k); }
}

function drawGrace(R, o, x0, y0, armA, t) {
  const { set, rect, line } = R, tier = o.tier, acc = o.acc;
  const bob = Math.floor(t / 420) % 2; // дыхание
  const fit = OUTFIT[o.outfit] || OUTFIT.design;
  const blink = t % 3600 < 140;
  // аура за спиной
  if (tier >= 4 || o.aura) {
    const r = rng(7);
    for (let n = 0; n < 22; n++) {
      const px = x0 + 1 + r() * 20, sp = 0.006 + r() * 0.01, ph = r() * 40;
      const y = y0 + 34 - ((t * sp + ph) % 34);
      set(px, y, n % 3 ? acc : C.w);
    }
  }
  if (o.outfit === "founder") drawWings(R, o, x0, y0, t);
  BODY.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      let k = row[x];
      if (k === ".") continue;
      let c = C[k];
      if (k === "j") c = fit[0];
      if (k === "J") c = fit[1];
      if (k === "v") c = tier >= 1 ? fit[2] || C.w : fit[0]; // полоски олимпийки с 3 уровня
      if (k === "c") c = tier >= 3 ? C.c : row === BODY[29] ? C.k : C.r; // цепь
      if (k === "n") c = (x + y) % 2 ? C.s : "#3a3439"; // сетка
      if (k === "i") c = tier >= 4 ? acc : C.i;
      if (blink && (k === "e" || k === "i")) c = C.s;
      if (blink && y === 11 && k === "k") continue;
      const dy = y >= 17 ? 0 : bob; // голова чуть качается
      set(x0 + x, y0 + y + dy, c);
    }
  });
  // нимб (Грейс — колючий ободок)
  if (tier >= 2 || o.halo) {
    const hc = o.halo || (tier >= 3 ? acc : "#8a8e98"), hy = y0 - 1 - (["ad", "content", "reels"].includes(o.outfit) ? 3 : 0) + (Math.floor(t / 600) % 2);
    for (let x = 8; x <= 13; x++) set(x0 + x, hy, hc);
    set(x0 + 6, hy + 1, hc); set(x0 + 7, hy + 1, hc); set(x0 + 14, hy + 1, hc); set(x0 + 15, hy + 1, hc);
    for (let x = 8; x <= 13; x++) set(x0 + x, hy + 2, x % 2 ? hc : null);
    if (tier >= 3 && Math.floor(t / 300) % 3 === 0) set(x0 + 10, hy - 1, C.w);
  }
  if (o.outfit === "dante") drawCoat(R, x0, y0, t);
  drawHat(R, o, x0, y0 + bob, t);
  // беретты: вторая в левой руке (опущена) или вторая рука вскинута вместе с правой
  R.muz = null;
  if (o.weapon === "berettas") {
    if (armA > 60) {
      const a2 = ((armA - 12) * Math.PI) / 180, ex = x0 + 6 + Math.sin(a2) * 11, ey = y0 + 23 + Math.cos(a2) * 11;
      line(x0 + 6, y0 + 23, ex, ey, (x, y) => rect(x - 1, y - 1, 3, 3, C.k));
      line(x0 + 6, y0 + 23, ex, ey, (x, y) => set(x, y, fit[1]));
      R.muz = [gun(R, ex, ey, Math.sin(a2), Math.cos(a2), true)];
      rect(ex - 1, ey - 1, 3, 3, C.k); rect(ex, ey, 2, 2, C.s);
    } else {
      R.muz = [gun(R, x0 + 4, y0 + 24, 0.15, 1, true)];
      rect(x0 + 3, y0 + 23, 3, 3, C.k); rect(x0 + 4, y0 + 24, 2, 2, C.s);
    }
  }
  // правая рука + предмет
  const sx = x0 + 17, sy = y0 + 19, L = 6;
  const a = (armA * Math.PI) / 180, dx = Math.sin(a), dy = Math.cos(a);
  const hx = sx + dx * L, hy = sy + dy * L;
  line(sx, sy, hx, hy, (x, y) => rect(x - 1, y - 1, 3, 3, C.k));
  drawItem(R, o, hx, hy, dx, dy, t);
  line(sx, sy, hx, hy, (x, y) => set(x, y, fit[0]));
  if (tier >= 1) line(sx, sy, hx, hy, (x, y, p) => p > 0.2 && p < 0.8 && set(x + (dy > 0.5 ? 1 : 0), y + (dy > 0.5 ? 0 : 1), C.w));
  rect(hx - 1, hy - 1, 3, 3, C.k); rect(hx, hy, 2, 2, C.s);
  return [hx, hy, dx, dy];
}

// головной убор и аксессуар по первой роли
function drawHat(R, o, x, y, t) {
  const { set, rect, line } = R, acc = o.acc, f = o.outfit;
  if (f === "ad") { // берет набок
    rect(x + 5, y + 1, 12, 3, C.k); rect(x + 6, y + 1, 10, 2, C.beret); rect(x + 4, y + 3, 3, 1, C.k); rect(x + 5, y + 2, 2, 1, C.beret);
    set(x + 12, y, C.k); set(x + 12, y - 1, C.k);
  } else if (f === "lead") { // тёмные очки
    rect(x + 6, y + 11, 4, 2, C.k); rect(x + 11, y + 11, 4, 2, C.k); set(x + 10, y + 11, C.k); set(x + 7, y + 11, C.w); set(x + 12, y + 11, acc);
  } else if (f === "content") { // кепка козырьком вбок
    rect(x + 6, y + 1, 10, 3, C.k); rect(x + 7, y + 1, 8, 2, "#3a3d46"); set(x + 10, y + 2, acc); rect(x + 15, y + 3, 4, 1, C.k);
  } else if (f === "reels") { // шапка с помпоном
    rect(x + 6, y, 10, 4, C.k); rect(x + 7, y + 1, 8, 2, "#3d6670");
    for (let i = 7; i < 15; i += 2) set(x + i, y + 3, "#2c4a52");
    rect(x + 10, y - 2, 2, 2, C.w);
  } else if (f === "art") { // бандана
    rect(x + 4, y + 6, 14, 2, "#c8414a");
    for (let i = 5; i < 17; i += 3) set(x + i, y + 6, C.w);
    set(x + 3, y + 7, "#c8414a"); set(x + 2, y + 8, "#c8414a"); set(x + 3, y + 9, "#c8414a");
  } else if (f === "d3") { // гогглы на лбу
    rect(x + 3, y + 5, 16, 1, C.k); rect(x + 6, y + 4, 4, 3, C.k); rect(x + 12, y + 4, 4, 3, C.k);
    rect(x + 7, y + 5, 2, 1, "#f08a3c"); rect(x + 13, y + 5, 2, 1, "#f08a3c");
  } else if (f === "smm") { // круглые очки
    for (const ox of [6, 11]) {
      rect(x + ox, y + 10, 4, 1, C.k); rect(x + ox, y + 13, 4, 1, C.k);
      set(x + ox - 1, y + 11, C.k); set(x + ox - 1, y + 12, C.k); set(x + ox + 4, y + 11, C.k); set(x + ox + 4, y + 12, C.k);
    }
  } else if (f === "jun") { // заколка-новичок
    rect(x + 13, y + 5, 3, 2, C.k); rect(x + 14, y + 5, 2, 1, acc);
  } else if (f === "mid" || f === "sen") { // повязка хатимаки: у мидла чёрная, у сеньора белая с красным кругом
    rect(x + 3, y + 6, 16, 2, f === "mid" ? C.k : C.w);
    if (f === "sen") rect(x + 10, y + 6, 2, 2, C.crim);
    set(x + 19, y + 7, f === "mid" ? C.k : C.w); set(x + 20, y + 8, f === "mid" ? C.k : C.w);
  } else if (f === "aim") { // светящийся визор
    rect(x + 5, y + 11, 12, 2, C.k); rect(x + 6, y + 11, 10, 1, Math.floor(t / 300) % 2 ? "#3df2ff" : "#9ff8ff");
  } else if (f === "aiu") { // антенна с огоньком
    set(x + 15, y + 1, C.k); set(x + 16, y, C.k); set(x + 17, y - 1, Math.floor(t / 400) % 2 ? "#3df2ff" : C.w);
  } else if (f === "motion") { // наушники
    line(x + 4, y + 3, x + 17, y + 3, (a, b) => set(a, b, C.k));
    rect(x + 1, y + 9, 3, 4, C.k); rect(x + 18, y + 9, 3, 4, C.k); set(x + 2, y + 10, acc); set(x + 19, y + 10, acc);
  }
}

// крылья за спиной: тёмные перья, внешняя кайма акцентом, медленно машут
const WING = [
  "......kk.",
  "....kkWk.",
  "...kWWWk.",
  "..kWWWWWk",
  ".kWWwWWWk",
  ".kWwWWWWk",
  "kWWwWwWWk",
  "kWwWWwWWk",
  "kwWWwWWk.",
  "kWWwWWk..",
  ".kwWWk...",
  ".kWwk....",
  "..kk.....",
];
function drawWings(R, o, x0, y0, t) {
  const { set } = R, top = y0 + 12 - (Math.floor(t / 520) % 2);
  WING.forEach((row, j) => {
    const first = row.indexOf("k");
    for (let i = 0; i < row.length; i++) {
      const k = row[i];
      if (k === ".") continue;
      const c = k === "W" ? "#2b2c35" : k === "w" ? "#4d505c" : i === first && j < 9 ? o.acc : C.k;
      set(x0 - 5 + i, top + j, c); // левое
      set(x0 + 26 - i, top + j, c); // правое, зеркально
    }
  });
}

// беретта в ладони: ствол продолжает руку, возвращает дуло. Левая чёрная, правая белая (как у Данте)
function gun(R, hx, hy, dx, dy, ebony) {
  const { set, line } = R, ex = hx + dx * 7, ey = hy + dy * 7, body = ebony ? "#3a3d46" : "#eeeef2", hi = ebony ? "#6b6f7a" : "#b9bcc5";
  line(hx + dx, hy + dy, ex, ey, (x, y) => { for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) set(x + a, y + b, C.k); });
  line(hx + dx, hy + dy, ex, ey, (x, y, p) => set(x, y, p > 0.85 ? C.k : p > 0.5 ? hi : body));
  line(hx + dx * 2 - dy, hy + dy * 2 + dx, hx + dx * 4 - dy, hy + dy * 4 + dx, (x, y) => set(x, y, body));
  return [ex, ey];
}

// СКС: спрайт стволом вправо (контур дорисовывается сам). Дерево рыжее, ствольная коробка серая, штык сложен под стволом
const SKS = (() => {
  const g = Array.from({ length: 9 }, () => new Array(31).fill(null));
  const f = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g[y + 1 + j][x + 1 + i] = c; };
  const o = "#f0a040", w = "#d27a22", d = "#9a4c14", r = "#6e1d10", s = "#2b2e35", m = "#6c717c", l = "#aeb4bf";
  for (let x = 0; x <= 8; x++) { const b = Math.round(6.01 - x / 4); f(x, 2, 1, b - 1, w); f(x, b, 1, 1, d); } // приклад и шейка
  f(0, 2, 1, 5, "#8a8f99"); f(1, 2, 7, 1, o); f(3, 4, 1, 1, r); f(5, 3, 1, 1, r); f(2, 5, 1, 1, r); // затыльник, блик, текстура
  f(9, 3, 13, 1, w); f(11, 3, 1, 1, r); f(17, 3, 1, 1, r); // ложа под коробкой и нижнее цевьё
  f(9, 1, 6, 1, l); f(9, 2, 6, 1, m); f(14, 0, 1, 1, m); // ствольная коробка и целик
  f(10, 4, 4, 1, s); f(9, 4, 1, 2, s); // магазин и спуск
  f(15, 1, 7, 1, o); f(15, 2, 7, 1, d); f(18, 1, 1, 3, m); // верхнее цевьё и кольцо
  f(22, 1, 3, 1, m); f(22, 2, 6, 1, s); f(25, 0, 1, 2, m); f(27, 2, 1, 1, l); // газовая трубка, ствол, мушка
  f(16, 4, 9, 1, "#cfe6f2"); f(16, 4, 1, 1, l); f(23, 3, 2, 1, m); // штык
  const out = [];
  g.forEach((row, y) => row.forEach((c, x) => { if (!c && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => g[y + b]?.[x + a])) out.push([x, y]); }));
  out.forEach(([x, y]) => (g[y][x] = C.k));
  return g;
})();
// точка спрайта (u,v) в мире, когда хват (g.u,g.v) в (hx,hy) и ствол повёрнут на phi
const sksPt = (hx, hy, g, u, v) => [hx + (u - g.u) * Math.cos(g.phi) - (v - g.v) * Math.sin(g.phi), hy + (u - g.u) * Math.sin(g.phi) + (v - g.v) * Math.cos(g.phi)];
function drawSks(R, hx, hy, g) {
  const c = Math.cos(g.phi), s = Math.sin(g.phi);
  for (let y = hy - 34; y <= hy + 34; y++) for (let x = hx - 34; x <= hx + 34; x++) {
    const ax = x - hx, ay = y - hy, col = SKS[Math.round(g.v - ax * s + ay * c)]?.[Math.round(g.u + ax * c + ay * s)];
    if (col) R.set(x, y, col);
  }
  // затвор: рукоять ходит назад-вперёд, при открытом видно окно
  const b = g.bolt || 0;
  if (b > 0.3) R.set(...sksPt(hx, hy, g, 13, 3), C.k);
  R.set(...sksPt(hx, hy, g, 13 - b * 3, 3), "#e6e9ef");
  // обойма: 4 патрона опускаются в коробку
  if (g.clip != null) for (let i = 0; i < 4; i++) {
    const v = -7 + i + g.clip * 9;
    if (v < 2) { R.set(...sksPt(hx, hy, g, 12, v), C.gold); R.set(...sksPt(hx, hy, g, 13, v), C.gold); R.set(...sksPt(hx, hy, g, 14, v), C.gold2); }
  }
  // пустая обойма отлетает
  if (g.clipOff != null) { const q = g.clipOff, v = -3 - q * 7 + q * q * 9; R.set(...sksPt(hx, hy, g, 12 - q * 5, v), C.steel); R.set(...sksPt(hx, hy, g, 13 - q * 5, v), C.steel); }
}

// мишень на стойке: красные и белые кольца, дырки от пуль
function drawTarget(R, x, y, holes, crossed) {
  const { set, rect, line } = R, cx = x + 6, cy = y + 6;
  rect(cx - 1, cy + 6, 3, H - cy - 6, C.k); rect(cx, cy + 6, 1, H - cy - 6, "#9a4c14");
  for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) {
    const d = Math.hypot(i, j);
    if (d <= 6.6) set(cx + i, cy + j, d > 5.8 ? C.k : Math.floor(d / 1.5) % 2 ? C.w : C.red);
  }
  holes.forEach(([i, j]) => { set(cx + i, cy + j, C.k); set(cx + i + 1, cy + j, "#3b3e48"); });
  if (crossed) {
    line(cx - 5, cy - 5, cx + 5, cy + 5, (a, b) => { set(a, b, C.red); set(a + 1, b, C.k); });
    line(cx + 5, cy - 5, cx - 5, cy + 5, (a, b) => { set(a, b, C.red); set(a - 1, b, C.k); });
  }
}

// бой с СКС: заряжает обойму, передёргивает затвор, вскидывает и всаживает 5 пуль в мишень
function sksFight(R, o, t) {
  const { set, rect, line } = R, fix = o.outcome === "fix", fxc = fix ? C.red : o.trail || o.acc, D = Math.PI / 180;
  const [cx0, cy0] = CARD, tx = Math.round(lerp(W + 2, cx0, ease(t / 300))), ty = cy0 - 2;
  const SHOTS = [1050, 1230, 1410, 1590, 1770], T_END = 1850, r = rng(21);
  const holes = SHOTS.map(() => [Math.round((r() - 0.5) * 7), Math.round((r() - 0.5) * 7)]);
  const shot = SHOTS.reduce((k, s, i) => (t >= s ? i : k), -1), age = shot >= 0 ? t - SHOTS[shot] : 1e9;
  // поза: у груди (заряжание) -> прицел -> опускает
  let phi = -35, armA = 115;
  if (t >= 780) { const up = ease((t - 780) / 220); phi = lerp(-35, 0, up); armA = lerp(115, 90, up); }
  if (t >= 2150) { const dn = ease((t - 2150) / 300); phi = lerp(0, -35, dn); armA = lerp(90, 115, dn); }
  if (age < 70) phi -= 7; else if (age < 140) phi -= 3; // отдача
  const g = { phi: phi * D, u: 8, v: 4, bolt: 0 };
  if (t >= 230 && t < 480) g.clip = ease((t - 230) / 250);
  if (t >= 480 && t < 760) g.clipOff = (t - 480) / 280;
  if (t >= 560 && t < 720) g.bolt = t < 630 ? ease((t - 560) / 70) : 1 - ease((t - 650) / 70);
  if (age < 100) g.bolt = 0.6; // затвор откатывается при выстреле
  // мишень
  if (fix || t < T_END) drawTarget(R, tx, ty, holes.slice(0, SHOTS.filter((s) => t >= s + 60).length), fix && t >= T_END);
  else {
    const rr = rng(3), dt = (t - T_END) / 1000;
    for (let n = 0; n < 34; n++) {
      const fx = cx0 + rr() * 13, fy = ty + rr() * 13, vx = (fx - (cx0 + 6)) * (3 + rr() * 5) + 10 + rr() * 20, vy = -20 - rr() * 40;
      rect(fx + vx * dt, fy + vy * dt + 90 * dt * dt, n % 3 ? 2 : 1, n % 3 ? 2 : 1, n % 4 === 0 ? fxc : n % 4 === 1 ? C.w : n % 2 ? C.red : C.k);
    }
    rect(cx0 + 5, ty + 12, 3, H - ty - 12, C.k); rect(cx0 + 6, ty + 13, 1, H - ty - 13, "#9a4c14");
    if (t < T_END + 200) { const s = Math.round(lerp(3, 9, (t - T_END) / 200)); for (let d = -s; d <= s; d++) { set(cx0 + 6 + d, ty + 6, C.w); set(cx0 + 6, ty + 6 + d, C.w); } }
  }
  // перс с карабином (у готового арта перса рисует playArt, тут только дуло и гильзы)
  let hx, hy;
  if (!o.art) {
    R.sks = g;
    [hx, hy] = drawGrace(R, o, OX, OY, armA, t).map(Math.round);
    R.sks = null;
    if (t >= 700 && t < 770) { const [bx, by] = sksPt(hx, hy, g, 12, 1); set(bx, by - 2, C.w); set(bx + 2, by - 1, C.w); set(bx - 2, by - 1, C.w); } // клац
  }
  const [mx, my] = o.art ? o.art.mz.map(Math.round) : sksPt(hx, hy, g, 30, 3);
  if (shot >= 0) {
    const [i, j] = holes[shot];
    if (age < 70) for (let d = -3; d <= 3; d++) { set(mx + 1 + d, my, C.w); set(mx + 1, my + d, d % 2 ? fxc : C.w); if (!(d % 2)) set(mx + 1 + d, my + d, fxc); }
    if (age < 110) { const q = clamp01(age / 90); line(mx + 2, my, lerp(mx + 2, cx0 + 6 + i, q), lerp(my, ty + 6 + j, q), (x, y, p) => p > 0.55 && (set(x, y, C.w), set(x, y + 1, fxc))); }
    for (let k = 0; k <= shot; k++) { // гильзы летят вверх-назад и падают
      const q = (t - SHOTS[k]) / 480; if (q > 1) continue;
      const [ex, ey] = o.art ? o.art.ej : sksPt(hx, hy, g, 13, 2), spin = Math.floor(t / 70) % 2;
      rect(ex - 9 * q, ey - 12 * q + 26 * q * q, spin ? 2 : 1, spin ? 1 : 2, C.gold);
    }
  }
  if (t >= T_END && !(o.art && t >= 2150)) for (let n = 0; n < 6; n++) { const a = t - T_END - n * 90; if (a > 0 && a < 700) set(mx + Math.sin(a / 160 + n) * 1.5, my - a / 70, n % 2 ? "#8a8f99" : "#5c6069"); } // дымок из ствола
  return R.px;
}

function drawItem(R, o, hx, hy, dx, dy, t) {
  const { set, rect, line } = R, acc = o.acc, sp = o.weapon;
  if (sp === "berettas") { // правая беретта (левая рисуется в drawGrace)
    R.muz = [...(R.muz || []), gun(R, hx, hy, dx, dy)];
  } else if (sp === "sks") { // СКС: в бою держит за шейку приклада, в покое стоит прикладом в землю, ладонь на цевье
    const g = R.sks || { phi: ((-84 - (Math.floor(t / 900) % 2) * 2) * Math.PI) / 180, u: 21, v: 3, bolt: 0 };
    drawSks(R, Math.round(hx), Math.round(hy), g);
  } else if (sp === "scepter") { // золотой скипетр
    line(hx, hy, hx, hy - 10, (x, y) => { set(x, y, C.k); set(x + 1, y, C.gold); });
    rect(hx - 1, hy - 14, 4, 4, C.k); rect(hx, hy - 13, 2, 2, Math.floor(t / 300) % 2 ? acc : C.w);
  } else if (sp === "brush") { // большая кисть
    line(hx, hy, hx + dx * 9, hy + dy * 9, (x, y) => set(x, y, C.wood));
    const ex = hx + dx * 10, ey = hy + dy * 10;
    rect(ex - 1, ey - 1, 3, 3, C.steel);
    line(ex, ey, ex + dx * 4, ey + dy * 4, (x, y) => rect(x - 1, y - 1, 3, 3, acc));
  } else if (sp === "camera") { // камера
    rect(hx - 2, hy - 6, 8, 6, C.k); rect(hx - 1, hy - 5, 6, 4, "#3a3d46"); rect(hx + 1, hy - 4, 2, 2, acc);
    set(hx + 4, hy - 7, Math.floor(t / 400) % 2 ? C.red : C.k);
  } else if (sp === "murasame") { // длинная тонкая катана: чёрная рукоять с красной обмоткой, клинок с алой кромкой
    line(hx - dx * 2, hy - dy * 2, hx + dx * 3, hy + dy * 3, (x, y, p) => set(x, y, Math.round(p * 5) % 2 ? C.crim : C.k));
    const gx = hx + dx * 4, gy = hy + dy * 4;
    set(gx - dy, gy + dx, C.k); set(gx + dy, gy - dx, C.k); set(gx, gy, C.gold2);
    line(hx + dx * 5, hy + dy * 5, hx + dx * 18, hy + dy * 18, (x, y, p) => { set(x, y, C.blade); if (p > 0.05) set(x - dy, y + dx, C.crim); });
    if (Math.floor(t / 900) % 3 === 0) set(hx + dx * 12, hy + dy * 12, C.w);
  } else if (sp === "orb") { // нейро-сфера парит над ладонью
    const oy = hy - 6 - (Math.floor(t / 400) % 2), c = "#3df2ff";
    rect(hx - 1, oy - 1, 4, 4, C.k); rect(hx, oy, 2, 2, Math.floor(t / 250) % 2 ? c : C.w);
    set(hx - 2, oy + 1, c); set(hx + 3, oy, c); set(hx + 1, oy - 2, c);
  } else if (sp === "prompt") { // планшет с промптом и мигающим курсором
    rect(hx - 2, hy - 7, 7, 7, C.k); rect(hx - 1, hy - 6, 5, 5, "#1c2733");
    rect(hx, hy - 5, 3, 1, "#9ff8ff"); rect(hx, hy - 3, 2, 1, "#9ff8ff"); if (Math.floor(t / 350) % 2) set(hx + 2, hy - 3, C.w);
  } else if (sp === "katana" || sp === "bokken" || sp === "nodachi") { // катана продолжает руку (боккен деревянный, нодати длиннее)
    const L = sp === "nodachi" ? 18 : 14, bl = sp === "bokken" ? "#a9865c" : C.blade, ed = sp === "bokken" ? "#7a5c3a" : C.steel;
    line(hx, hy, hx + dx * 3, hy + dy * 3, (x, y) => set(x, y, C.k));
    set(hx + dx * 3, hy + dy * 3, sp === "nodachi" ? C.gold : acc);
    line(hx + dx * 4, hy + dy * 4, hx + dx * L, hy + dy * L, (x, y, p) => { set(x, y, bl); if (p > 0.1) set(x - dy, y + dx, ed); });
  } else if (sp === "hammer") { // кувалда
    line(hx, hy, hx + dx * 8, hy + dy * 8, (x, y) => set(x, y, C.wood));
    const ex = hx + dx * 9, ey = hy + dy * 9, px = -dy, py = dx;
    for (let s = -3; s <= 3; s++) for (let d = -1; d <= 2; d++) set(ex + px * s + dx * d, ey + py * s + dy * d, Math.abs(s) === 3 || d === -1 || d === 2 ? C.k : C.steel);
  } else if (sp === "spray") { // баллончик
    rect(hx - 1, hy - 5, 4, 6, C.k); rect(hx, hy - 4, 2, 4, "#c9ccd3"); set(hx, hy - 6, acc); set(hx + 1, hy - 6, acc);
  } else if (sp === "phone") { // телефон
    rect(hx - 1, hy - 6, 4, 7, C.k); rect(hx, hy - 5, 2, 4, Math.floor(t / 250) % 2 ? acc : "#8fb8e8");
  } else if (sp === "book") { // книга
    rect(hx - 2, hy - 5, 6, 5, C.k); rect(hx - 1, hy - 4, 4, 3, acc); rect(hx - 1, hy - 1, 4, 1, C.w);
  }
}

function drawCard(R, x, y, o, hit) {
  const { rect, set, line } = R, [_, __, w, h] = CARD;
  rect(x, y, w, h, C.k); rect(x + 1, y + 1, w - 2, h - 2, C.paper);
  rect(x + 1, y + 1, w - 2, 3, o.acc);
  for (let j = 0; j < 4; j++) rect(x + 2, y + 6 + j * 2, j === 3 ? 4 : w - 4, 1, C.ink);
  if (hit) { // правки: красный крест
    line(x + 1, y + 1, x + w - 2, y + h - 2, (a, b) => { set(a, b, C.red); set(a + 1, b, C.red); });
    line(x + w - 2, y + 1, x + 1, y + h - 2, (a, b) => { set(a, b, C.red); set(a - 1, b, C.red); });
  }
}

// ---------- кадр ----------
// mode: "idle" (без цели) или "fight" (удар/спелл по карточке задачи), outcome: "win" | "fix"
export function renderFrame(o, t, mode = "fight") {
  const R = raster(), { set, rect, line } = R, acc = o.trail || o.acc;
  t = Math.floor(t / 70) * 70; // ступенчатая пиксельная анимация
  const strike = ["katana", "hammer", "brush", "murasame", "bokken", "nodachi"].includes(o.weapon);
  const base = 25, aimA = o.weapon === "berettas" ? 90 : 105;
  const fix = o.outcome === "fix";
  if (mode === "idle") { drawGrace(R, o, OX, OY, o.weapon === "sks" ? 150 + (Math.floor(t / 900) % 2) : 25, t); return R.px; }
  if (o.weapon === "sks") return sksFight(R, o, t);

  // тайминги
  const T_WIND = 320, T_HIT = 620, T_IMP = 760, T_BACK = 1250;
  let armA = base, dash = 0;
  const hitA = strike ? (o.weapon === "hammer" ? 95 : 70) : aimA;
  if (t >= T_WIND && t < T_HIT) armA = lerp(base, strike ? 200 : aimA === 90 ? 90 : 150, ease((t - T_WIND) / 160));
  else if (t >= T_HIT && t < T_BACK) armA = hitA;
  else if (t >= T_BACK) armA = lerp(hitA, base, ease((t - T_BACK) / 250));
  if (strike) {
    if (t >= T_HIT - 80 && t < T_BACK) dash = 20 * ease((t - (T_HIT - 80)) / 140);
    else if (t >= T_BACK) dash = 20 * (1 - ease((t - T_BACK) / 300));
  }
  const shake = t >= T_IMP && t < T_IMP + 280 ? (Math.floor(t / 70) % 2 ? 1 : -1) : 0;
  const [cx0, cy0, cw, ch] = CARD;
  const cardIn = ease(t / 300);
  const cx = Math.round(lerp(W + 2, cx0, cardIn)) + (fix ? shake : 0), cy = cy0 + (Math.floor(t / 500) % 2);

  // цель
  const blown = !fix && t >= T_IMP;
  if (!blown) drawCard(R, cx, cy, o, fix && t >= T_IMP);
  else {
    const r = rng(3), dt = (t - T_IMP) / 1000;
    for (let n = 0; n < 34; n++) {
      const fx = cx0 + r() * cw, fy = cy0 + r() * ch, vx = (fx - (cx0 + cw / 2)) * (3 + r() * 5) + 10 + r() * 20, vy = -20 - r() * 40;
      const x = fx + vx * dt, y = fy + vy * dt + 90 * dt * dt;
      const col = n % 4 === 0 ? acc : n % 4 === 1 ? C.w : n % 7 === 0 ? C.k : C.paper;
      rect(x, y, n % 3 ? 2 : 1, n % 3 ? 2 : 1, col);
    }
    if (t < T_IMP + 220) { // вспышка
      const s = Math.round(lerp(3, 9, (t - T_IMP) / 220)), mx = cx0 + cw / 2, my = cy0 + ch / 2;
      for (let d = -s; d <= s; d++) { set(mx + d, my, C.w); set(mx, my + d, C.w); }
      for (let d = -Math.floor(s / 2); d <= Math.floor(s / 2); d++) { set(mx + d, my + d, acc); set(mx + d, my - d, acc); }
    }
  }

  // перс
  const [hx, hy] = drawGrace(R, o, OX + Math.round(dash), OY, armA, t);
  const fxc = fix ? C.red : o.trail || acc;

  // заряд спелла
  if (!strike && t >= T_WIND && t < T_HIT) {
    const p = (t - T_WIND) / (T_HIT - T_WIND), r = rng(11);
    for (let n = 0; n < 10; n++) { const a = r() * 6.28, d = (1 - p) * (6 + r() * 6); set(hx + Math.cos(a) * d, hy + Math.sin(a) * d, n % 2 ? fxc : C.w); }
  }
  // удар / спелл
  if (t >= T_HIT && t < T_IMP + 300) {
    const p = clamp01((t - T_HIT) / (T_IMP - T_HIT)), tx = cx0 - 1, ty = cy0 + ch / 2;
    const sp = o.weapon;
    if (sp === "murasame") { // алая дуга и разрез через всю карточку
      const sx = SH[0] + dash, sy = SH[1];
      for (let a = 210; a >= lerp(210, 50, p); a -= 3) for (let rr = 13; rr <= 19; rr++) {
        const ar = (a * Math.PI) / 180; set(sx + Math.sin(ar) * rr, sy + Math.cos(ar) * rr, rr >= 18 ? C.crim2 : rr === 17 ? C.crim : rr >= 15 ? C.w : (fix ? C.red : C.crim));
      }
      if (p > 0.5) line(cx0 - 3, cy0 - 2, cx0 + cw + 3, cy0 + ch + 2, (x, y, q) => q < (p - 0.5) * 2 && (set(x, y, C.w), set(x + 1, y, C.crim), set(x - 1, y, C.crim2)));
    } else if (sp === "orb") { // нейросеть: лучи-связи с узлами от сферы к цели
      const ox = hx + 1, oy = hy - 6, c = fix ? C.red : "#3df2ff";
      for (let b = 0; b < 4; b++) {
        const ex = cx0 + (b % 2) * cw, ey = cy0 + (b > 1 ? ch : 0);
        line(ox, oy, lerp(ox, ex, p), lerp(oy, ey, p), (x, y, q) => set(x, y, Math.round(q * 8) % 3 ? c : C.w));
      }
      if (p > 0.7) for (let d = -3; d <= 3; d++) { set(cx0 + cw / 2 + d, cy0 + ch / 2, C.w); set(cx0 + cw / 2, cy0 + ch / 2 + d, c); }
    } else if (sp === "katana" || sp === "brush" || sp === "bokken" || sp === "nodachi") { // дуга катаны / широкий мазок кисти
      const sx = SH[0] + dash, sy = SH[1], r0 = sp === "brush" ? 11 : 12, r1 = sp === "brush" ? 16 : 15;
      for (let a = 200; a >= lerp(200, 60, p); a -= 4) for (let rr = r0; rr <= r1; rr++) {
        const ar = (a * Math.PI) / 180; set(sx + Math.sin(ar) * rr, sy + Math.cos(ar) * rr, sp === "brush" ? (rr % 2 ? fxc : C.w) : rr === 15 ? fxc : C.w);
      }
    } else if (sp === "berettas") { // очередь из двух стволов + гильзы
      const r = rng(13), mz = R.muz || [[hx + 6, hy], [hx - 3, hy + 3]];
      for (let n = 0; n < 6; n++) {
        const q = clamp01(p * 1.6 - n * 0.12), [gx, gy] = mz[n % mz.length];
        if (q > 0 && q < 1) rect(lerp(gx, tx, q), lerp(gy, ty + (n % 3) - 1, q), 3, 1, n % 2 ? fxc : C.w);
        if (q > 0 && q < 0.25) for (let d = -2; d <= 2; d++) { set(gx + 1 + d, gy, C.w); set(gx + 1, gy + d, fxc); }
        if (q > 0.1) set(gx - 3 - q * 6 * r(), gy - 3 - q * 8, C.gold);
      }
    } else if (sp === "scepter") { // золотой луч и монетки
      const sx = hx + 1, sy = hy - 12;
      line(sx, sy, lerp(sx, tx, p), lerp(sy, ty, p), (x, y) => { set(x, y, C.w); set(x, y + 1, C.gold); set(x, y - 1, fxc); });
      const r = rng(17);
      for (let n = 0; n < 10; n++) { const x = tx - 4 + r() * 16, y = cy0 - 8 + ((p * 30 + r() * 20) % 26); rect(x, y, 2, 2, n % 3 ? C.gold : C.w); }
    } else if (sp === "camera") { // вспышка и рамка видоискателя вокруг цели
      if (p < 0.4) for (let d = -5; d <= 5; d++) { set(hx + 2 + d, hy - 4, C.w); set(hx + 2, hy - 4 + d, C.w); }
      const g = Math.round(lerp(10, 2, p)), x1 = cx0 - g, y1 = cy0 - g, x2 = cx0 + cw + g, y2 = cy0 + ch + g;
      for (const [ax, ay, sx, sy] of [[x1, y1, 1, 1], [x2, y1, -1, 1], [x1, y2, 1, -1], [x2, y2, -1, -1]]) for (let d = 0; d < 4; d++) { set(ax + sx * d, ay, fxc); set(ax, ay + sy * d, fxc); }
      if (p > 0.6) set(x1 + 2, y1 + 2, C.red);
    } else if (sp === "hammer") { // ударная волна
      for (let rr = 0; rr < 3; rr++) { const R2 = Math.round(p * 10) + rr * 3; for (let a = 0; a < 6.28; a += 0.25) set(tx + 4 + Math.cos(a) * R2, cy0 + ch + Math.sin(a) * R2 * 0.35, rr ? fxc : C.w); }
    } else if (sp === "spray") { // струя краски
      const r = rng(5);
      for (let n = 0; n < 40; n++) { const q = r() * p, x = lerp(hx + 1, tx, q), spread = q * 6; set(x, lerp(hy - 6, ty, q) + (r() - 0.5) * spread, n % 3 ? fxc : C.w); }
    } else if (sp === "phone") { // вспышка и лучи
      const fl = Math.round(lerp(2, 6, p));
      for (let d = -fl; d <= fl; d++) { set(hx + 1 + d, hy - 4, C.w); set(hx + 1, hy - 4 + d, C.w); }
      for (let b = -1; b <= 1; b++) line(hx + 3, hy - 4 + b * 2, lerp(hx + 3, tx, p), lerp(hy - 4, ty, p) + b * 3 * p, (x, y) => set(x, y, b ? fxc : C.w));
    } else if (sp === "sound") { // звуковые волны
      for (let n = 0; n < 3; n++) { const q = clamp01(p * 1.3 - n * 0.15), x = lerp(hx + 2, tx, q); for (let d = -3; d <= 3; d++) set(x + Math.round(Math.abs(d) * -0.6) + 2, ty + d - 1, n % 2 ? fxc : C.w); }
    } else if (sp === "book" || sp === "prompt") { // буквы летят по спирали
      const r = rng(9);
      for (let n = 0; n < 6; n++) { const q = clamp01(p * 1.4 - n * 0.08), x = lerp(hx + 2, tx, q), y = lerp(hy - 3, ty, q) + Math.sin(q * 9 + n) * 4; rect(x, y, 2, 2, n % 2 ? fxc : C.w); if (r() > 0.5) set(x + 1, y - 1, C.k); }
    } else { // пальцы-пистолет: пуля
      if (p < 0.3) for (let d = -2; d <= 2; d++) { set(hx + 3 + d, hy, C.w); set(hx + 3, hy + d, fxc); }
      const x = lerp(hx + 3, tx, p); rect(x, hy, 3, 1, C.w); set(x - 1, hy, fxc);
    }
  }
  return R.px;
}

// ---------- на экран ----------
// Готовые кадры в стиле канона (арт GPT) вместо кодовой Грейс: оружие -> кадры.
// mz/ej: дуло и окно выброса гильз в долях картинки прицела.
// idle: лист кадров живого покоя (видео нейросети, вырезано), n кадров по cols в ряд, fps.
const ART = { sks: { idle: { src: "grace/sks-idle.webp", n: 60, cols: 10, fps: 12 }, aim: "grace/sks-aim.png", mz: [0.999, 0.186], ej: [0.607, 0.172] } };
const IMGS = {};
const loadImg = (src) => IMGS[src] || (IMGS[src] = Object.assign(new Image(), { src }));

function playArt(canvas, o, mode, art) {
  const ctx = canvas.getContext("2d"), idle = mode === "idle";
  const sc = canvas.width / (idle ? 30 : W);
  canvas.height = Math.round(H * sc);
  const fr = { idle: loadImg(art.idle.src), aim: loadImg(art.aim) }, A = art.idle;
  const draw = (t) => {
    const aim = !idle && t >= 700 && t < 2150;
    const fw = fr.idle.naturalWidth / A.cols, fh = fr.idle.naturalHeight / Math.ceil(A.n / A.cols), k = Math.floor((t / 1000) * A.fps) % A.n;
    const h = H - 3, w = aim ? (h * fr.aim.naturalWidth) / fr.aim.naturalHeight : (h * fw) / fh;
    const shot = [1050, 1230, 1410, 1590, 1770].reduce((k, s) => (t >= s ? t - s : k), 1e9);
    const kick = aim ? (shot < 70 ? 1.2 : shot < 140 ? 0.5 : 0) : 0; // отдача
    const x = (idle ? (30 - w) / 2 : aim ? 3 : 6) - kick, y = 3 - kick / 2;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    if (aim) ctx.drawImage(fr.aim, x * sc, y * sc, w * sc, h * sc);
    else ctx.drawImage(fr.idle, (k % A.cols) * fw, Math.floor(k / A.cols) * fh, fw, fh, x * sc, y * sc, w * sc, h * sc);
    if (idle) return;
    const wa = (h * fr.aim.naturalWidth) / fr.aim.naturalHeight, at = (p) => [3 - kick + p[0] * wa, y + p[1] * h];
    const px = sksFight(raster(), { ...o, art: { mz: at(art.mz), ej: at(art.ej) } }, t);
    for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) { const c = px[yy * W + xx]; if (c) { ctx.fillStyle = c; ctx.fillRect(xx * sc, yy * sc, sc, sc); } }
  };
  const t0 = performance.now();
  let last = -1;
  const loop = (now) => {
    if (!canvas.isConnected) return;
    const t = o.loop ? (now - t0) % o.loop : now - t0 + (o.t0 || 0), q = Math.floor(t / 70);
    if (q !== last && fr.idle.complete && fr.aim.complete) { last = q; draw(q * 70); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

export function play(canvas, o, mode = "fight") {
  if (ART[o.weapon]) return playArt(canvas, o, mode, ART[o.weapon]);
  const ctx = canvas.getContext("2d");
  const cw = mode === "idle" ? 30 : W, ch = H, ox = mode === "idle" ? 0 : 0, oy = mode === "idle" ? 2 : 0;
  const sc = Math.floor(canvas.width / cw);
  canvas.height = ch * sc;
  const t0 = performance.now();
  let last = -1;
  const loop = (now) => {
    if (!canvas.isConnected) return;
    const t = o.loop ? (now - t0) % o.loop : now - t0 + (o.t0 || 0), q = Math.floor(t / 70);
    if (q !== last) {
      last = q;
      const px = renderFrame(o, t, mode);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const c = px[(y + oy) * W + x + ox]; if (c) { ctx.fillStyle = c; ctx.fillRect(x * sc, y * sc, sc, sc); } }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
