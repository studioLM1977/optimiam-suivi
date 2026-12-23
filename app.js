const STORAGE_KEY = "optimiam_v1"; // ne pas renommer : changerait la clé localStorage et viderait les données existantes

/* ---------- sécurité & formatage ---------- */

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeImageUrl(url) {
  if (typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;
  return escapeHtml(trimmed);
}

function formatInlineMarkdown(escapedLine) {
  return escapedLine
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*]+?)\*(?!\*)/g, "$1<em>$2</em>");
}

function renderSafeMarkdown(rawText) {
  const escaped = escapeHtml(String(rawText ?? "").replace(/\r\n?/g, "\n")).trim();
  if (!escaped) return "";

  const lines = escaped.split("\n");
  const html = [];
  let inList = false;
  let para = [];

  const flushPara = () => {
    if (para.length > 0) {
      html.push(`<p>${para.join("<br>")}</p>`);
      para = [];
    }
  };
  const closeList = () => {
    if (inList) {
      html.push("</ul>");
      inList = false;
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const listMatch = trimmed.match(/^(?:[-*•]|\d+\.)\s+(.+)$/);
    if (!trimmed) {
      flushPara();
      closeList();
    } else if (listMatch) {
      flushPara();
      if (!inList) {
        html.push("<ul>");
        inList = true;
      }
      html.push(`<li>${formatInlineMarkdown(listMatch[1])}</li>`);
    } else {
      closeList();
      para.push(formatInlineMarkdown(trimmed));
    }
  }
  flushPara();
  closeList();

  return `<div class="md-content">${html.join("")}</div>`;
}

/* ---------- icônes (SVG ligne, remplace les emoji) ---------- */

const ICON_PATHS = {
  home: `<path d="M4 11 12 4l8 7"/><rect x="6" y="10.5" width="12" height="9.5" rx="1.2"/><line x1="10" y1="20" x2="10" y2="14"/><line x1="14" y1="20" x2="14" y2="14"/><line x1="10" y1="14" x2="14" y2="14"/>`,
  meal: `<line x1="7" y1="2" x2="7" y2="8"/><line x1="9.5" y1="2" x2="9.5" y2="8"/><line x1="12" y1="2" x2="12" y2="8"/><line x1="7" y1="8" x2="12" y2="8"/><line x1="9.5" y1="8" x2="9.5" y2="21"/><rect x="14" y="2" width="4" height="9" rx="2"/><line x1="16" y1="11" x2="16" y2="21"/>`,
  history: `<path d="M3 17l6-6 4 4 8-8"/><path d="M15 6h6v6"/>`,
  calm: `<circle cx="12" cy="12" r="3.2"/><circle cx="12" cy="12" r="7.2" stroke-dasharray="2.4 3.4"/><circle cx="12" cy="12" r="10.6" stroke-dasharray="1.6 3.6" opacity="0.55"/>`,
  settings: `<line x1="6" y1="4" x2="6" y2="20"/><circle cx="6" cy="9" r="2"/><line x1="12" y1="4" x2="12" y2="20"/><circle cx="12" cy="15" r="2"/><line x1="18" y1="4" x2="18" y2="20"/><circle cx="18" cy="7" r="2"/>`,
  scan: `<path d="M4 8V4H8"/><path d="M16 4H20V8"/><path d="M4 16V20H8"/><path d="M20 16V20H16"/><line x1="8" y1="9" x2="8" y2="15"/><line x1="10.6" y1="9" x2="10.6" y2="15" stroke-width="3"/><line x1="13.2" y1="9" x2="13.2" y2="15"/><line x1="15.8" y1="9" x2="15.8" y2="15" stroke-width="3"/>`,
  camera: `<path d="M4 7.5h3.2L8.6 5h6.8l1.4 2.5H20a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5a1 1 0 0 1 1-1Z"/><circle cx="12" cy="13.2" r="3.4"/>`,
  checkCircle: `<circle cx="12" cy="12" r="8.5"/><path d="M8.2 12.3l2.6 2.6 5-5.4"/>`,
  alertTriangle: `<path d="M12 4.2 21 20H3Z"/><line x1="12" y1="10" x2="12" y2="14.3"/><circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none"/>`,
  target: `<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.1" fill="currentColor" stroke="none"/>`,
  lock: `<rect x="5" y="11" width="14" height="9" rx="2.2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>`,
  unlock: `<rect x="5" y="11" width="14" height="9" rx="2.2"/><path d="M11 11V7a4 4 0 0 1 8 0"/>`,
  sparkle: `<path d="M12 3v4.2M12 16.8V21M3 12h4.2M16.8 12H21M6.1 6.1l2.9 2.9M15 15l2.9 2.9M17.9 6.1 15 9M9 15l-2.9 2.9"/>`,
  close: `<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>`,
  ask: `<rect x="3" y="4" width="18" height="12" rx="3"/><path d="M8 16v4l5-4"/><line x1="7" y1="8" x2="17" y2="8"/><line x1="7" y1="11" x2="13" y2="11"/>`,
  edit: `<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>`,
  copy: `<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>`,
  chevronRight: `<polyline points="9 6 15 12 9 18"/>`,
  flame: `<path d="M12 3c.5 3.5 5 5.2 5 10a5 5 0 0 1-10 0c0-2.5 1.3-4.6 2.8-6.1.2 1.5 1 2.4 2.2 2.4-1-2.2-.8-4.5 0-6.3Z"/>`,
  droplet: `<path d="M12 3.2 6.8 11a6 6 0 1 0 10.4 0Z"/>`,
  search: `<circle cx="11" cy="11" r="7.2"/><line x1="20" y1="20" x2="16.2" y2="16.2"/>`,
  walk: `<circle cx="13.5" cy="4.5" r="1.8"/><path d="M10.5 21l1.5-5.5-2.5-2.5 2-4 3 1.5 2.5 1"/><path d="M14.5 15.5l2 5.5"/><path d="M9.5 10l-2 3.5"/>`,
  scale: `<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.5 10.5a4.5 4.5 0 0 1 7 0"/><line x1="12" y1="10.5" x2="13.8" y2="8.2"/>`
};

function icon(name, opts = {}) {
  const size = opts.size || 18;
  const strokeWidth = opts.strokeWidth || 1.7;
  const style = opts.color ? ` style="color:${opts.color}"` : "";
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${style}>${ICON_PATHS[name]}</svg>`;
}

const DEFAULT_SETTINGS = {
  mode: "foie", // "standard" | "foie"
  weightStartKg: 74,
  weightGoalKg: 69,
  sugarCutoffHour: 18,
  kcalFloor: 1300,
  sugarBudgetG: 25,
  fatBudgetG: 55,
  saltBudgetG: 6,
  walkGoalMin: 30,
  fatThresholds: { collation: 5, repas: 12 },
  slots: [
    { id: "collation_matin", label: "Collation 10h", type: "collation" },
    { id: "dejeuner", label: "Déjeuner", type: "repas" },
    { id: "collation_am", label: "Collation 16h", type: "collation" },
    { id: "diner", label: "Dîner", type: "repas" }
  ]
};

const BASE_FOOD_CATS_FALLBACK = ["Féculents", "Légumes", "Fruits", "Protéines", "Produits laitiers", "Matières grasses"];

let BASE_FOODS = [];
let BASE_FOOD_CATS = BASE_FOOD_CATS_FALLBACK;
let baseFoodsPromise = null;

function normalizeText(s) {
  return String(s ?? "")
    .replace(/\u0153/gi, "oe")
    .replace(/\u00e6/gi, "ae")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function loadBaseFoods() {
  if (!baseFoodsPromise) {
    baseFoodsPromise = fetch("./ciqual.json")
      .then((r) => {
        if (!r.ok) throw new Error("Ciqual HTTP error");
        return r.json();
      })
      .then((data) => {
        BASE_FOODS = data.map((f) => ({ ...f, _norm: normalizeText(f.name) }));
        const seen = [];
        BASE_FOODS.forEach((f) => { if (!seen.includes(f.cat)) seen.push(f.cat); });
        BASE_FOOD_CATS = seen;
        return BASE_FOODS;
      })
      .catch(() => {
        baseFoodsPromise = null;
        BASE_FOODS = [];
        return BASE_FOODS;
      });
  }
  return baseFoodsPromise;
}

function mergeSettings(rawSettings) {
  const base = structuredClone(DEFAULT_SETTINGS);
  if (!rawSettings || typeof rawSettings !== "object") return base;
  const merged = Object.assign(base, rawSettings);
  merged.fatThresholds = Object.assign(
    structuredClone(DEFAULT_SETTINGS.fatThresholds),
    rawSettings.fatThresholds && typeof rawSettings.fatThresholds === "object" ? rawSettings.fatThresholds : {}
  );
  if (!Array.isArray(merged.slots) || merged.slots.length === 0) {
    merged.slots = structuredClone(DEFAULT_SETTINGS.slots);
  }
  return merged;
}

function normalizeLoadedData(parsed) {
  const safe = parsed && typeof parsed === "object" ? parsed : {};
  return {
    settings: mergeSettings(safe.settings),
    days: safe.days && typeof safe.days === "object" && !Array.isArray(safe.days) ? safe.days : {},
    scannedProducts: Array.isArray(safe.scannedProducts) ? safe.scannedProducts : [],
    cravingsResisted: Number.isFinite(Number(safe.cravingsResisted)) ? Math.max(0, Number(safe.cravingsResisted)) : 0
  };
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = normalizeLoadedData({});
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    return normalizeLoadedData(JSON.parse(raw));
  } catch {
    return normalizeLoadedData({});
  }
}

function saveData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DATA));
    return true;
  } catch {
    toast("Stockage plein — exporte une sauvegarde dans les Réglages.");
    return false;
  }
}

function saveScannedProduct({ code, name, brand, quantity }) {
  if (!per100Ref) return;
  const product = {
    code: code || null,
    name,
    brand: brand || "",
    quantity: quantity || null,
    kcal: per100Ref.kcal,
    fat: per100Ref.fat,
    carb: per100Ref.carb,
    sugar: per100Ref.sugar,
    salt: per100Ref.salt,
    scannedAt: new Date().toISOString()
  };
  DATA.scannedProducts = DATA.scannedProducts.filter((p) => !(code && p.code === code));
  DATA.scannedProducts.unshift(product);
  if (DATA.scannedProducts.length > 200) {
    DATA.scannedProducts = DATA.scannedProducts.slice(0, 200);
  }
  saveData();
}

function searchScannedProducts(query) {
  const tokens = normalizeText(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  return DATA.scannedProducts.filter((p) => {
    const hay = normalizeText(`${p.name} ${p.brand || ""}`);
    return tokens.every((t) => hay.includes(t));
  });
}

/* ---------- dates locales (évite le décalage UTC entre minuit et 2h) ---------- */

function todayKey(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseLocalDate(key) {
  const parts = String(key).split("-").map(Number);
  if (parts.length === 3 && parts.every(Number.isFinite)) {
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date(key);
}

function getDay(key, create = true) {
  if (!DATA.days[key] && create) {
    DATA.days[key] = { weightKg: null, walkMin: null, meals: [] };
  }
  if (DATA.days[key] && !Array.isArray(DATA.days[key].meals)) {
    DATA.days[key].meals = [];
  }
  return DATA.days[key];
}

function uid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().slice(0, 10);
  }
  return Math.random().toString(36).slice(2, 10);
}

let DATA = loadData();
let currentView = "dashboard";
let historyRange = 7;
let prefillSlotId = null;
let editingMeal = null; // { dayKey, mealId } | null
let iaConversation = []; // [{ role: "user"|"model", text: string }]

// État du minuteur Panique (horodaté pour survivre à la mise en veille iOS)
const PANIC_DURATION_SEC = 600;
let panicInterval = null;
let panicRunning = false;
let panicRemainingSec = PANIC_DURATION_SEC;
let panicEndAt = null;
let panicMsgIdx = 0;

const PANIC_MESSAGES = [
  "Bois un grand verre d'eau et attends 10 minutes — c'est peut-être juste de la fatigue qui joue les gourmandes.",
  "Une envie dure rarement plus de 15 minutes si on ne la nourrit pas. Le paquet de biscuits, lui, dure beaucoup plus longtemps si tu ne l'ouvres pas.",
  "Tu n'as pas besoin de te justifier. Juste de tenir 10 minutes. Le frigo n'ira nulle part.",
  "Respire lentement en suivant le cercle. Le cerveau se calme bien avant que l'estomac n'arrête de râler.",
  "T'as déjà tenu pire que ça. Genre une réunion qui aurait pu être un email.",
  "Le sucre te promet du réconfort. C'est un habitué du mensonge.",
  "10 minutes, c'est à peu près le temps qu'il faut pour regretter d'avoir craqué. Dans les deux sens, d'ailleurs.",
  "SAB-STENIR, ça se conjugue surtout maintenant, tout de suite, ici."
];

/* ---------- helpers de calcul ---------- */

function slotById(id) {
  return DATA.settings.slots.find((s) => s.id === id);
}

function slotThreshold(slotId) {
  const slot = slotById(slotId);
  if (!slot) return DATA.settings.fatThresholds.repas;
  return Number(DATA.settings.fatThresholds[slot.type]) || DATA.settings.fatThresholds.repas;
}

function safePct(value, budget) {
  const b = Number(budget);
  if (!Number.isFinite(b) || b <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round(((Number(value) || 0) / b) * 100)));
}

function effectiveCarb(m) {
  // le glucide total ne peut pas être < aux sucres qu'il contient
  // (garde-fou pour les repas enregistrés avant l'ajout du champ glucides)
  return Math.max(Number(m.carbG) || 0, Number(m.sugarG) || 0);
}

function sumDay(day) {
  const totals = { kcal: 0, fat: 0, carb: 0, sugar: 0, salt: 0 };
  if (!day || !Array.isArray(day.meals)) return totals;
  day.meals.forEach((m) => {
    totals.kcal += Number(m.kcal) || 0;
    totals.fat += Number(m.fatG) || 0;
    totals.carb += effectiveCarb(m);
    totals.sugar += Number(m.sugarG) || 0;
    totals.salt += Number(m.saltG) || 0;
  });
  return totals;
}

function mealsBySlot(day, slotId) {
  if (!day || !Array.isArray(day.meals)) return [];
  return day.meals.filter((m) => m.slotId === slotId);
}

function slotFatTotal(day, slotId, excludeMealId = null) {
  return mealsBySlot(day, slotId)
    .filter((m) => !excludeMealId || m.id !== excludeMealId)
    .reduce((acc, m) => acc + (Number(m.fatG) || 0), 0);
}

function isAfterCutoff(now = new Date()) {
  return now.getHours() >= DATA.settings.sugarCutoffHour;
}

function weightSeries(days) {
  const keys = Object.keys(DATA.days).sort();
  const withWeight = keys
    .filter((k) => DATA.days[k] && DATA.days[k].weightKg != null && Number.isFinite(Number(DATA.days[k].weightKg)))
    .map((k) => ({ date: k, weightKg: Number(DATA.days[k].weightKg) }));
  return withWeight.slice(-days);
}

function weekWeightDelta() {
  const series = weightSeries(30);
  if (series.length < 2) return null;
  const last = series[series.length - 1].weightKg;
  const weekAgoDate = new Date();
  weekAgoDate.setDate(weekAgoDate.getDate() - 7);
  const cutoff = todayKey(weekAgoDate);
  const before = [...series].reverse().find((s) => s.date <= cutoff);
  if (!before) return null;
  return +(last - before.weightKg).toFixed(1);
}

function recentFrequentMeals(limit = 6) {
  const byKey = new Map();
  const keys = Object.keys(DATA.days).sort().reverse().slice(0, 30);
  keys.forEach((k) => {
    const d = DATA.days[k];
    if (!d || !Array.isArray(d.meals)) return;
    [...d.meals].reverse().forEach((m) => {
      if (!m || !m.name) return;
      const norm = normalizeText(m.name);
      const existing = byKey.get(norm);
      if (existing) {
        existing.count += 1;
      } else {
        byKey.set(norm, { meal: m, count: 1, lastDate: k });
      }
    });
  });
  return [...byKey.values()]
    .sort((a, b) => b.count - a.count || b.lastDate.localeCompare(a.lastDate))
    .slice(0, limit)
    .map((x) => x.meal);
}

const EMPTY_SLOT_JOKES = [
  "Rien noté. Le silence est éloquent.",
  "Créneau vide. Ça compte aussi comme une victoire.",
  "Rien à signaler ici. Suspect, mais on valide.",
  "Vide. Comme prévu, comme souhaité.",
  "Aucune trace de grignotage. Beau travail.",
  "Créneau libre. Profites-en pour respirer.",
  "Rien noté. SAB-STENIR salue la performance."
];

function emptySlotNote(slotId = "", dayKey = "") {
  const seedStr = `${dayKey}:${slotId}`;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = ((hash << 5) - hash + seedStr.charCodeAt(i)) | 0;
  }
  return EMPTY_SLOT_JOKES[Math.abs(hash) % EMPTY_SLOT_JOKES.length];
}

const TAGLINES = [
  "La gourmandise a rendez-vous, elle attendra.",
  "Aujourd'hui, on regarde le gâteau dans les yeux et on gagne.",
  "Le frigo n'a pas changé d'avis depuis hier. Toi non plus.",
  "Discipline du jour : niveau ceinture noire.",
  "On ne craque pas, on négocie avec soi-même. Et on gagne.",
  "Le sucre a demandé une prolongation. Refusé.",
  "Aujourd'hui : foie au calme, esprit tranquille.",
  "Petite victoire discrète, grand progrès silencieux.",
  "On n'abandonne pas un jeudi. Ni un autre jour d'ailleurs.",
  "Le paquet de gâteaux resurgit toujours au mauvais moment. On le regarde passer.",
  "Pas de miracle, juste de la constance. Et un peu d'humour.",
  "S'abstenir, ce n'est pas se priver. C'est reprendre la main.",
  "Le tiroir à chocolat te teste. Tu tiens le score.",
  "Aujourd'hui, la raison gagne un point face à l'envie.",
  "Ton foie ne demande pas grand-chose. Juste un peu de retenue.",
  "Une envie n'est pas un ordre. C'est juste bruyant.",
  "SAB-STENIR : parce que dire non a parfois du style.",
  "Le grignotage improvisé, c'est pour les amateurs.",
  "On tient la barre, même quand le vent (et le buffet) souffle fort.",
  "Rien de spectaculaire aujourd'hui. Juste du solide.",
  "La volonté, c'est un muscle. Celui-là, on l'entraîne.",
  "Chaque petit choix compte. Même celui-ci, là, maintenant.",
  "Pas de trophée pour aujourd'hui. Juste la satisfaction de tenir.",
  "Le frigo t'appelle. Tu ne réponds pas à ce numéro."
];

function todayTagline() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now - start) / 86400000);
  return TAGLINES[dayOfYear % TAGLINES.length];
}

const WALK_MET = 3.5; // marche modérée ~5 km/h

function estimateWalkKcal(minutes, weightKg) {
  if (!minutes || !weightKg) return 0;
  return (WALK_MET * 3.5 * weightKg / 200) * minutes;
}

function currentWeightRef(day) {
  return (day && day.weightKg) ?? DATA.settings.weightStartKg;
}

function budgetItemHTML(label, value, budget) {
  const pct = safePct(value, budget);
  const color = pct > 80 ? "var(--danger)" : pct > 50 ? "var(--gold)" : "var(--ok)";
  return `<div class="detail-item">
    <span class="wlabel">${escapeHtml(label)}</span>
    <span class="wval">${fmt(value, 1)} / ${fmt(budget)} g</span>
    <span class="gauge-sub" style="color:${color}; font-weight:700;">${pct}%</span>
  </div>`;
}

function mealMetaLine(m) {
  return `${fmt(m.kcal || 0)} kcal · ${fmt(m.fatG || 0, 1)}g lipides · ${fmt(effectiveCarb(m), 1)}g glucides (dont ${fmt(m.sugarG || 0, 1)}g sucres) · ${fmt(m.saltG || 0, 1)}g sel`;
}

/* ---------- rendu ---------- */

function fmt(n, d = 0) {
  return (Number(n) || 0).toLocaleString("fr-FR", { minimumFractionDigits: d, maximumFractionDigits: d });
}

function toast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("show"), 2400);
}

function renderTopbar() {
  document.getElementById("today-label").textContent = new Date().toLocaleDateString("fr-FR", {
    weekday: "long", day: "numeric", month: "long"
  });
  document.getElementById("tagline-label").textContent = todayTagline();
  const badge = document.getElementById("topbar-mode-badge");
  if (badge) {
    const isFoie = DATA.settings.mode === "foie";
    badge.textContent = isFoie ? "Foie / MASB" : "Standard";
    badge.className = `brand-pill ${isFoie ? "" : "standard"}`;
  }
}

function buildActivityRingsHTML(totals, day) {
  const sugarPct = safePct(totals.sugar, DATA.settings.sugarBudgetG);
  const fatPct = safePct(totals.fat, DATA.settings.fatBudgetG);
  const walkPct = safePct(day.walkMin || 0, DATA.settings.walkGoalMin);

  const ring = (r, pct, color) => {
    const c = 2 * Math.PI * r;
    const visualPct = pct > 0 ? Math.max(4, pct) : 0;
    const offset = c * (1 - visualPct / 100);
    return `
      <circle cx="60" cy="60" r="${r}" fill="none" stroke="${color}" stroke-opacity="0.16" stroke-width="10"/>
      <circle cx="60" cy="60" r="${r}" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round"
        stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" transform="rotate(-90 60 60)"/>
    `;
  };

  return `
    <div class="rings-card">
      <div class="rings-head">
        <span class="card-title"><span class="cat-badge pink">${icon("flame", { size: 14 })}</span>Anneaux du jour</span>
        <span style="font-size:0.74rem; font-weight:600; color:var(--label-2);">${fmt(totals.kcal)} kcal</span>
      </div>
      <div class="rings-body">
        <svg class="rings-svg" viewBox="0 0 120 120" role="img" aria-label="Anneaux sucres ${sugarPct}%, lipides ${fatPct}%, marche ${walkPct}%">
          ${ring(50, sugarPct, "#ff375f")}
          ${ring(37, fatPct, "#ff9500")}
          ${ring(24, walkPct, "#34c759")}
        </svg>
        <div class="rings-legend">
          <div class="ring-stat">
            <span class="ring-stat-label" style="color:var(--pink);"><span class="ring-dot" style="background:var(--pink);"></span>${DATA.settings.mode === "foie" ? "Fructose / Sucres" : "Sucres"}</span>
            <span class="ring-stat-val">${fmt(totals.sugar, 1)}<span class="ring-stat-sub">/ ${fmt(DATA.settings.sugarBudgetG)} g · ${sugarPct}%</span></span>
          </div>
          <div class="ring-stat">
            <span class="ring-stat-label" style="color:var(--orange-deep);"><span class="ring-dot" style="background:var(--orange);"></span>Lipides</span>
            <span class="ring-stat-val">${fmt(totals.fat, 1)}<span class="ring-stat-sub">/ ${fmt(DATA.settings.fatBudgetG)} g · ${fatPct}%</span></span>
          </div>
          <div class="ring-stat">
            <span class="ring-stat-label" style="color:var(--green-deep);"><span class="ring-dot" style="background:var(--green);"></span>Marche</span>
            <span class="ring-stat-val">${fmt(day.walkMin || 0)}<span class="ring-stat-sub">/ ${fmt(DATA.settings.walkGoalMin)} min · ${walkPct}%</span></span>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderDashboard() {
  const key = todayKey();
  const day = getDay(key);
  const totals = sumDay(day);
  const mode = DATA.settings.mode;
  const root = document.getElementById("view-dashboard");

  const badge = document.getElementById("topbar-mode-badge");
  if (badge) {
    badge.textContent = mode === "foie" ? "Foie / MASB" : "Standard";
    badge.className = `brand-pill ${mode === "foie" ? "" : "standard"}`;
  }

  const now = new Date();
  const cutoffOn = isAfterCutoff(now);
  const hoursLeft = DATA.settings.sugarCutoffHour - now.getHours() - now.getMinutes() / 60;
  const cutoffLabel = cutoffOn
    ? `Sucre bloqué — actif (après ${DATA.settings.sugarCutoffHour}h)`
    : `Coupure sucre à ${DATA.settings.sugarCutoffHour}h — dans ${Math.max(0, hoursLeft).toFixed(1)}h`;

  const saltPct = safePct(totals.salt, DATA.settings.saltBudgetG);
  const saltGaugeHTML = `
    <div class="gauge">
      <div class="gauge-top">
        <span class="gauge-top-left"><span class="cat-badge teal">${icon("droplet", { size: 13 })}</span><span>Sel</span></span>
        <span>${saltPct > 80 ? icon("alertTriangle", { size: 15, color: "var(--red)" }) : icon("checkCircle", { size: 15, color: "var(--green-deep)" })}</span>
      </div>
      <div class="gauge-val">${fmt(totals.salt, 1)} g</div>
      <div class="gauge-sub">/ ${fmt(DATA.settings.saltBudgetG)} g · ${saltPct}%</div>
      <div class="gauge-bar"><div class="gauge-fill" style="width:${saltPct}%; background:${saltPct > 80 ? "var(--red)" : saltPct > 50 ? "var(--orange)" : "var(--teal)"};"></div></div>
    </div>`;

  let gaugesHTML = buildActivityRingsHTML(totals, day);
  if (mode === "foie") {
    const lastMeal = day.meals[day.meals.length - 1];
    const lastSlot = lastMeal ? slotById(lastMeal.slotId) : null;
    const lastSlotTotal = lastMeal ? slotFatTotal(day, lastMeal.slotId) : 0;
    const lastThreshold = lastMeal ? slotThreshold(lastMeal.slotId) : DATA.settings.fatThresholds.repas;
    const lastOver = lastSlotTotal > lastThreshold;
    const lastPct = safePct(lastSlotTotal, lastThreshold);
    const kcalPct = safePct(totals.kcal, DATA.settings.kcalFloor);
    const delta = weekWeightDelta();

    gaugesHTML += `
      <div class="cutoff-strip ${cutoffOn ? "active-lock" : ""}">
        <span class="dot ${cutoffOn ? "on" : "off"}"></span>
        <span>${escapeHtml(cutoffLabel)}</span>
      </div>
      <div class="gauge-row">
        <div class="gauge">
          <div class="gauge-top">
            <span class="gauge-top-left"><span class="cat-badge orange">${icon("target", { size: 13 })}</span><span>${lastSlot ? escapeHtml(lastSlot.label) : "Dernier créneau"}</span></span>
            <span>${lastOver ? icon("alertTriangle", { size: 15, color: "var(--red)" }) : icon("checkCircle", { size: 15, color: "var(--green-deep)" })}</span>
          </div>
          <div class="gauge-val">${fmt(lastSlotTotal, 1)} g</div>
          <div class="gauge-sub">/ ${fmt(lastThreshold, 1)} g seuil</div>
          <div class="gauge-bar"><div class="gauge-fill" style="width:${lastPct}%; background:${lastOver ? "var(--red)" : "var(--orange)"};"></div></div>
        </div>
        ${saltGaugeHTML}
      </div>
      <div class="card">
        <div class="kcal-top">
          <span class="card-title"><span class="cat-badge pink">${icon("flame", { size: 13 })}</span>Apport du jour</span>
          <span class="kcal-val">${fmt(totals.kcal)} <span style="font-size:0.85rem; font-weight:600; color:var(--label-2);">kcal</span></span>
        </div>
        <div class="kcal-bar"><div class="kcal-fill" style="width:${kcalPct}%; background:${totals.kcal < DATA.settings.kcalFloor ? "var(--pink)" : "var(--green)"};"></div></div>
        <div class="kcal-note ${totals.kcal < DATA.settings.kcalFloor ? "warn" : "ok"}">
          ${totals.kcal < DATA.settings.kcalFloor ? `${icon("alertTriangle", { size: 14 })} Sous le plancher de sécurité (${fmt(DATA.settings.kcalFloor)} kcal)` : `${icon("checkCircle", { size: 14 })} Au-dessus du plancher de sécurité`}
        </div>
      </div>
      <div class="metric-strip">
        <div style="display:flex; align-items:center; gap:0.55rem;">
          <span class="cat-badge blue">${icon("scale", { size: 14 })}</span>
          <div><div class="wlabel">Objectif</div><div class="wval">-${fmt(Math.max(0, DATA.settings.weightStartKg - DATA.settings.weightGoalKg), 1)} kg</div></div>
        </div>
        <div><div class="wlabel">7 jours</div><div class="wval">${delta != null ? (delta > 0 ? "+" : "") + fmt(delta, 1) + " kg" : "—"}</div></div>
        <div><label class="wlabel" for="weight-input" style="text-align:right;">Poids (kg)</label><input id="weight-input" type="number" step="0.1" min="20" max="300" placeholder="—" value="${day.weightKg ?? ""}"></div>
      </div>
    `;
  } else {
    gaugesHTML += `
      <div class="gauge-row">
        <div class="gauge">
          <div class="gauge-top">
            <span class="gauge-top-left"><span class="cat-badge pink">${icon("flame", { size: 13 })}</span><span>Énergie</span></span>
          </div>
          <div class="gauge-val">${fmt(totals.kcal)}</div>
          <div class="gauge-sub">kcal aujourd'hui</div>
        </div>
        ${saltGaugeHTML}
      </div>
    `;
  }

  const walkKcal = estimateWalkKcal(day.walkMin, currentWeightRef(day));
  const walkStripHTML = `
    <div class="metric-strip">
      <div style="display:flex; align-items:center; gap:0.55rem;">
        <span class="cat-badge green">${icon("walk", { size: 14 })}</span>
        <div>
          <div class="wlabel">Marche</div>
          <div class="wval">${fmt(day.walkMin || 0)} <span style="font-size:0.78rem; font-weight:500; color:var(--label-2);">/ ${fmt(DATA.settings.walkGoalMin)} min</span></div>
        </div>
      </div>
      <div><label class="wlabel" for="walk-input" style="text-align:right;">Minutes</label><input id="walk-input" type="number" min="0" max="600" step="1" placeholder="0" value="${day.walkMin ?? ""}"></div>
    </div>
    ${day.walkMin ? `<div class="empty-note" style="margin:-0.45rem 0.35rem 0.85rem;">≈ ${fmt(walkKcal)} kcal brûlées (marche modérée)</div>` : ""}
  `;

  let slotsHTML = `
    <div class="section-header">
      <span class="section-title">Repas du jour</span>
      <button type="button" class="btn tint small" id="day-recap-btn">Récap</button>
    </div>`;

  DATA.settings.slots.forEach((slot) => {
    const meals = mealsBySlot(day, slot.id);
    const threshold = slotThreshold(slot.id);
    const totalFat = meals.reduce((acc, m) => acc + (Number(m.fatG) || 0), 0);
    const slotOver = mode === "foie" && totalFat > threshold;

    const badgeHTML = mode === "foie"
      ? (meals.length > 0
        ? `<span class="slot-total-badge ${slotOver ? "warn" : "ok"}">${fmt(totalFat, 1)} / ${fmt(threshold, 1)} g ${icon(slotOver ? "alertTriangle" : "checkCircle", { size: 12 })}</span>`
        : `<span class="thresh">seuil ${fmt(threshold, 1)} g</span>`)
      : "";

    slotsHTML += `<div class="meal-slot">
      <div class="meal-slot-head">
        <span>${escapeHtml(slot.label)}</span>
        <div class="slot-head-right">
          ${badgeHTML}
          <button type="button" class="slot-add-btn" data-add-slot="${escapeHtml(slot.id)}" title="Ajouter dans ${escapeHtml(slot.label)}" aria-label="Ajouter dans ${escapeHtml(slot.label)}">+</button>
        </div>
      </div>
      ${meals.length === 0
        ? `<div class="empty-slot-card">${escapeHtml(emptySlotNote(slot.id, key))}</div>`
        : `<div class="ios-group">${meals.map((m) => {
          const itemOver = mode === "foie" && Number(m.fatG) > threshold;
          return `<div class="meal-row" data-view-meal="${escapeHtml(m.id)}">
            <div>
              <div class="meal-name">${escapeHtml(m.name)}</div>
              <div class="meal-meta">${escapeHtml(mealMetaLine(m))}</div>
            </div>
            <div style="display:flex; align-items:center;">
              <div class="meal-fig ${itemOver ? "warn" : "ok"}">${fmt(m.fatG || 0, 1)} g</div>
              <button type="button" data-del="${escapeHtml(m.id)}" title="Supprimer" aria-label="Supprimer ${escapeHtml(m.name)}">${icon("close", { size: 14 })}</button>
            </div>
          </div>`;
        }).join("")}</div>`}
    </div>`;
  });

  root.innerHTML = `
    <div class="toggle-pill" id="mode-toggle" role="tablist" aria-label="Mode de suivi">
      <button type="button" role="tab" aria-selected="${mode === "standard"}" data-mode="standard" class="${mode === "standard" ? "active" : ""}">Standard</button>
      <button type="button" role="tab" aria-selected="${mode === "foie"}" data-mode="foie" class="${mode === "foie" ? "active" : ""}">Foie / MASB</button>
    </div>
    ${gaugesHTML}
    ${walkStripHTML}
    ${slotsHTML}
    <button type="button" class="btn" id="add-meal-btn" style="margin-top:0.4rem;">Ajouter un repas</button>
  `;

  root.querySelectorAll("[data-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      DATA.settings.mode = btn.dataset.mode;
      saveData();
      renderDashboard();
    });
  });
  root.querySelectorAll("[data-del]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      day.meals = day.meals.filter((m) => m.id !== btn.dataset.del);
      saveData();
      renderDashboard();
      toast("Repas supprimé.");
    });
  });
  root.querySelectorAll("[data-view-meal]").forEach((row) => {
    row.addEventListener("click", () => {
      showMealDetailModal(row.dataset.viewMeal, key, null);
    });
  });
  root.querySelectorAll("[data-add-slot]").forEach((btn) => {
    btn.addEventListener("click", () => {
      editingMeal = null;
      prefillSlotId = btn.dataset.addSlot;
      switchView("ajouter");
    });
  });
  document.getElementById("day-recap-btn").addEventListener("click", () => showDayDetailModal(key));
  document.getElementById("add-meal-btn").addEventListener("click", () => {
    editingMeal = null;
    prefillSlotId = null;
    switchView("ajouter");
  });
  const weightInput = document.getElementById("weight-input");
  if (weightInput) {
    weightInput.addEventListener("change", () => {
      const val = weightInput.value === "" ? null : Number(weightInput.value);
      day.weightKg = val != null && Number.isFinite(val) && val > 0 ? val : null;
      saveData();
      renderDashboard();
      toast("Poids noté. La balance ne juge pas (enfin, un peu).");
    });
  }
  document.getElementById("walk-input").addEventListener("change", (e) => {
    const val = e.target.value === "" ? null : Number(e.target.value);
    day.walkMin = val != null && Number.isFinite(val) && val >= 0 ? Math.round(val) : null;
    saveData();
    renderDashboard();
    toast("Marche enregistrée. Les jambes ont fait leur part du contrat.");
  });
}

