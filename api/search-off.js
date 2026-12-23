const OFF_CONTACT = process.env.OFF_CONTACT || "https://github.com/studioLM1977/optimiam-suivi";
const OFF_USER_AGENT = `SAB-STENIR/1.1 (app perso de suivi MASLD; ${OFF_CONTACT})`;
const SEARCH_TIMEOUT_MS = 8000;
const THUMB_TIMEOUT_MS = 3000;

function safeNum(v) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function extractKcal(n) {
  const direct = n["energy-kcal_100g"] ?? n["energy-kcal"];
  if (direct != null && Number.isFinite(Number(direct))) {
    return Math.max(0, Number(direct));
  }
  const kj = n["energy-kj_100g"] ?? n["energy-kj"] ?? n["energy_100g"];
  if (kj != null && Number.isFinite(Number(kj))) {
    return Math.max(0, Math.round((Number(kj) / 4.184) * 10) / 10);
  }
  return null;
}

module.exports = async (req, res) => {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Méthode non autorisée" });
    return;
  }

  const q = (req.query.q || "").toString().trim().slice(0, 120);
  const sanitized = q.replace(/["():]/g, " ").replace(/\s+/g, " ").trim();
  if (!sanitized) {
    res.status(400).json({ error: "Requête manquante" });
    return;
  }

  const url = new URL("https://search.openfoodfacts.org/search");
  url.searchParams.set("q", `countries_tags:"en:france" -obsolete:true ${sanitized}`);
  url.searchParams.set("fields", "code,product_name,brands,quantity,nutriments");
  url.searchParams.set("langs", "fr");
  url.searchParams.set("page_size", "20");

  const searchController = new AbortController();
  const searchTimeout = setTimeout(() => searchController.abort(), SEARCH_TIMEOUT_MS);

  try {
    const r = await fetch(url.toString(), {
      headers: { "User-Agent": OFF_USER_AGENT },
      signal: searchController.signal
    });
    clearTimeout(searchTimeout);

    if (!r.ok) {
      res.status(502).json({ error: "Recherche Open Food Facts indisponible" });
      return;
    }
    const data = await r.json();
    const results = (data.hits || [])
      .filter((p) => p.product_name)
      .map((p) => {
        const n = p.nutriments || {};
        const kcal = extractKcal(n);
        const sugar = safeNum(n["sugars_100g"]);
        const carb = Math.max(safeNum(n["carbohydrates_100g"]), sugar);
        const salt = safeNum(n["salt_100g"]) || safeNum(n["sodium_100g"]) * 2.5;
        return {
          code: p.code ? String(p.code) : null,
          name: String(p.product_name).trim(),
          brand: (Array.isArray(p.brands) ? p.brands[0] : String(p.brands || "").split(",")[0] || "").trim(),
          quantity: p.quantity ? String(p.quantity).trim() : null,
          kcal,
          fat: safeNum(n["fat_100g"]),
          carb,
          sugar,
          salt,
          image: null
        };
      })
      .filter((p) => p.kcal != null)
      .slice(0, 15);

    // Miniatures en best-effort : OFF rate-limite parfois les appels anonymes
    // (503 intermittent) — un échec ici ne doit jamais casser la recherche.
    const codes = results.map((p) => p.code).filter(Boolean);
    if (codes.length > 0) {
      const thumbController = new AbortController();
      const thumbTimeout = setTimeout(() => thumbController.abort(), THUMB_TIMEOUT_MS);
      try {
        const imgRes = await fetch(
          `https://world.openfoodfacts.org/api/v2/search?code=${encodeURIComponent(codes.join(","))}&fields=code,image_small_url&page_size=${codes.length}`,
          { headers: { "User-Agent": OFF_USER_AGENT }, signal: thumbController.signal }
        );
        if (imgRes.ok) {
          const imgData = await imgRes.json();
          const imageByCode = {};
          (imgData.products || []).forEach((p) => {
            if (p.image_small_url && /^https?:\/\//i.test(p.image_small_url)) {
              imageByCode[p.code] = p.image_small_url;
            }
          });
          results.forEach((p) => { if (p.code) p.image = imageByCode[p.code] || null; });
        }
      } catch {
        // pas grave, on garde les résultats sans image
      } finally {
        clearTimeout(thumbTimeout);
      }
    }

    res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
    res.status(200).json({ results });
  } catch (err) {
    clearTimeout(searchTimeout);
    if (err && err.name === "AbortError") {
      res.status(504).json({ error: "Open Food Facts met trop de temps à répondre" });
      return;
    }
    res.status(500).json({ error: "Erreur serveur" });
  }
};
