/**
 * TravelGuard AI — Review RAG Service
 * Loads the full synthetic review dataset from data/reviews.json,
 * performs TF-IDF–style keyword retrieval + aspect matching,
 * and optionally sends the top-K reviews as grounded context to Groq.
 */

const axios = require("axios");
const path = require("path");
const fs = require("fs");

// ── Load full review corpus from data/reviews.json ──────────────────────────
const REVIEWS_PATH = path.resolve(__dirname, "../../../../data/reviews.json");
let reviews = [];
try {
  const raw = fs.readFileSync(REVIEWS_PATH, "utf-8");
  reviews = JSON.parse(raw);
  console.log(`[RAG] Loaded ${reviews.length} reviews from ${REVIEWS_PATH}`);
} catch (err) {
  console.warn(`[RAG] Could not load reviews.json (${err.message}), using empty corpus`);
}

// ── Precompute inverse-document-frequency for every token in the corpus ─────
function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

const docTokenSets = reviews.map((r) =>
  new Set(tokenize(`${r.reviewText} ${(r.aspects || []).join(" ")} ${r.route || ""} ${r.transportId}`))
);
const idf = {};
const N = reviews.length || 1;
const allTokens = new Set();
docTokenSets.forEach((s) => s.forEach((t) => allTokens.add(t)));
allTokens.forEach((token) => {
  const df = docTokenSets.filter((s) => s.has(token)).length;
  idf[token] = Math.log((N + 1) / (df + 1)) + 1;
});

// ── Retrieve relevant reviews ───────────────────────────────────────────────
function retrieve(transportId, question, topK = 12) {
  // First filter: transport ID match (if given)
  let pool = transportId
    ? reviews.filter(
        (r) =>
          r.transportId === transportId ||
          r.route?.includes(transportId) ||
          r.operator?.toLowerCase().includes(transportId.toLowerCase())
      )
    : reviews;

  // If no question, return top-K by recency/rating
  if (!question) {
    return pool
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, topK);
  }

  // TF-IDF scoring against question tokens
  const queryTokens = tokenize(question);
  const queryAspects = [];
  const ASPECT_KEYWORDS = {
    punctuality: ["delay", "late", "time", "punctual", "on time", "punctuality", "wait", "waiting", "delayed"],
    comfort: ["comfort", "comfortable", "seat", "legroom", "air conditioning", "ac"],
    cleanliness: ["clean", "dirty", "hygiene", "wash", "toilet", "cleanliness"],
    safety: ["safe", "safety", "secure", "accident"],
    staff: ["staff", "crew", "attendant", "conductor", "help", "rude", "polite", "friendly"],
    food: ["food", "meal", "snack", "catering", "water"],
    crowding: ["crowd", "crowded", "full", "empty", "rush", "boarding"],
    reliability: ["reliable", "cancel", "cancelled", "dependable", "consistent"],
  };

  // Detect aspects from question
  for (const [aspect, keywords] of Object.entries(ASPECT_KEYWORDS)) {
    if (keywords.some((kw) => question.toLowerCase().includes(kw))) {
      queryAspects.push(aspect);
    }
  }

  // Score each review
  const scored = pool.map((review, idx) => {
    const docSet = docTokenSets[reviews.indexOf(review)] || new Set();
    let score = 0;

    // TF-IDF keyword overlap
    for (const qt of queryTokens) {
      if (docSet.has(qt)) {
        score += (idf[qt] || 1) * 2;
      }
      // Partial match bonus
      for (const dt of docSet) {
        if (dt.includes(qt) || qt.includes(dt)) {
          score += (idf[dt] || 1) * 0.5;
        }
      }
    }

    // Aspect match bonus
    if (review.aspects && queryAspects.length) {
      const overlap = review.aspects.filter((a) => queryAspects.includes(a)).length;
      score += overlap * 5;
    }

    // Slight boost for longer, more informative reviews
    score += Math.min(3, (review.reviewText || "").length / 80);

    return { review, score };
  });

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((s) => s.review);
}