function defaultSlotForNow() {
  const h = new Date().getHours();
  if (h < 12) return "collation_matin";
  if (h < 15) return "dejeuner";
  if (h < 18) return "collation_am";
  return "diner";
}

function updateMealLivePreview() {
  const previewEl = document.getElementById("meal-live-preview");
  if (!previewEl) return;
  if (DATA.settings.mode !== "foie") {
    previewEl.innerHTML = "";
    return;
  }

  const slotId = document.getElementById("f-slot").value;
  const fatVal = Number(document.getElementById("f-fat").value) || 0;
  const sugarVal = Number(document.getElementById("f-sugar").value) || 0;
  const nameVal = document.getElementById("f-name").value.trim();

  if (!nameVal && fatVal === 0 && sugarVal === 0) {
    previewEl.innerHTML = "";
    return;
  }

  const targetDayKey = editingMeal ? editingMeal.dayKey : todayKey();
  const day = getDay(targetDayKey, false);
  const existingFat = slotFatTotal(day, slotId, editingMeal ? editingMeal.mealId : null);
  const projectedFat = existingFat + fatVal;
  const threshold = slotThreshold(slotId);
  const slot = slotById(slotId);
  const over = projectedFat > threshold;
  const sugarLate = !editingMeal && isAfterCutoff() && sugarVal > 0;

  const warnings = [];
  if (over) {
    warnings.push(`Dépasse le seuil ${slot ? escapeHtml(slot.label) : ""} (${fmt(projectedFat, 1)} / ${fmt(threshold, 1)} g lipides)`);
  }
  if (sugarLate) {
    warnings.push(`Sucres (${fmt(sugarVal, 1)} g) après la coupure de ${DATA.settings.sugarCutoffHour}h`);
  }

  if (warnings.length > 0) {
    previewEl.innerHTML = `<div class="preview-strip warn">${icon("alertTriangle", { size: 15 })}<span>${warnings.join(" · ")}</span></div>`;
  } else {
    previewEl.innerHTML = `<div class="preview-strip ok">${icon("checkCircle", { size: 15 })}<span>Créneau ${slot ? escapeHtml(slot.label) : ""} : ${fmt(projectedFat, 1)} / ${fmt(threshold, 1)} g lipides — dans les clous</span></div>`;
  }
}

