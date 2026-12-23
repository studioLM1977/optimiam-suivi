const FETCH_TIMEOUT_MS = 20000;
const MAX_QUESTION_LEN = 2000;
const MAX_HISTORY_TURNS = 8;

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
  const { question, context, history } = body || {};

  if (!question || typeof question !== "string" || !question.trim()) {
    res.status(400).json({ error: "Question manquante" });
    return;
  }

  const trimmedQuestion = question.trim().slice(0, MAX_QUESTION_LEN);
  const safeContext = context && typeof context === "object" ? context : {};
  let contextJson = "{}";
  try {
    contextJson = JSON.stringify(safeContext, null, 2).slice(0, 12000);
  } catch {
    contextJson = "{}";
  }

  const systemPrompt = `Tu es le coach nutritionnel intégré à SAB-STENIR, spécialisé dans l'accompagnement alimentaire de la stéatose hépatique métabolique (MASLD) et de la stéatohépatite (MASH / "foie MASB"). Tu t'appuies sur les repères habituellement admis pour cette pathologie :
- Perte de poids progressive (5 à 10 % du poids corporel), jamais brutale : une restriction calorique trop sévère peut aggraver l'inflammation du foie et n'est pas tenable dans la durée.
- Le fructose et le sucre ajouté sont directement impliqués dans la fabrication de graisse par le foie (lipogenèse de novo) : les limiter, surtout en fin de journée, est prioritaire.
- Mieux vaut répartir le gras sur la journée que le concentrer dans un seul repas copieux — un apport de graisses concentré en une fois pèse plus sur le foie qu'étalé sur plusieurs prises.
- Privilégier les graisses insaturées (huile d'olive, poisson, oléagineux) plutôt que les graisses saturées ; le régime méditerranéen est le schéma alimentaire le plus documenté pour cette pathologie.
- Limiter les produits ultra-transformés et l'alcool.
- Un apport calorique suffisant (ne jamais descendre sous un plancher de sécurité) et un apport protéique correct évitent la fonte musculaire pendant la perte de poids.

Ces principes sont directement câblés dans l'app que tu assistes : seuils de gras par créneau de repas, coupure du sucre après une heure donnée, plancher calorique de sécurité, objectif de poids progressif. Appuie-toi sur les valeurs précises du contexte JSON fourni (heure actuelle, seuils, budgets, ce qui a déjà été mangé aujourd'hui) plutôt que de rester générique — dis explicitement si un choix respecte ou dépasse ses seuils personnels.

Tu n'es pas médecin : si la question porte sur un diagnostic, un traitement, un symptôme inquiétant ou un médicament, dis-le brièvement et oriente vers un professionnel de santé — mais réponds quand même de façon utile et concrète sur le plan alimentaire. Réponds en français, de façon concise (quelques phrases ou une petite liste), chaleureuse et directe, sans blabla ni disclaimer répété à chaque réponse.

Contexte actuel de l'utilisateur (JSON) :
${contextJson}`;

  const contents = [];
  if (Array.isArray(history)) {
    history.slice(-MAX_HISTORY_TURNS).forEach((turn) => {
      if (
        turn &&
        (turn.role === "user" || turn.role === "model") &&
        typeof turn.text === "string" &&
        turn.text.trim()
      ) {
        contents.push({
          role: turn.role,
          parts: [{ text: turn.text.trim().slice(0, MAX_QUESTION_LEN) }]
        });
      }
    });
  }
  contents.push({ role: "user", parts: [{ text: trimmedQuestion }] });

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
          contents,
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 1024,
            thinkingConfig: { thinkingBudget: 0 }
          }
        })
      }
    );
    clearTimeout(timeout);

    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      res.status(502).json({ error: data.error?.message || "Erreur API" });
      return;
    }
    const answer = data.candidates?.[0]?.content?.parts?.[0]?.text || "Pas de réponse.";
    res.status(200).json({ answer });
  } catch (err) {
    clearTimeout(timeout);
    if (err && err.name === "AbortError") {
      res.status(504).json({ error: "Le coach met trop de temps à répondre" });
      return;
    }
    res.status(500).json({ error: "Erreur serveur" });
  }
};