// ── Build a grounded answer ─────────────────────────────────────────────────
async function ask({ transportId, question, history = [] }) {
  const sources = retrieve(transportId, question, 10);
  const text = String(question || "").toLowerCase();

  // Compute stats
  const avgRating = sources.length
    ? (sources.reduce((sum, r) => sum + (r.rating || 0), 0) / sources.length).toFixed(1)
    : "n/a";
  const totalForTransport = reviews.filter(
    (r) => r.transportId === transportId
  ).length;

  // Build deterministic fallback answer
  let answer = `Based on ${sources.length} relevant reviews (out of ${totalForTransport} total for ${transportId || "all services"}), the average rating is ${avgRating}/5. `;

  if (text.includes("delay") || text.includes("late") || text.includes("punctual")) {
    const delayReviews = sources.filter(
      (r) => r.aspects?.includes("punctuality") || /delay|late|time|punctual/i.test(r.reviewText)
    );
    answer += `${delayReviews.length} reviews mention punctuality. `;
    if (delayReviews.length) {
      answer += `Key findings: "${delayReviews[0].reviewText}" (${delayReviews[0].author}, ${delayReviews[0].rating}/5). `;
      if (delayReviews.length > 1) {
        answer += `Another reviewer says: "${delayReviews[1].reviewText}"`;
      }
    }
  } else if (text.includes("clean") || text.includes("comfort") || text.includes("hygiene")) {
    const comfortReviews = sources.filter(
      (r) => r.aspects?.includes("cleanliness") || r.aspects?.includes("comfort") || /clean|comfort/i.test(r.reviewText)
    );
    answer += `${comfortReviews.length} reviews mention comfort/cleanliness. `;
    if (comfortReviews.length) {
      answer += `"${comfortReviews[0].reviewText}" — ${comfortReviews[0].author}`;
    }
  } else if (text.includes("staff") || text.includes("crew") || text.includes("service")) {
    const staffReviews = sources.filter(
      (r) => r.aspects?.includes("staff") || /staff|crew|attendant/i.test(r.reviewText)
    );
    answer += `${staffReviews.length} reviews mention staff. `;
    if (staffReviews.length) {
      answer += `"${staffReviews[0].reviewText}" — ${staffReviews[0].author}`;
    }
  } else if (text.includes("complaint") || text.includes("negative") || text.includes("bad") || text.includes("worst")) {
    const negativeReviews = sources.filter((r) => r.rating <= 2);
    answer += `${negativeReviews.length} reviews rate the service 2/5 or below. `;
    if (negativeReviews.length) {
      answer += `Common issues: "${negativeReviews[0].reviewText}" (${negativeReviews[0].author})`;
    }
  } else {
    // General summary
    const positives = sources.filter((r) => r.rating >= 4);
    const negatives = sources.filter((r) => r.rating <= 2);
    answer += `${positives.length} positive reviews (4-5★), ${negatives.length} critical reviews (1-2★). `;
    if (sources[0]) answer += `Top review: "${sources[0].reviewText}" — ${sources[0].author}`;
  }

  // ── Attempt Groq LLM enhancement (multi-turn) ────────────────────────────
  if (process.env.GROQ_API_KEY) {
    try {
      const context = sources
        .map(
          (r) =>
            `[${r.reviewId}] ${r.author} (${r.rating}/5, ${r.transportType} ${r.transportId}, route: ${r.route || "N/A"}, aspects: ${(r.aspects || []).join(", ")}): "${r.reviewText}"`
        )
        .join("\n");

      const systemPrompt = `You are TravelGuard AI — an intelligent travel disruption and review assistant.
You answer questions using the traveller review corpus below AND general travel knowledge.
When reviews are available, cite specific reviewers by name and include review IDs (e.g. REV001).
When discussing disruptions, delays, or route recovery, draw on TravelGuard's delay prediction model context.
Keep answers concise (2-5 sentences). Be conversational — remember the conversation history provided.
If asked about past conversation topics, refer back to prior messages naturally.

--- REVIEW CORPUS (Transport: ${transportId || "ALL"}) ---
${context}
---`;

      // Build multi-turn message array: system + history + current user question
      const priorMessages = Array.isArray(history)
        ? history
            .filter((m) => m && m.role && m.content)
            .slice(-10) // keep last 10 exchanges max to save tokens
            .map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: String(m.content) }))
        : [];

      const messages = [
        { role: "system", content: systemPrompt },
        ...priorMessages,
        { role: "user", content: String(question) },
      ];

      const response = await axios.post(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
          temperature: 0.3,
          max_tokens: 500,
          messages,
        },
        {
          headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
          timeout: 12000,
        }
      );

      const llmAnswer = response.data.choices?.[0]?.message?.content;
      if (llmAnswer) {
        return {
          answer: llmAnswer,
          sources: sources.map((r) => ({
            id: r.reviewId,
            transportId: r.transportId,
            author: r.author,
            rating: r.rating,
            text: r.reviewText,
            aspects: r.aspects,
            route: r.route,
          })),
          model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
          synthetic: false,
          totalReviews: totalForTransport,
          retrievedCount: sources.length,
          groqPowered: true,
        };
      }
    } catch (err) {
      console.warn(`[RAG] Groq call failed: ${err.message}, using deterministic answer`);
    }
  }

  // Return deterministic grounded answer
  return {
    answer,
    sources: sources.map((r) => ({
      id: r.reviewId,
      transportId: r.transportId,
      author: r.author,
      rating: r.rating,
      text: r.reviewText,
      aspects: r.aspects,
      route: r.route,
    })),
    model: "tfidf-review-rag-v1",
    synthetic: true,
    totalReviews: totalForTransport,
    retrievedCount: sources.length,
    groqPowered: false,
  };
}

module.exports = { reviews, retrieve, ask };