function renderAjouter() {
  const root = document.getElementById("view-ajouter");
  const editTarget = editingMeal
    ? (getDay(editingMeal.dayKey, false)?.meals.find((m) => m.id === editingMeal.mealId) || null)
    : null;
  if (editingMeal && !editTarget) editingMeal = null;

  const selectedSlot = editTarget ? editTarget.slotId : (prefillSlotId || defaultSlotForNow());
  prefillSlotId = null;

  const quickPicks = editTarget ? [] : recentFrequentMeals(6);

  root.innerHTML = `
    <div class="view-header"><h2 class="view-title">${editTarget ? "Modifier le repas" : "Ajouter un repas"}</h2></div>
    <p class="empty-note" style="margin-bottom:0.85rem;">${editTarget ? "Ajuste les valeurs — mieux vaut corriger que tricher." : "Confession alimentaire, sans jugement (enfin, presque)."}</p>

    ${editTarget ? `
      <div class="edit-banner">
        <span>Modification : ${escapeHtml(editTarget.name)}</span>
        <button type="button" class="btn ghost small" id="cancel-edit-btn">Annuler</button>
      </div>
    ` : `
      <div class="action-grid">
        <button type="button" class="action-tile" id="scan-toggle">
          <span class="cat-badge blue">${icon("scan", { size: 15 })}</span>
          <span class="action-tile-title">Code-barre</span>
          <span class="action-tile-sub">Scan caméra</span>
        </button>
        <button type="button" class="action-tile" id="photo-toggle">
          <span class="cat-badge indigo">${icon("camera", { size: 15 })}</span>
          <span class="action-tile-title">Photo étiquette</span>
          <span class="action-tile-sub">Lecture IA</span>
        </button>
      </div>
      <div id="scanner-wrap" style="display:none; margin-bottom:0.85rem;">
        <div id="reader"></div>
        <div class="empty-note" id="scan-status" style="margin-top:0.35rem;">Vise le code-barre. Pas de pression.</div>
      </div>
      <input type="file" id="photo-input" accept="image/*" capture="environment" style="display:none;">
      <div class="empty-note" id="photo-status" style="display:none; margin-bottom:0.75rem;"></div>

      ${quickPicks.length > 0 ? `
        <div class="quick-picks">
          <div class="section-kicker" style="margin:0 0.25rem 0.3rem;">Tes classiques (1 tap)</div>
          <div class="quick-picks-row" id="quick-picks-row">
            ${quickPicks.map((m, i) => `<button type="button" class="quick-pick-btn" data-quick-idx="${i}">${escapeHtml(m.name)} · ${fmt(m.kcal)} kcal</button>`).join("")}
          </div>
        </div>
      ` : ""}

      <div class="search-trigger-group">
        <button type="button" class="search-trigger-row" id="basefood-search">
          <span class="cat-badge green">${icon("search", { size: 14 })}</span>
          <span class="search-trigger-text">
            <strong>Aliments de base (Ciqual)</strong>
            <span id="basefood-source-note">Table Ciqual (Anses) — hors-ligne</span>
          </span>
          <span class="chevron">${icon("chevronRight", { size: 16 })}</span>
        </button>
        <button type="button" class="search-trigger-row" id="off-search">
          <span class="cat-badge orange">${icon("search", { size: 14 })}</span>
          <span class="search-trigger-text">
            <strong>Produits emballés (Open Food Facts)</strong>
            <span>Recherche par nom ou marque</span>
          </span>
          <span class="chevron">${icon("chevronRight", { size: 16 })}</span>
        </button>
      </div>
    `}

    <div class="card">
      <form id="meal-form">
        <label for="f-slot" style="margin-top:0;">Créneau</label>
        <select id="f-slot">
          ${DATA.settings.slots.map((s) => `<option value="${escapeHtml(s.id)}" ${s.id === selectedSlot ? "selected" : ""}>${escapeHtml(s.label)}</option>`).join("")}
        </select>
        <label for="f-name">Nom du repas / aliment</label>
        <input id="f-name" type="text" required placeholder="ex: Bowl saumon avocat" value="${editTarget ? escapeHtml(editTarget.name) : ""}">
        <div id="qty-wrap" style="display:none;">
          <label for="f-qty">Quantité consommée (g)</label>
          <input id="f-qty" type="number" min="1" step="1" value="100">
          <div class="qty-chips" id="qty-chips"></div>
          <div class="empty-note" id="per100-ref"></div>
          <div id="avis-produit-wrap" style="display:none; margin-top:0.65rem;">
            <button type="button" class="btn tint icon-btn" id="avis-produit-btn">${icon("sparkle", { size: 16 })}Avis IA sur ce produit</button>
            <div id="avis-produit-answer" style="margin-top:0.65rem;"></div>
          </div>
        </div>
        <div class="form-row">
          <div><label for="f-kcal">Calories (kcal)</label><input id="f-kcal" type="number" min="0" step="1" value="${editTarget ? editTarget.kcal : ""}"></div>
          <div><label for="f-fat">Lipides (g)</label><input id="f-fat" type="number" min="0" step="0.1" value="${editTarget ? editTarget.fatG : ""}"></div>
        </div>
        <div class="form-row">
          <div><label for="f-carb">Glucides (g)</label><input id="f-carb" type="number" min="0" step="0.1" value="${editTarget ? effectiveCarb(editTarget) : ""}"></div>
          <div><label for="f-sugar">dont Sucres (g)</label><input id="f-sugar" type="number" min="0" step="0.1" value="${editTarget ? editTarget.sugarG : ""}"></div>
        </div>
        <label for="f-salt">Sel (g)</label>
        <input id="f-salt" type="number" min="0" step="0.1" value="${editTarget ? editTarget.saltG : ""}">
        <div id="meal-live-preview"></div>
        <button class="btn" style="margin-top:1.1rem;" type="submit">${editTarget ? "Enregistrer les modifications" : "Enregistrer le repas"}</button>
      </form>
    </div>
  `;

  per100Ref = null;

  if (editTarget) {
    document.getElementById("cancel-edit-btn").addEventListener("click", () => {
      editingMeal = null;
      switchView("dashboard");
    });
  } else {
    loadBaseFoods().then(() => {
      const sourceNote = document.getElementById("basefood-source-note");
      if (sourceNote && BASE_FOODS.length > 0) {
        sourceNote.textContent = `Table Ciqual (Anses) 2025, ${fmt(BASE_FOODS.length)} aliments — Licence Ouverte / Etalab`;
      }
    });

    document.getElementById("basefood-search").addEventListener("click", () => openSearchOverlay("basefood"));
    document.getElementById("off-search").addEventListener("click", () => openSearchOverlay("off"));

    root.querySelectorAll("[data-quick-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = quickPicks[Number(btn.dataset.quickIdx)];
        if (!m) return;
        per100Ref = null;
        document.getElementById("qty-wrap").style.display = "none";
        document.getElementById("f-name").value = m.name;
        document.getElementById("f-kcal").value = m.kcal || 0;
        document.getElementById("f-fat").value = m.fatG || 0;
        document.getElementById("f-carb").value = effectiveCarb(m);
        document.getElementById("f-sugar").value = m.sugarG || 0;
        document.getElementById("f-salt").value = m.saltG || 0;
        updateMealLivePreview();
        toast("Classique prérempli — ajuste si besoin et valide.");
      });
    });

    document.getElementById("scan-toggle").addEventListener("click", () => {
      const wrap = document.getElementById("scanner-wrap");
      if (wrap.style.display === "none") {
        wrap.style.display = "block";
        startScanner();
      } else {
        stopScanner();
        wrap.style.display = "none";
      }
    });

    document.getElementById("photo-toggle").addEventListener("click", () => {
      document.getElementById("photo-input").click();
    });

    document.getElementById("photo-input").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      e.target.value = "";
      if (!file) return;
      const statusEl = document.getElementById("photo-status");
      const btn = document.getElementById("photo-toggle");
      statusEl.style.display = "block";
      statusEl.textContent = "Lecture de la photo...";
      btn.disabled = true;
      try {
        const imageBase64 = await compressImageToBase64(file);
        statusEl.textContent = "Analyse de l'étiquette en cours...";
        const res = await fetch("/api/vision", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64, mimeType: "image/jpeg" })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erreur");
        if (data.productName) document.getElementById("f-name").value = data.productName;
        setPer100({
          "energy-kcal_100g": data.kcal100g,
          fat_100g: data.fat100g,
          carbohydrates_100g: data.carbs100g,
          sugars_100g: data.sugars100g,
          salt_100g: data.salt100g
        }, null);
        statusEl.textContent = "Valeurs extraites — vérifie-les avant d'enregistrer.";
      } catch {
        statusEl.textContent = "Lecture de l'étiquette impossible (photo peu nette ou erreur serveur) — saisis les valeurs à la main.";
      } finally {
        btn.disabled = false;
      }
    });
  }

  document.getElementById("f-qty").addEventListener("input", (e) => {
    applyPer100(Number(e.target.value) || 0);
  });

  ["f-slot", "f-name", "f-fat", "f-sugar"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("input", updateMealLivePreview);
    if (el) el.addEventListener("change", updateMealLivePreview);
  });

  document.getElementById("avis-produit-btn").addEventListener("click", () => {
    if (!per100Ref) return;
    const btn = document.getElementById("avis-produit-btn");
    const answerEl = document.getElementById("avis-produit-answer");
    const name = document.getElementById("f-name").value.trim() || "ce produit";
    const qty = Number(document.getElementById("f-qty").value) || 100;
    const slotId = document.getElementById("f-slot").value;
    const slot = slotById(slotId);
    answerEl.innerHTML = `<div class="empty-note">Analyse en cours...</div>`;
    btn.disabled = true;

    const question = `Que penses-tu de "${name}" pour mon foie si j'en mange ${qty} g maintenant (${slot ? slot.label : "ce créneau"}) ? Pour 100 g : ${per100Ref.kcal.toFixed(0)} kcal, ${per100Ref.fat.toFixed(1)} g de lipides, ${per100Ref.carb.toFixed(1)} g de glucides dont ${per100Ref.sugar.toFixed(1)} g de sucres, ${per100Ref.salt.toFixed(1)} g de sel.`;

    fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, context: buildIAContext() })
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) throw new Error(data.error || "Erreur");
        answerEl.innerHTML = `<div class="card">${renderSafeMarkdown(data.answer)}</div>`;
      })
      .catch(() => {
        answerEl.innerHTML = `<div class="empty-note">Avis indisponible (hors-ligne ou erreur serveur).</div>`;
      })
      .finally(() => { btn.disabled = false; });
  });

  document.getElementById("meal-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const sugarG = Math.max(0, Number(document.getElementById("f-sugar").value) || 0);
    const carbG = Math.max(Math.max(0, Number(document.getElementById("f-carb").value) || 0), sugarG);
    const payload = {
      slotId: document.getElementById("f-slot").value,
      name: document.getElementById("f-name").value.trim() || "Repas",
      kcal: Math.max(0, Math.round(Number(document.getElementById("f-kcal").value) || 0)),
      fatG: Math.max(0, Number(document.getElementById("f-fat").value) || 0),
      carbG,
      sugarG,
      saltG: Math.max(0, Number(document.getElementById("f-salt").value) || 0)
    };

    if (editingMeal) {
      const targetDay = getDay(editingMeal.dayKey, false);
      const idx = targetDay ? targetDay.meals.findIndex((m) => m.id === editingMeal.mealId) : -1;
      if (idx !== -1) {
        targetDay.meals[idx] = { ...targetDay.meals[idx], ...payload };
        saveData();
        toast("Repas mis à jour.");
      }
      editingMeal = null;
      switchView("dashboard");
      return;
    }

    const key = todayKey();
    const day = getDay(key);
    day.meals.push({
      id: uid(),
      ...payload,
      time: new Date().toISOString()
    });
    saveData();
    stopScanner();
    toast("Repas noté. Ton foie prend acte.");
    switchView("dashboard");
  });

  updateMealLivePreview();
}

