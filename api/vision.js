const FETCH_TIMEOUT_MS = 25000;
const MAX_BASE64_LEN = 6 * 1024 * 1024; // ~4.5 Mo binaire max
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

function clampNonNegative(val) {
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Méthode non autorisée" });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    res.status(500).json({ error: "Clé API manquante côté serveur" });
    return;
  }

  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  const { imageBase64, mimeType } = body || {};

  if (!imageBase64 || typeof imageBase64 !== "string") {
    res.status(400).json({ error: "Image manquante" });
    return;
  }
  if (imageBase64.length > MAX_BASE64_LEN) {
    res.status(413).json({ error: "Image trop lourde" });
    return;
  }

  const safeMime = ALLOWED_MIME_TYPES.has(mimeType) ? mimeType : "image/jpeg";

  const systemPrompt = `Tu lis une photo d'étiquette de valeurs nutritionnelles (emballage alimentaire français ou européen). Extrais les valeurs et réponds UNIQUEMENT avec un objet JSON strict au format exact :
{"productName": string|null, "kcal100g": number, "fat100g": number, "carbs100g": number, "sugars100g": number, "salt100g": number}

Règles :
- Toutes les valeurs numériques doivent être ramenées à une base pour 100 g (ou 100 ml). Si l'étiquette ne donne que des valeurs "par portion", convertis-les vers 100 g en utilisant le poids de portion indiqué.
- Si seule l'énergie en kJ est visible, convertis en kcal (kJ / 4,184).
- "fat100g" = lipides/matières grasses totales. "carbs100g" = glucides totaux (doit toujours être ≥ sugars100g). "sugars100g" = dont sucres. "salt100g" = sel (si seul le sodium est indiqué, sel = sodium × 2,5).
- Si une valeur est introuvable sur la photo, mets 0.
- "productName" = nom du produit s'il est visible sur la photo, sinon null.`;

  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{
            role: "user",
            parts: [
              { text: "Extrait les valeurs nutritionnelles pour 100 g de cette photo." },
              { inline_data: { mime_type: safeMime, data: imageBase64 } }
            ]
          }],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 1024,
            responseMimeType: "application/json",
            thinkingConfig: { thinkingBudget: 0 }
          }
        })
      }
    );
    clearTimeout(timeout);

    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      res.status(502).json({ error: data.error?.message || "Erreur API vision" });
      return;
    }
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) {
      res.status(502).json({ error: "Réponse illisible du modèle" });
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(match[0]);
    } catch {
      res.status(502).json({ error: "JSON invalide renvoyé par le modèle" });
      return;
    }

    const sugars100g = clampNonNegative(parsed.sugars100g);
    const carbs100g = Math.max(clampNonNegative(parsed.carbs100g), sugars100g);
    const productName = typeof parsed.productName === "string" && parsed.productName.trim()
      ? parsed.productName.trim().slice(0, 120)
      : null;

    res.status(200).json({
      productName,
      kcal100g: clampNonNegative(parsed.kcal100g),
      fat100g: clampNonNegative(parsed.fat100g),
      carbs100g,
      sugars100g,
      salt100g: clampNonNegative(parsed.salt100g)
    });
  } catch (err) {
    clearTimeout(timeout);
    if (err && err.name === "AbortError") {
      res.status(504).json({ error: "L'analyse de l'étiquette a pris trop de temps" });
      return;
    }
    res.status(500).json({ error: "Erreur serveur" });
  }
};