let qrScanner = null;
let per100Ref = null;

function compressImageToBase64(file, maxDim = 1280, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      let { width, height } = img;
      if (width > height && width > maxDim) { height = Math.round((height * maxDim) / width); width = maxDim; }
      else if (height > maxDim) { width = Math.round((width * maxDim) / height); height = maxDim; }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      canvas.getContext("2d").drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", quality).split(",")[1]);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Image illisible")); };
    img.src = url;
  });
}

const SINGLE_PORTION_MAX_G = 700; // au-delà, on suppose un format multi-portions (riz, pâtes, céréales...)

function parsePackGrams(quantityStr) {
  if (!quantityStr) return null;
  const m = String(quantityStr).trim().match(/^([\d.,]+)\s*(kg|g|l|cl|ml)$/i);
  if (!m) return null;
  const value = parseFloat(m[1].replace(",", "."));
  if (!Number.isFinite(value) || value <= 0) return null;
  const unit = m[2].toLowerCase();
  if (unit === "kg" || unit === "l") return Math.round(value * 1000);
  if (unit === "cl") return Math.round(value * 10);
  return Math.round(value); // g ou ml ~ 1:1
}

function renderQtyChips(activeQty, packGrams) {
  const wrap = document.getElementById("qty-chips");
  if (!wrap) return;
  const presets = [50, 100, 150, 200];
  if (packGrams && packGrams <= SINGLE_PORTION_MAX_G && !presets.includes(packGrams)) {
    presets.push(packGrams);
    presets.sort((a, b) => a - b);
  }
  wrap.innerHTML = presets.map((g) => {
    const label = g === packGrams ? `${g} g (paquet)` : `${g} g`;
    return `<button type="button" data-qty-preset="${g}" class="${Number(activeQty) === g ? "active" : ""}">${label}</button>`;
  }).join("");
  wrap.querySelectorAll("[data-qty-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const g = Number(btn.dataset.qtyPreset);
      document.getElementById("f-qty").value = g;
      applyPer100(g);
      wrap.querySelectorAll("[data-qty-preset]").forEach((b) => b.classList.toggle("active", b === btn));
    });
  });
}

function extractNutrimentKcal(n) {
  const direct = n["energy-kcal_100g"] ?? n["energy-kcal"];
  if (direct != null && Number.isFinite(Number(direct))) return Math.max(0, Number(direct));
  const kj = n["energy-kj_100g"] ?? n["energy-kj"] ?? n["energy_100g"];
  if (kj != null && Number.isFinite(Number(kj))) return Math.max(0, Number(kj) / 4.184);
  return 0;
}

function setPer100(n, quantityStr) {
  const sugar = Math.max(0, Number(n["sugars_100g"]) || 0);
  const carb = Math.max(Math.max(0, Number(n["carbohydrates_100g"]) || 0), sugar);
  const salt = Math.max(0, Number(n["salt_100g"]) || (Number(n["sodium_100g"]) || 0) * 2.5);
  per100Ref = {
    kcal: extractNutrimentKcal(n),
    fat: Math.max(0, Number(n["fat_100g"]) || 0),
    carb,
    sugar,
    salt
  };
  const packGrams = parsePackGrams(quantityStr);
  const isSinglePortion = packGrams && packGrams <= SINGLE_PORTION_MAX_G;
  const qty = isSinglePortion ? packGrams : 100;

  document.getElementById("qty-wrap").style.display = "block";
  document.getElementById("f-qty").value = qty;
  renderQtyChips(qty, packGrams);

  let note = `Pour 100 g : ${Math.round(per100Ref.kcal)} kcal · ${per100Ref.fat.toFixed(1)} g lipides · ${per100Ref.carb.toFixed(1)} g glucides (dont ${per100Ref.sugar.toFixed(1)} g sucres) · ${per100Ref.salt.toFixed(1)} g sel`;
  if (isSinglePortion) {
    note += ` — paquet entier (${quantityStr}) prérempli, réduis si tu n'as pas tout mangé`;
  } else if (packGrams) {
    note += ` — emballage de ${quantityStr} (format multi-portions), indique ta vraie quantité`;
  } else if (quantityStr) {
    note += ` — poids emballage : ${quantityStr}`;
  }
  document.getElementById("per100-ref").textContent = note;
  document.getElementById("avis-produit-wrap").style.display = "block";
  document.getElementById("avis-produit-answer").innerHTML = "";
  applyPer100(qty);
}

function applyPer100(qtyGrams) {
  if (!per100Ref) return;
  const ratio = Math.max(0, qtyGrams) / 100;
  document.getElementById("f-kcal").value = Math.round(per100Ref.kcal * ratio);
  document.getElementById("f-fat").value = (per100Ref.fat * ratio).toFixed(1);
  document.getElementById("f-carb").value = (per100Ref.carb * ratio).toFixed(1);
  document.getElementById("f-sugar").value = (per100Ref.sugar * ratio).toFixed(1);
  document.getElementById("f-salt").value = (per100Ref.salt * ratio).toFixed(1);
  updateMealLivePreview();
}

function startScanner() {
  if (typeof Html5Qrcode === "undefined") {
    document.getElementById("scan-status").textContent = "Scanner aux abonnés absents (hors-ligne ?)";
    return;
  }
  qrScanner = new Html5Qrcode("reader");
  const config = {
    fps: 10,
    qrbox: { width: 250, height: 120 },
    formatsToSupport: [
      Html5QrcodeSupportedFormats.EAN_13,
      Html5QrcodeSupportedFormats.EAN_8,
      Html5QrcodeSupportedFormats.UPC_A
    ]
  };
  qrScanner.start(
    { facingMode: "environment" },
    config,
    (decodedText) => {
      document.getElementById("scan-status").textContent = `Cible verrouillée : ${decodedText}`;
      stopScanner();
      document.getElementById("scanner-wrap").style.display = "none";
      fetchByBarcode(decodedText);
    },
    () => {}
  ).catch(() => {
    document.getElementById("scan-status").textContent = "La caméra fait la sourde oreille — autorise l'accès dans les réglages du navigateur.";
  });
}

function stopScanner() {
  if (qrScanner) {
    const s = qrScanner;
    qrScanner = null;
    s.stop().then(() => s.clear()).catch(() => {});
  }
}

async function fetchByBarcode(rawBarcode) {
  const barcode = String(rawBarcode || "").replace(/[^\d]/g, "");
  if (!barcode) {
    toast("Code-barre invalide.");
    return;
  }
  const known = DATA.scannedProducts.find((p) => p.code === barcode);
  if (known) {
    document.getElementById("f-name").value = known.name;
    setPer100({
      "energy-kcal_100g": known.kcal,
      fat_100g: known.fat,
      carbohydrates_100g: known.carb,
      sugars_100g: known.sugar,
      salt_100g: known.salt
    }, known.quantity);
    toast("On se connaît déjà, toi et moi. Renseigne juste la quantité.");
    return;
  }
  toast("Décryptage du code-barre en cours...");
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=product_name,brands,nutriments,quantity`);
    const data = await res.json();
    if (data.status !== 1 || !data.product) {
      toast("Introuvable — même la base de données t'abandonne.");
      return;
    }
    const name = data.product.product_name || "Produit scanné";
    const brand = (data.product.brands || "").split(",")[0].trim();
    document.getElementById("f-name").value = name;
    setPer100(data.product.nutriments || {}, data.product.quantity);
    saveScannedProduct({ code: barcode, name, brand, quantity: data.product.quantity });
    toast("Trouvé ! Reste plus qu'à avouer la quantité.");
  } catch {
    toast("Hors-ligne, comme ta motivation à 16h.");
  }
}

/* ---------- recherche Ciqual multi-mots avec pertinence ---------- */

function searchBaseFoods(query) {
  const normQ = normalizeText(query).trim();
  const tokens = normQ.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  const scored = [];
  for (let i = 0; i < BASE_FOODS.length; i++) {
    const f = BASE_FOODS[i];
    const norm = f._norm || normalizeText(f.name);
    let ok = true;
    for (let t = 0; t < tokens.length; t++) {
      if (!norm.includes(tokens[t])) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;

    let score = 0;
    if (norm === normQ) score += 1000;
    else if (norm.startsWith(normQ)) score += 500;
    else if (norm.startsWith(tokens[0])) score += 250;
    // Bonus si les mots apparaissent au début d'un mot (séparés par espace, virgule, parenthèse)
    for (let t = 0; t < tokens.length; t++) {
      const idx = norm.indexOf(tokens[t]);
      if (idx === 0 || /[\s,(-]/.test(norm[idx - 1])) score += 60;
    }
    // Privilégie les intitulés plus courts (aliments simples avant plats composés)
    score -= Math.min(120, norm.length);
    scored.push({ f, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((s) => s.f);
}

function renderBaseFoodResults({ cat, query }) {
  const container = document.getElementById("search-overlay-results");
  const matches = query
    ? searchBaseFoods(query)
    : BASE_FOODS.filter((f) => f.cat === cat);
  if (matches.length === 0) {
    container.innerHTML = `<div class="empty-note">Aucun aliment trouvé. Même Ciqual sèche sur ce coup-là.</div>`;
    return;
  }
  const CAP = 40;
  const items = matches.slice(0, CAP);
  const moreNote = matches.length > CAP ? `<div class="empty-note">${fmt(matches.length)} résultats — ${CAP} premiers affichés, précise ta recherche pour les autres</div>` : "";
  container.innerHTML = items.map((f, i) => `<button type="button" class="search-result" data-idx="${i}">
    <strong>${escapeHtml(f.name)}</strong>
    <span class="brand">${escapeHtml(f.cat)}</span>
    <span>${Math.round(f.kcal)} kcal · ${f.fat.toFixed(1)}g lipides · ${f.carb.toFixed(1)}g glucides (dont ${f.sugar.toFixed(1)}g sucres) · ${f.salt.toFixed(2)}g sel / 100g</span>
  </button>`).join("") + moreNote;
  container.querySelectorAll("[data-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const f = items[Number(btn.dataset.idx)];
      document.getElementById("f-name").value = f.name;
      setPer100({
        "energy-kcal_100g": f.kcal,
        fat_100g: f.fat,
        carbohydrates_100g: f.carb,
        sugars_100g: f.sugar,
        salt_100g: f.salt
      }, null);
      toast("Trouvé ! Reste plus qu'à avouer la quantité.");
      closeSearchOverlay();
    });
  });
}

function productResultButton(p, i) {
  const badge = p.scanned
    ? `<span class="brand" style="color:var(--gold);">✓ Déjà scanné${p.brand ? " · " + escapeHtml(p.brand) : ""}</span>`
    : `<span class="brand">${escapeHtml(p.brand || "Marque non précisée")}</span>`;
  const imgUrl = safeImageUrl(p.image);
  return `<button type="button" class="search-result with-thumb" data-idx="${i}">
      ${imgUrl ? `<img src="${imgUrl}" alt="" loading="lazy" onerror="this.remove()">` : `<span class="thumb-placeholder" aria-hidden="true"></span>`}
      <span class="search-result-text">
        <strong>${escapeHtml(p.name)}</strong>
        ${badge}
        <span>${Math.round(p.kcal)} kcal · ${Number(p.fat || 0).toFixed(1)}g lipides · ${Number(p.carb || 0).toFixed(1)}g glucides (dont ${Number(p.sugar || 0).toFixed(1)}g sucres) · ${Number(p.salt || 0).toFixed(1)}g sel / 100g</span>
      </span>
    </button>`;
}

function renderProductResults(items, container, header = "") {
  if (items.length === 0) {
    container.innerHTML = header || `<div class="empty-note">Aucun résultat. Le rayon est vide, ou le mot était bizarre.</div>`;
    return;
  }
  container.innerHTML = header + items.map((p, i) => productResultButton(p, i)).join("");
  container.querySelectorAll("[data-idx]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const p = items[Number(btn.dataset.idx)];
      document.getElementById("f-name").value = p.name;
      setPer100({
        "energy-kcal_100g": p.kcal,
        fat_100g: p.fat,
        carbohydrates_100g: p.carb,
        sugars_100g: p.sugar,
        salt_100g: p.salt
      }, p.quantity);
      toast("Trouvé ! Reste plus qu'à avouer la quantité.");
      closeSearchOverlay();
    });
  });
}

function renderRecentScanned(container) {
  if (DATA.scannedProducts.length === 0) {
    container.innerHTML = `<div class="empty-note">Tape le nom d'un produit (3 lettres minimum)...</div>`;
    return;
  }
  const items = DATA.scannedProducts.slice(0, 15).map((p) => ({ ...p, scanned: true }));
  renderProductResults(items, container, `<div class="empty-note" style="margin-bottom:0.4rem;">Récemment scannés</div>`);
}

let offAbortController = null;
let offRequestSeq = 0;

async function searchOFF(query, container) {
  if (offAbortController) offAbortController.abort();
  offAbortController = new AbortController();
  const reqId = ++offRequestSeq;

  const localMatches = searchScannedProducts(query).map((p) => ({ ...p, scanned: true }));
  if (localMatches.length > 0) {
    renderProductResults(localMatches, container);
  } else {
    container.innerHTML = `<div class="empty-note">Recherche...</div>`;
  }
  try {
    const res = await fetch(`/api/search-off?q=${encodeURIComponent(query)}`, {
      signal: offAbortController.signal
    });
    const data = await res.json();
    if (reqId !== offRequestSeq) return;
    if (!res.ok) throw new Error(data.error || "Erreur");
    const localCodes = new Set(localMatches.map((p) => p.code).filter(Boolean));
    const networkResults = (data.results || []).filter((p) => !p.code || !localCodes.has(p.code));
    renderProductResults([...localMatches, ...networkResults], container);
  } catch (err) {
    if (err && err.name === "AbortError") return;
    if (reqId !== offRequestSeq) return;
    if (localMatches.length === 0) {
      container.innerHTML = `<div class="empty-note">Recherche indisponible (hors-ligne ou erreur serveur).</div>`;
    }
  }
}

let searchOverlayMode = null;
let searchOverlayTimeout = null;

function openSearchOverlay(mode) {
  searchOverlayMode = mode;
  const overlay = document.getElementById("search-overlay");
  const input = document.getElementById("search-overlay-input");
  const chips = document.getElementById("search-overlay-chips");
  const resultsEl = document.getElementById("search-overlay-results");

  input.value = "";
  chips.innerHTML = "";
  resultsEl.innerHTML = "";

  if (mode === "basefood") {
    input.placeholder = "Rechercher un aliment (ex: poulet grillé, yaourt...)";
    chips.style.display = "flex";
    const showCiqual = () => {
      if (BASE_FOODS.length === 0) {
        resultsEl.innerHTML = `<div class="empty-note">Table Ciqual indisponible (hors-ligne ?)</div>`;
        return;
      }
      chips.innerHTML = BASE_FOOD_CATS.map((cat, i) => `<button type="button" data-cat="${escapeHtml(cat)}" class="${i === 0 ? "active" : ""}">${escapeHtml(cat)}</button>`).join("");
      renderBaseFoodResults({ cat: BASE_FOOD_CATS[0] });
      chips.querySelectorAll("[data-cat]").forEach((btn) => {
        btn.addEventListener("click", () => {
          chips.querySelectorAll("[data-cat]").forEach((b) => b.classList.toggle("active", b === btn));
          input.value = "";
          renderBaseFoodResults({ cat: btn.dataset.cat });
        });
      });
    };
    if (BASE_FOODS.length > 0) {
      showCiqual();
    } else {
      resultsEl.innerHTML = `<div class="empty-note">Chargement de la table Ciqual...</div>`;
      loadBaseFoods().then(() => {
        if (searchOverlayMode === "basefood") showCiqual();
      });
    }
  } else {
    input.placeholder = "ex: yaourt nature, saumon...";
    chips.style.display = "none";
    renderRecentScanned(resultsEl);
  }

  overlay.classList.add("open");
  overlay.setAttribute("aria-hidden", "false");
  setTimeout(() => input.focus(), 260);
}

function closeSearchOverlay() {
  const overlay = document.getElementById("search-overlay");
  overlay.classList.remove("open");
  overlay.setAttribute("aria-hidden", "true");
  if (offAbortController) {
    offAbortController.abort();
    offAbortController = null;
  }
  clearTimeout(searchOverlayTimeout);
  searchOverlayMode = null;
}

function initSearchOverlay() {
  document.getElementById("search-overlay-close").addEventListener("click", closeSearchOverlay);
  document.getElementById("search-overlay-input").addEventListener("input", (e) => {
    clearTimeout(searchOverlayTimeout);
    const q = e.target.value.trim();
    const resultsEl = document.getElementById("search-overlay-results");
    if (searchOverlayMode === "basefood") {
      searchOverlayTimeout = setTimeout(() => {
        if (BASE_FOODS.length === 0) return;
        if (q.length === 0) {
          const chips = document.getElementById("search-overlay-chips");
          const activeBtn = chips.querySelector("[data-cat].active") || chips.querySelector("[data-cat]");
          renderBaseFoodResults({ cat: activeBtn ? activeBtn.dataset.cat : BASE_FOOD_CATS[0] });
        } else {
          renderBaseFoodResults({ query: q });
        }
      }, 120);
    } else {
      if (q.length === 0) {
        if (offAbortController) offAbortController.abort();
        renderRecentScanned(resultsEl);
        return;
      }
      const localMatches = searchScannedProducts(q).map((p) => ({ ...p, scanned: true }));
      if (q.length < 3) {
        if (offAbortController) offAbortController.abort();
        renderProductResults(localMatches, resultsEl, localMatches.length === 0 ? `<div class="empty-note">Tape encore un peu pour chercher en ligne (3 lettres minimum)...</div>` : "");
        return;
      }
      if (localMatches.length > 0) {
        renderProductResults(localMatches, resultsEl);
      } else {
        resultsEl.innerHTML = `<div class="empty-note">Recherche...</div>`;
      }
      searchOverlayTimeout = setTimeout(() => searchOFF(q, resultsEl), 400);
    }
  });
}

/* ---------- historique & courbe de poids ---------- */

function buildWeightChartHTML(series) {
  if (series.length < 2) {
    return `<div class="empty-note">Ajoute un poids sur plusieurs jours pour voir la courbe.</div>`;
  }
  const w = 320, h = 140, padX = 14, padY = 18;
  const weights = series.map((s) => s.weightKg);
  const rawMin = Math.min(...weights);
  const rawMax = Math.max(...weights);
  const goal = Number(DATA.settings.weightGoalKg);
  const showGoal = Number.isFinite(goal) && goal > 0 && Math.abs(goal - rawMin) <= 6;

  const min = (showGoal ? Math.min(rawMin, goal) : rawMin) - 0.4;
  const max = (showGoal ? Math.max(rawMax, goal) : rawMax) + 0.4;
  const span = Math.max(0.5, max - min);

  const xOf = (i) => padX + (i * (w - padX * 2)) / (series.length - 1);
  const yOf = (val) => h - padY - ((val - min) / span) * (h - padY * 2);

  const coords = series.map((s, i) => ({ x: xOf(i), y: yOf(s.weightKg), ...s }));
  const points = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const areaPoints = `${padX},${h - padY} ${points} ${(w - padX).toFixed(1)},${h - padY}`;

  const goalY = showGoal ? yOf(goal) : null;
  const firstDate = parseLocalDate(series[0].date).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
  const lastDate = parseLocalDate(series[series.length - 1].date).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
  const diff = +(series[series.length - 1].weightKg - series[0].weightKg).toFixed(1);

  return `
    <svg class="history-chart" viewBox="0 0 ${w} ${h}" role="img" aria-label="Courbe d'évolution du poids">
      <defs>
        <linearGradient id="weightFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#007aff" stop-opacity="0.20"/>
          <stop offset="100%" stop-color="#007aff" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <line x1="${padX}" y1="${padY}" x2="${w - padX}" y2="${padY}" stroke="rgba(60,60,67,0.08)" stroke-width="1"/>
      <line x1="${padX}" y1="${(h / 2).toFixed(1)}" x2="${w - padX}" y2="${(h / 2).toFixed(1)}" stroke="rgba(60,60,67,0.08)" stroke-width="1"/>
      <line x1="${padX}" y1="${h - padY}" x2="${w - padX}" y2="${h - padY}" stroke="rgba(60,60,67,0.1)" stroke-width="1"/>
      ${showGoal ? `
        <line x1="${padX}" y1="${goalY.toFixed(1)}" x2="${w - padX}" y2="${goalY.toFixed(1)}" stroke="#34c759" stroke-width="1.3" stroke-dasharray="4 3"/>
        <text x="${w - padX}" y="${Math.max(12, goalY - 4).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#248a3d" font-weight="600">Objectif ${fmt(goal, 1)} kg</text>
      ` : ""}
      <polygon points="${areaPoints}" fill="url(#weightFill)"/>
      <polyline points="${points}" fill="none" stroke="#007aff" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
      ${coords.map((c) => `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.8" fill="#ffffff" stroke="#007aff" stroke-width="2.3"><title>${escapeHtml(c.date)} : ${fmt(c.weightKg, 1)} kg</title></circle>`).join("")}
    </svg>
    <div class="chart-meta">
      <span>${firstDate} (${fmt(series[0].weightKg, 1)} kg)</span>
      <span style="font-weight:700; color:${diff <= 0 ? "var(--green-deep)" : "var(--red)"};">${diff > 0 ? "+" : ""}${fmt(diff, 1)} kg</span>
      <span>${lastDate} (${fmt(series[series.length - 1].weightKg, 1)} kg)</span>
    </div>
  `;
}

function renderHistorique() {
  const root = document.getElementById("view-historique");
  const keys = Object.keys(DATA.days).sort().reverse().slice(0, historyRange);
  // IMPORTANT : weightSeries renvoie l'ordre chronologique (ancien → récent), ne PAS inverser !
  const series = weightSeries(historyRange);

  const activeDays = keys.map((k) => ({ key: k, day: DATA.days[k], totals: sumDay(DATA.days[k]) }));
  const mealDays = activeDays.filter((x) => x.day.meals && x.day.meals.length > 0);
  const avgKcal = mealDays.length ? mealDays.reduce((a, x) => a + x.totals.kcal, 0) / mealDays.length : 0;
  const avgFat = mealDays.length ? mealDays.reduce((a, x) => a + x.totals.fat, 0) / mealDays.length : 0;
  const walkDays = activeDays.filter((x) => x.day.walkMin != null);
  const avgWalk = walkDays.length ? walkDays.reduce((a, x) => a + x.day.walkMin, 0) / walkDays.length : 0;
  const sugarOkDays = mealDays.filter((x) => x.totals.sugar <= DATA.settings.sugarBudgetG).length;

  root.innerHTML = `
    <div class="view-header"><h2 class="view-title">Tendances</h2></div>
    <p class="empty-note" style="margin-bottom:0.85rem;">Les preuves, classées par ordre chronologique.</p>
    <div class="hist-toggle">
      <button type="button" data-range="7" class="${historyRange === 7 ? "active" : ""}">7 jours</button>
      <button type="button" data-range="30" class="${historyRange === 30 ? "active" : ""}">30 jours</button>
    </div>
    ${mealDays.length > 0 ? `
      <div class="stats-grid">
        <div class="detail-item"><span class="wlabel">Moy. kcal / jour</span><span class="wval">${fmt(avgKcal)} kcal</span></div>
        <div class="detail-item"><span class="wlabel">Moy. lipides / jour</span><span class="wval">${fmt(avgFat, 1)} g</span></div>
        <div class="detail-item"><span class="wlabel">Budget sucre tenu</span><span class="wval">${sugarOkDays} / ${mealDays.length} j</span></div>
        <div class="detail-item"><span class="wlabel">Moy. marche</span><span class="wval">${walkDays.length ? fmt(avgWalk) + " min" : "—"}</span></div>
      </div>
    ` : ""}
    <div class="card">
      <div class="card-title" style="margin-bottom:0.6rem;"><span class="cat-badge indigo">${icon("sparkle", { size: 13 })}</span>Résumé de la semaine</div>
      <button type="button" class="btn ai-btn icon-btn" id="resume-hebdo-btn">${icon("sparkle", { size: 16 })}Générer le bilan IA</button>
      <div id="resume-hebdo-answer" style="margin-top:0.65rem;"></div>
    </div>
    <div class="card">
      <div class="card-title" style="margin-bottom:0.55rem;"><span class="cat-badge blue">${icon("scale", { size: 13 })}</span>Évolution du poids</div>
      ${buildWeightChartHTML(series)}
    </div>
    <div class="section-kicker">Journal</div>
    ${keys.length === 0 ? `<div class="empty-slot-card">Aucune donnée pour l'instant.</div>` :
      `<div class="ios-group">${keys.map((k) => {
        const d = DATA.days[k];
        const t = sumDay(d);
        const dateTxt = parseLocalDate(k).toLocaleDateString("fr-FR", { weekday: "short", day: "2-digit", month: "2-digit" });
        return `<div class="hist-row" data-day-key="${escapeHtml(k)}">
          <span style="text-transform:capitalize; font-weight:600;">${escapeHtml(dateTxt)}</span>
          <span class="hist-row-val">${d.weightKg ? fmt(d.weightKg, 1) + " kg · " : ""}${fmt(t.kcal)} kcal · ${fmt(t.fat, 1)}g lip. ${icon("chevronRight", { size: 14 })}</span>
        </div>`;
      }).join("")}</div>`}
  `;

  root.querySelectorAll("[data-range]").forEach((btn) => {
    btn.addEventListener("click", () => {
      historyRange = Number(btn.dataset.range);
      renderHistorique();
    });
  });
  root.querySelectorAll("[data-day-key]").forEach((row) => {
    row.addEventListener("click", () => showDayDetailModal(row.dataset.dayKey));
  });

  document.getElementById("resume-hebdo-btn").addEventListener("click", () => {
    const btn = document.getElementById("resume-hebdo-btn");
    const answerEl = document.getElementById("resume-hebdo-answer");
    answerEl.innerHTML = `<div class="empty-note">Analyse de la semaine...</div>`;
    btn.disabled = true;

    const question = "Fais-moi un résumé de ma semaine : tendance du poids, respect des seuils de gras par créneau et du budget sucre, et un conseil concret pour la semaine prochaine.";

    fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question, context: buildWeekContext() })
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) throw new Error(data.error || "Erreur");
        answerEl.innerHTML = `<div class="card">${renderSafeMarkdown(data.answer)}</div>`;
      })
      .catch(() => {
        answerEl.innerHTML = `<div class="empty-note">Résumé indisponible (hors-ligne ou erreur serveur).</div>`;
      })
      .finally(() => { btn.disabled = false; });
  });
}

function buildWeekContext() {
  const keys = Object.keys(DATA.days).sort().reverse().slice(0, 7);
  const joursSemaine = keys.map((k) => {
    const d = DATA.days[k];
    const t = sumDay(d);
    const depassementsCreneaux = DATA.settings.slots
      .map((s) => {
        const fat = slotFatTotal(d, s.id);
        const seuil = slotThreshold(s.id);
        return fat > seuil ? { creneau: s.label, lipidesG: +fat.toFixed(1), seuilG: seuil } : null;
      })
      .filter(Boolean);
    return {
      date: k,
      poidsKg: d.weightKg,
      kcal: Math.round(t.kcal),
      lipides: +t.fat.toFixed(1),
      glucides: +t.carb.toFixed(1),
      sucre: +t.sugar.toFixed(1),
      sel: +t.salt.toFixed(1),
      marcheMin: d.walkMin,
      kcalBruleesMarcheEstimees: Math.round(estimateWalkKcal(d.walkMin, currentWeightRef(d))),
      nbRepas: (d.meals || []).length,
      depassementsCreneaux
    };
  });
  return {
    mode: DATA.settings.mode,
    objectifPoidsKg: DATA.settings.weightGoalKg,
    poidsDepartKg: DATA.settings.weightStartKg,
    deltaSemaineKg: weekWeightDelta(),
    seuilsGrasParCreneau: DATA.settings.fatThresholds,
    budgetSucreJournalierG: DATA.settings.sugarBudgetG,
    budgetLipidesJournalierG: DATA.settings.fatBudgetG,
    budgetSelJournalierG: DATA.settings.saltBudgetG,
    objectifMarcheMin: DATA.settings.walkGoalMin,
    plancherCaloriqueSecurite: DATA.settings.kcalFloor,
    enviesVaincues: DATA.cravingsResisted || 0,
    joursSemaine
  };
}

/* ---------- détail repas / récap du jour ---------- */

function showModal(html) {
  const overlay = document.getElementById("modal-overlay");
  document.getElementById("modal-body").innerHTML = html;
  overlay.classList.add("open");
  overlay.setAttribute("aria-hidden", "false");
}

function hideModal() {
  const overlay = document.getElementById("modal-overlay");
  overlay.classList.remove("open");
  overlay.setAttribute("aria-hidden", "true");
}

function showMealDetailModal(mealId, dayKey, onBack) {
  const day = getDay(dayKey, false);
  const meal = day && day.meals.find((m) => m.id === mealId);
  if (!meal) return;
  const slot = slotById(meal.slotId);
  const time = meal.time ? new Date(meal.time).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : "";
  showModal(`
    <h3 style="font-size:1.25rem; font-weight:700; margin-bottom:0.15rem; padding-right:2.4rem;">${escapeHtml(meal.name)}</h3>
    <div class="empty-note" style="margin-bottom:0.9rem;">${slot ? escapeHtml(slot.label) : ""}${time ? " · " + escapeHtml(time) : ""}</div>
    <div class="detail-grid">
      <div class="detail-item"><span class="wlabel">Calories</span><span class="wval">${fmt(meal.kcal)} kcal</span></div>
      <div class="detail-item"><span class="wlabel">Lipides</span><span class="wval">${fmt(meal.fatG, 1)} g</span></div>
      <div class="detail-item"><span class="wlabel">Glucides</span><span class="wval">${fmt(effectiveCarb(meal), 1)} g</span></div>
      <div class="detail-item"><span class="wlabel">dont Sucres</span><span class="wval">${fmt(meal.sugarG, 1)} g</span></div>
      <div class="detail-item" style="grid-column:span 2;"><span class="wlabel">Sel</span><span class="wval">${fmt(meal.saltG, 1)} g</span></div>
    </div>
    <div class="modal-actions">
      <button type="button" class="btn tint icon-btn" id="modal-edit-btn">${icon("edit", { size: 15 })}Modifier</button>
      <button type="button" class="btn tint icon-btn" id="modal-dup-btn">${icon("copy", { size: 15 })}Re-noter ajd</button>
    </div>
    <button type="button" class="btn danger-ghost" id="modal-del-btn" style="margin-top:0.55rem; padding:0.72rem; font-size:0.84rem;">Supprimer ce repas</button>
    ${onBack ? `<button type="button" class="btn ghost" id="modal-back-btn" style="margin-top:0.6rem;">← Retour au récap du jour</button>` : ""}
  `);

  document.getElementById("modal-edit-btn").addEventListener("click", () => {
    hideModal();
    editingMeal = { dayKey, mealId };
    switchView("ajouter");
  });
  document.getElementById("modal-dup-btn").addEventListener("click", () => {
    const today = getDay(todayKey(), true);
    today.meals.push({
      id: uid(),
      slotId: dayKey === todayKey() ? meal.slotId : defaultSlotForNow(),
      name: meal.name,
      kcal: meal.kcal,
      fatG: meal.fatG,
      carbG: effectiveCarb(meal),
      sugarG: meal.sugarG,
      saltG: meal.saltG,
      time: new Date().toISOString()
    });
    saveData();
    hideModal();
    toast("Repas dupliqué pour aujourd'hui.");
    if (currentView === "dashboard") renderDashboard();
    if (currentView === "historique") renderHistorique();
  });
  document.getElementById("modal-del-btn").addEventListener("click", () => {
    day.meals = day.meals.filter((m) => m.id !== mealId);
    saveData();
    toast("Repas supprimé.");
    if (onBack) {
      onBack();
    } else {
      hideModal();
    }
    if (currentView === "dashboard") renderDashboard();
    if (currentView === "historique") renderHistorique();
  });
  if (onBack) {
    document.getElementById("modal-back-btn").addEventListener("click", onBack);
  }
}

function buildDayDetailHTML(key) {
  const day = getDay(key, false) || { weightKg: null, walkMin: null, meals: [] };
  const totals = sumDay(day);
  const mode = DATA.settings.mode;
  const dateLabel = parseLocalDate(key).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });

  let slotsHTML = "";
  DATA.settings.slots.forEach((slot) => {
    const meals = mealsBySlot(day, slot.id);
    const totalFat = meals.reduce((acc, m) => acc + (Number(m.fatG) || 0), 0);
    const threshold = slotThreshold(slot.id);
    const slotOver = mode === "foie" && totalFat > threshold;
    slotsHTML += `<div class="meal-slot">
      <div class="meal-slot-head">
        <span>${escapeHtml(slot.label)}</span>
        ${mode === "foie" && meals.length > 0 ? `<span class="slot-total-badge ${slotOver ? "warn" : "ok"}">${fmt(totalFat, 1)} / ${fmt(threshold, 1)} g</span>` : ""}
      </div>
      ${meals.length === 0 ? `<div class="empty-slot-card">${escapeHtml(emptySlotNote(slot.id, key))}</div>` : `<div class="ios-group">${meals.map((m) => `
        <div class="meal-row" data-view-meal="${escapeHtml(m.id)}">
          <div>
            <div class="meal-name">${escapeHtml(m.name)}</div>
            <div class="meal-meta">${escapeHtml(mealMetaLine(m))}</div>
          </div>
          <span class="chevron">${icon("chevronRight", { size: 15 })}</span>
        </div>`).join("")}</div>`}
    </div>`;
  });

  const walkKcal = estimateWalkKcal(day.walkMin, currentWeightRef(day));
  return `
    <h2 style="font-size:1.2rem; margin-bottom:0.2rem; text-transform:capitalize; padding-right:2.2rem;">${escapeHtml(dateLabel)}</h2>
    <div class="empty-note" style="margin-bottom:0.8rem;">${day.weightKg ? `Poids : ${fmt(day.weightKg, 1)} kg — ` : ""}Marche : ${day.walkMin ? `${fmt(day.walkMin)} min (≈ ${fmt(walkKcal)} kcal brûlées)` : "non notée"}</div>
    <div class="card">
      <div class="card-title" style="margin-bottom:0.4rem;">Total du jour</div>
      <div class="kcal-val">${fmt(totals.kcal)} kcal</div>
      <div class="meal-meta" style="margin-top:0.3rem;">${fmt(totals.fat, 1)}g lipides · ${fmt(totals.carb, 1)}g glucides (dont ${fmt(totals.sugar, 1)}g sucres) · ${fmt(totals.salt, 1)}g sel</div>
      <div class="detail-grid" style="grid-template-columns:repeat(3, 1fr); margin-top:0.7rem;">
        ${budgetItemHTML("Lipides", totals.fat, DATA.settings.fatBudgetG)}
        ${budgetItemHTML("Sucres", totals.sugar, DATA.settings.sugarBudgetG)}
        ${budgetItemHTML("Sel", totals.salt, DATA.settings.saltBudgetG)}
      </div>
    </div>
    ${slotsHTML}
  `;
}

function showDayDetailModal(key) {
  showModal(buildDayDetailHTML(key));
  document.querySelectorAll("#modal-body [data-view-meal]").forEach((row) => {
    row.addEventListener("click", () => {
      showMealDetailModal(row.dataset.viewMeal, key, () => showDayDetailModal(key));
    });
  });
}

/* ---------- vue Panique ---------- */

function formatClock(totalSec) {
  const sec = Math.max(0, Math.ceil(totalSec));
  const m = String(Math.floor(sec / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function stopPanicTick() {
  if (panicInterval) {
    clearInterval(panicInterval);
    panicInterval = null;
  }
}

function updatePanicDOM() {
  const clock = document.getElementById("panic-clock");
  const breath = document.getElementById("panic-breath");
  const flower = document.getElementById("mindful-flower");
  const startBtn = document.getElementById("panic-start");
  if (!clock || !breath || !startBtn) return;

  if (panicRunning && panicEndAt) {
    panicRemainingSec = Math.max(0, Math.ceil((panicEndAt - Date.now()) / 1000));
  }

  if (panicRemainingSec <= 0) {
    panicRunning = false;
    panicEndAt = null;
    stopPanicTick();
    clock.innerHTML = `${icon("sparkle", { size: 28, color: "var(--green)" })} Bravo`;
    breath.textContent = "gagné";
    if (flower) flower.classList.add("paused");
    startBtn.textContent = "Relancer 10 minutes";
    DATA.cravingsResisted = (DATA.cravingsResisted || 0) + 1;
    saveData();
    const badge = document.getElementById("panic-badge");
    if (badge) badge.innerHTML = `${icon("sparkle", { size: 13, color: "var(--teal)" })} Envies vaincues : ${DATA.cravingsResisted}`;
    toast("10 minutes tenues ! Ton foie t'applaudit debout.");
    return;
  }

  clock.textContent = formatClock(panicRemainingSec);
  if (panicRunning) {
    const elapsed = PANIC_DURATION_SEC - panicRemainingSec;
    breath.textContent = Math.floor(elapsed / 4) % 2 === 0 ? "Inspire…" : "Expire…";
    if (flower) flower.classList.remove("paused");
    startBtn.textContent = "Pause";
  } else {
    breath.textContent = "Respire";
    if (flower) flower.classList.add("paused");
    startBtn.textContent = panicRemainingSec < PANIC_DURATION_SEC ? "Reprendre" : "Démarrer les 10 minutes";
  }
}

function startPanicTick() {
  stopPanicTick();
  panicInterval = setInterval(updatePanicDOM, 500);
}

function renderPanique() {
  const root = document.getElementById("view-panique");
  const resisted = DATA.cravingsResisted || 0;
  root.innerHTML = `
    <div class="panic-hero">
      <div class="panic-badge" id="panic-badge">${icon("sparkle", { size: 13, color: "var(--teal)" })} Envies vaincues : ${resisted}</div>
      <div class="mindful-stage">
        <div class="mindful-flower ${panicRunning ? "" : "paused"}" id="mindful-flower" aria-hidden="true">
          <span class="petal"></span><span class="petal"></span><span class="petal"></span>
          <span class="petal"></span><span class="petal"></span><span class="petal"></span>
        </div>
        <div class="breath-label" id="panic-breath">Respire</div>
      </div>
      <div class="panic-timer" id="panic-clock">${formatClock(panicRemainingSec)}</div>
      <div class="panic-msg" id="panic-msg">${escapeHtml(PANIC_MESSAGES[panicMsgIdx])}</div>
      <button type="button" class="btn" id="panic-start">Démarrer les 10 minutes</button>
      <div class="panic-controls">
        <button type="button" class="btn tint" id="panic-reset">Réinitialiser</button>
        <button type="button" class="btn tint" id="panic-next">Autre message</button>
      </div>
      <button type="button" class="btn ai-btn icon-btn" id="panic-ia" style="margin-top:0.6rem;">${icon("sparkle", { size: 16 })}Message perso (IA)</button>
    </div>
  `;

  updatePanicDOM();
  if (panicRunning) startPanicTick();

  document.getElementById("panic-start").addEventListener("click", () => {
    if (panicRemainingSec <= 0) {
      panicRemainingSec = PANIC_DURATION_SEC;
    }
    if (panicRunning) {
      panicRemainingSec = Math.max(0, Math.ceil((panicEndAt - Date.now()) / 1000));
      panicRunning = false;
      panicEndAt = null;
      stopPanicTick();
    } else {
      panicRunning = true;
      panicEndAt = Date.now() + panicRemainingSec * 1000;
      startPanicTick();
    }
    updatePanicDOM();
  });

  document.getElementById("panic-reset").addEventListener("click", () => {
    panicRunning = false;
    panicEndAt = null;
    panicRemainingSec = PANIC_DURATION_SEC;
    stopPanicTick();
    updatePanicDOM();
  });

  document.getElementById("panic-next").addEventListener("click", () => {
    panicMsgIdx = (panicMsgIdx + 1) % PANIC_MESSAGES.length;
    document.getElementById("panic-msg").textContent = PANIC_MESSAGES[panicMsgIdx];
  });

  document.getElementById("panic-ia").addEventListener("click", (e) => {
    const btn = e.currentTarget;
    const msgEl = document.getElementById("panic-msg");
    const prevText = msgEl.textContent;
    msgEl.textContent = "...";
    btn.disabled = true;

    fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: "Je suis en pleine envie de craquer là, maintenant. Donne-moi une seule phrase courte, directe et motivante pour tenir 10 minutes sans manger, en tenant compte de ma journée. Pas de liste, pas d'intro, juste la phrase.",
        context: buildIAContext()
      })
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) throw new Error(data.error || "Erreur");
        msgEl.textContent = data.answer.trim();
      })
      .catch(() => {
        msgEl.textContent = prevText;
        toast("Le coach a la flemme (hors-ligne ou erreur serveur).");
      })
      .finally(() => { btn.disabled = false; });
  });
}

/* ---------- vue Coach IA ---------- */

function buildIAContext() {
  const key = todayKey();
  const day = getDay(key, false) || { weightKg: null, walkMin: null, meals: [] };
  const totals = sumDay(day);
  const now = new Date();
  const lipidesParCreneau = DATA.settings.slots.map((s) => ({
    creneau: s.label,
    lipidesG: +slotFatTotal(day, s.id).toFixed(1),
    seuilG: slotThreshold(s.id)
  }));
  return {
    heureActuelle: now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
    apresCoupureSucre: isAfterCutoff(now),
    mode: DATA.settings.mode,
    objectifPoidsKg: DATA.settings.weightGoalKg,
    poidsDepartKg: DATA.settings.weightStartKg,
    poidsAujourdhuiKg: day.weightKg,
    marcheAujourdhuiMin: day.walkMin,
    kcalBruleesMarcheEstimees: Math.round(estimateWalkKcal(day.walkMin, currentWeightRef(day))),
    objectifMarcheMin: DATA.settings.walkGoalMin,
    deltaSemaineKg: weekWeightDelta(),
    seuilsGrasParCreneau: DATA.settings.fatThresholds,
    lipidesParCreneau,
    budgetSucreJournalierG: DATA.settings.sugarBudgetG,
    budgetLipidesJournalierG: DATA.settings.fatBudgetG,
    budgetSelJournalierG: DATA.settings.saltBudgetG,
    plancherCaloriqueSecurite: DATA.settings.kcalFloor,
    heureCoupureSucre: DATA.settings.sugarCutoffHour,
    totalAujourdhui: {
      kcal: Math.round(totals.kcal),
      fat: +totals.fat.toFixed(1),
      carb: +totals.carb.toFixed(1),
      sugar: +totals.sugar.toFixed(1),
      salt: +totals.salt.toFixed(1)
    },
    repasAujourdhui: day.meals.map((m) => ({
      creneau: m.slotId,
      nom: m.name,
      kcal: m.kcal,
      lipides: m.fatG,
      glucides: effectiveCarb(m),
      sucre: m.sugarG,
      sel: m.saltG
    }))
  };
}

const IA_QUICK_PROMPTS = [
  "Fais-moi un bilan rapide de ma journée.",
  "Que puis-je manger au prochain repas vu mes budgets restants ?",
  "Une idée de collation légère qui respecte mon seuil ?",
  "Je vais au restaurant ce soir, quels choix privilégier ?"
];

function renderIAChatMessages() {
  const chatEl = document.getElementById("ia-chat");
  if (!chatEl) return;
  if (iaConversation.length === 0) {
    chatEl.innerHTML = "";
    return;
  }
  chatEl.innerHTML = iaConversation.map((turn) => {
    if (turn.role === "user") {
      return `<div class="ia-bubble user">${escapeHtml(turn.text)}</div>`;
    }
    return `<div class="ia-bubble model">${renderSafeMarkdown(turn.text)}</div>`;
  }).join("");
}

function renderIA() {
  const root = document.getElementById("view-ia");
  root.innerHTML = `
    <div class="view-header">
      <h2 class="view-title">Coach IA</h2>
      ${iaConversation.length > 0 ? `<button type="button" class="btn tint small" id="ia-clear-btn">Nouvelle</button>` : ""}
    </div>
    <p class="empty-note" style="margin-bottom:0.15rem;">Le coach ne dort jamais et ne juge (presque) jamais.</p>
    <p class="empty-note" style="margin-bottom:0.75rem;">Réponses adaptées à ton suivi du jour — ne remplace pas un avis médical.</p>
    <div class="chip-row" id="ia-quick-chips">
      ${IA_QUICK_PROMPTS.map((q, i) => `<button type="button" data-quick-q="${i}">${escapeHtml(q.replace(/\.$/, ""))}</button>`).join("")}
    </div>
    <div class="ia-chat" id="ia-chat"></div>
    <div id="ia-status"></div>
    <div class="card" style="padding:0.85rem;">
      <textarea id="ia-question" rows="3" placeholder="ex: je pars en Sicile, qu'est-ce que je peux manger sans risque ?" style="resize:vertical;"></textarea>
      <button type="button" class="btn ai-btn icon-btn" id="ia-ask-btn" style="margin-top:0.7rem;">${icon("sparkle", { size: 17 })}Demander au coach</button>
    </div>
  `;

  renderIAChatMessages();

  const clearBtn = document.getElementById("ia-clear-btn");
  if (clearBtn) {
    clearBtn.addEventListener("click", () => {
      iaConversation = [];
      renderIA();
    });
  }

  const sendQuestion = (questionText) => {
    const q = questionText.trim();
    if (!q) return;
    const btn = document.getElementById("ia-ask-btn");
    const statusEl = document.getElementById("ia-status");
    const questionEl = document.getElementById("ia-question");

    const historySnapshot = iaConversation.slice(-6);
    iaConversation.push({ role: "user", text: q });
    questionEl.value = "";
    renderIAChatMessages();
    statusEl.innerHTML = `<div class="empty-note" style="margin-bottom:0.6rem;">Réflexion en cours...</div>`;
    btn.disabled = true;

    fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: q, context: buildIAContext(), history: historySnapshot })
    })
      .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
      .then(({ ok, data }) => {
        if (!ok) throw new Error(data.error || "Erreur");
        iaConversation.push({ role: "model", text: data.answer });
        if (iaConversation.length > 12) iaConversation = iaConversation.slice(-12);
        renderIA();
      })
      .catch(() => {
        iaConversation.pop();
        renderIAChatMessages();
        statusEl.innerHTML = `<div class="empty-note" style="margin-bottom:0.6rem;">Question indisponible (hors-ligne ou erreur serveur).</div>`;
      })
      .finally(() => {
        const b = document.getElementById("ia-ask-btn");
        if (b) b.disabled = false;
      });
  };

  document.getElementById("ia-ask-btn").addEventListener("click", () => {
    sendQuestion(document.getElementById("ia-question").value);
  });

  root.querySelectorAll("[data-quick-q]").forEach((chip) => {
    chip.addEventListener("click", () => {
      sendQuestion(IA_QUICK_PROMPTS[Number(chip.dataset.quickQ)]);
    });
  });
}

/* ---------- vue Réglages ---------- */

function clampSetting(val, min, max, fallback) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function renderReglages() {
  const root = document.getElementById("view-reglages");
  const s = DATA.settings;
  const daysCount = Object.keys(DATA.days).length;
  const scannedCount = DATA.scannedProducts.length;

  root.innerHTML = `
    <div class="view-header"><h2 class="view-title">Réglages</h2></div>
    <p class="empty-note" style="margin-bottom:0.65rem;">Les règles du jeu. Modifiables, mais pas trop souvent.</p>
    <form id="settings-form">
      <div class="section-kicker">Objectifs de poids & activité</div>
      <div class="card">
        <div class="form-row">
          <div><label for="s-start" style="margin-top:0;">Poids de départ (kg)</label><input type="number" step="0.1" min="20" max="300" id="s-start" value="${s.weightStartKg}"></div>
          <div><label for="s-goal" style="margin-top:0;">Objectif (kg)</label><input type="number" step="0.1" min="20" max="300" id="s-goal" value="${s.weightGoalKg}"></div>
        </div>
        <div class="form-row">
          <div><label for="s-walk">Objectif marche (min)</label><input type="number" step="5" min="5" max="300" id="s-walk" value="${s.walkGoalMin}"></div>
          <div><label for="s-floor">Plancher sécurité (kcal)</label><input type="number" step="10" min="800" max="4000" id="s-floor" value="${s.kcalFloor}"></div>
        </div>
      </div>

      <div class="section-kicker">Budgets & seuils Foie / MASB</div>
      <div class="card">
        <div class="form-row">
          <div><label for="s-cutoff" style="margin-top:0;">Coupure sucre (heure)</label><input type="number" min="0" max="23" id="s-cutoff" value="${s.sugarCutoffHour}"></div>
          <div><label for="s-sugar" style="margin-top:0;">Budget sucre/j (g)</label><input type="number" step="1" min="1" max="200" id="s-sugar" value="${s.sugarBudgetG}"></div>
        </div>
        <div class="form-row">
          <div><label for="s-fat-budget">Budget lipides/j (g)</label><input type="number" step="1" min="1" max="300" id="s-fat-budget" value="${s.fatBudgetG}"></div>
          <div><label for="s-salt">Budget sel/j (g)</label><input type="number" step="0.5" min="1" max="30" id="s-salt" value="${s.saltBudgetG}"></div>
        </div>
        <div class="form-row">
          <div><label for="s-fat-collation">Seuil collation (g)</label><input type="number" step="0.5" min="1" max="100" id="s-fat-collation" value="${s.fatThresholds.collation}"></div>
          <div><label for="s-fat-repas">Seuil repas (g)</label><input type="number" step="0.5" min="1" max="100" id="s-fat-repas" value="${s.fatThresholds.repas}"></div>
        </div>
      </div>

      <button class="btn" type="submit">Enregistrer les réglages</button>
    </form>

    <div class="section-kicker">Données locales</div>
    <div class="card">
      <div class="empty-note" style="margin-bottom:0.65rem; padding-top:0;">${fmt(daysCount)} jour${daysCount > 1 ? "s" : ""} suivi${daysCount > 1 ? "s" : ""} · ${fmt(scannedCount)} produit${scannedCount > 1 ? "s" : ""} mémorisé${scannedCount > 1 ? "s" : ""} · ${fmt(DATA.cravingsResisted || 0)} envie${(DATA.cravingsResisted || 0) > 1 ? "s" : ""} vaincue${(DATA.cravingsResisted || 0) > 1 ? "s" : ""}</div>
      <div class="settings-actions" style="margin-top:0;">
        <button type="button" class="btn tint" id="export-btn">Exporter</button>
        <button type="button" class="btn tint" id="import-btn">Importer</button>
      </div>
      ${scannedCount > 0 ? `<button type="button" class="btn danger-ghost" id="clear-scanned-btn" style="margin-top:0.6rem; padding:0.65rem; font-size:0.8rem;">Vider les produits scannés mémorisés</button>` : ""}
    </div>
    <input type="file" id="import-file" accept="application/json" style="display:none;">
  `;

  document.getElementById("settings-form").addEventListener("submit", (e) => {
    e.preventDefault();
    s.weightStartKg = clampSetting(document.getElementById("s-start").value, 20, 300, DEFAULT_SETTINGS.weightStartKg);
    s.weightGoalKg = clampSetting(document.getElementById("s-goal").value, 20, 300, DEFAULT_SETTINGS.weightGoalKg);
    s.sugarCutoffHour = Math.round(clampSetting(document.getElementById("s-cutoff").value, 0, 23, DEFAULT_SETTINGS.sugarCutoffHour));
    s.kcalFloor = Math.round(clampSetting(document.getElementById("s-floor").value, 800, 4000, DEFAULT_SETTINGS.kcalFloor));
    s.sugarBudgetG = clampSetting(document.getElementById("s-sugar").value, 1, 200, DEFAULT_SETTINGS.sugarBudgetG);
    s.fatBudgetG = clampSetting(document.getElementById("s-fat-budget").value, 1, 300, DEFAULT_SETTINGS.fatBudgetG);
    s.saltBudgetG = clampSetting(document.getElementById("s-salt").value, 1, 30, DEFAULT_SETTINGS.saltBudgetG);
    s.walkGoalMin = Math.round(clampSetting(document.getElementById("s-walk").value, 5, 300, DEFAULT_SETTINGS.walkGoalMin));
    s.fatThresholds.collation = clampSetting(document.getElementById("s-fat-collation").value, 1, 100, DEFAULT_SETTINGS.fatThresholds.collation);
    s.fatThresholds.repas = clampSetting(document.getElementById("s-fat-repas").value, 1, 100, DEFAULT_SETTINGS.fatThresholds.repas);
    saveData();
    toast("Réglages enregistrés. Les règles du jeu viennent de changer.");
  });

  document.getElementById("export-btn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(DATA, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sabstenir-backup-${todayKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  document.getElementById("import-btn").addEventListener("click", () => {
    document.getElementById("import-file").click();
  });

  document.getElementById("import-file").addEventListener("change", (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!parsed || typeof parsed !== "object" || (!parsed.days && !parsed.settings)) {
          throw new Error("Format de sauvegarde non reconnu");
        }
        DATA = normalizeLoadedData(parsed);
        saveData();
        toast("Import réussi. Bienvenue de retour, passé.");
        renderAll();
      } catch {
        toast("Fichier invalide. Même lui refuse de coopérer.");
      }
    };
    reader.readAsText(file);
  });

  const clearScannedBtn = document.getElementById("clear-scanned-btn");
  if (clearScannedBtn) {
    clearScannedBtn.addEventListener("click", () => {
      DATA.scannedProducts = [];
      saveData();
      toast("Cache des produits scannés vidé.");
      renderReglages();
    });
  }
}

/* ---------- navigation ---------- */

function switchView(view) {
  if (currentView === "ajouter" && view !== "ajouter") {
    stopScanner();
    editingMeal = null;
  }
  if (currentView === "panique" && view !== "panique") {
    stopPanicTick();
  }
  currentView = view;
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${view}`));
  document.querySelectorAll(".bottom-nav button").forEach((b) => {
    const isActive = b.dataset.view === view;
    b.classList.toggle("active", isActive);
    if (isActive) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  if (view === "dashboard") renderDashboard();
  if (view === "ajouter") renderAjouter();
  if (view === "historique") renderHistorique();
  if (view === "panique") renderPanique();
  if (view === "ia") renderIA();
  if (view === "reglages") renderReglages();
  window.scrollTo(0, 0);
}

function renderAll() {
  renderTopbar();
  switchView(currentView);
}

document.addEventListener("DOMContentLoaded", () => {
  renderAll();
  document.querySelectorAll(".bottom-nav button").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.view === "ajouter") {
        editingMeal = null;
        prefillSlotId = null;
      }
      switchView(btn.dataset.view);
    });
  });
  document.getElementById("modal-close").addEventListener("click", hideModal);
  document.getElementById("modal-overlay").addEventListener("click", (e) => {
    if (e.target.id === "modal-overlay") hideModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (document.getElementById("search-overlay").classList.contains("open")) {
        closeSearchOverlay();
      } else if (document.getElementById("modal-overlay").classList.contains("open")) {
        hideModal();
      }
    }
  });
  initSearchOverlay();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
});
