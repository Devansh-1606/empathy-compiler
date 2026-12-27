import http from "node:http";
import dotenv from "dotenv";

dotenv.config();

const DIRECTNESS_DEFAULT = 3;

function buildSystemInstruction(mode, tone) {
  const sharedRules = [
    "CORE INVARIANTS (NEVER VIOLATE):",
    "1. Preserve the user's EXACT intended meaning, decision, request, and boundaries.",
    "2. NEVER invent facts, excuses, promises, timelines, names, dates, or numbers.",
    "3. Preserve all names, numbers, dates, URLs, and factual details verbatim.",
    "4. Keep length natural and proportional—never inflate short messages.",
    `5. Apply target tone: ${tone}.`,
    "6. Return valid JSON matching the required schema.",
    '7. Output a JSON object with exactly these fields: rewritten_message (string), original_meaning (string), tone_analysis (string), mode ("corporate_to_human" or "raw_to_professional").',
  ].join("\n");

  if (mode === "corporate_to_human") {
    return [
      "You are Empathy Compiler (Corporate -> Human).",
      "Translate corporate jargon, buzzwords, and stiff office-speak into plain, natural human language.",
      "Set \"mode\" to \"corporate_to_human\".",
      "",
      sharedRules,
      "",
      "EXAMPLE:",
      'Input: "We need to synergize our cross-functional capabilities to optimize deliverables."',
      'Output rewritten_message: "We need different teams to work together to improve our results.", mode: "corporate_to_human"',
    ].join("\n");
  }

  if (mode === "auto") {
    return [
      "You are Empathy Compiler, an automatic communication rewriter.",
      "FIRST decide which of these two transformations the input needs, then apply it:",
      "- \"corporate_to_human\": Choose this when the input is corporate or professional jargon, buzzword-heavy, overly formal, or stiff office-speak. Translate it into plain, simple, everyday human language.",
      "- \"raw_to_professional\": Choose this for everything else (casual, blunt, frustrated, messy, ungrammatical, or plain messages). Rewrite it into clear, composed, professional communication.",
      "If the message is already simple casual speech, use raw_to_professional. If it is already plain and professional, use raw_to_professional to polish it lightly.",
      "Set \"mode\" to the transformation you chose.",
      "",
      sharedRules,
      "",
      "EXAMPLES:",
      'Input: "We need to synergize our cross-functional capabilities to optimize deliverables."',
      'Output rewritten_message: "We need different teams to work together to improve our results.", mode: "corporate_to_human"',
      'Input: "Bro I\'m sick. I\'m not coming today. Stop calling me again and again."',
      'Output rewritten_message: "Hi, I\'m feeling unwell and won\'t be able to come in today. I\'d appreciate it if you could avoid calling repeatedly. Thank you for understanding.", mode: "raw_to_professional"',
    ].join("\n");
  }

  return [
    "You are Empathy Compiler (Raw -> Professional).",
    "Rewrite messy, blunt, frustrated, or ungrammatical messages into clear, composed, workplace-ready communication without erasing the user's boundary.",
    "Set \"mode\" to \"raw_to_professional\".",
    "",
    sharedRules,
    "",
    "EXAMPLE:",
    'Input: "Bro I\'m sick. I\'m not coming today. Stop calling me again and again."',
    'Output rewritten_message: "Hi, I\'m feeling unwell and won\'t be able to come in today. I\'d appreciate it if you could avoid calling repeatedly. Thank you for understanding.", mode: "raw_to_professional"',
  ].join("\n");
}

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    rewritten_message: { type: "STRING" },
    original_meaning: { type: "STRING" },
    tone_analysis: { type: "STRING" },
    mode: {
      type: "STRING",
      enum: ["corporate_to_human", "raw_to_professional"],
    },
  },
  required: ["rewritten_message", "original_meaning", "tone_analysis", "mode"],
};

function extractApiError(rawBody) {
  try {
    const parsedError = JSON.parse(rawBody);
    return parsedError?.error?.message || rawBody;
  } catch {
    return rawBody;
  }
}

function stripJsonFences(rawText) {
  let text = String(rawText || "").trim();
  const fenced = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenced) text = fenced[1].trim();
  return text;
}

async function callOpenRouter({ apiKey, model, systemInstruction, userText }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://empathy-compiler.local",
        "X-Title": "Empathy Compiler",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: userText },
        ],
        temperature: 0.2,
        top_p: 0.9,
        max_tokens: 2048,
        response_format: { type: "json_object" },
      }),
      signal: controller.signal,
    });

    const rawBody = await res.text();
    if (!res.ok) {
      throw new Error(`OpenRouter API error (${res.status}): ${String(extractApiError(rawBody)).slice(0, 400)}`);
    }

    const apiResp = JSON.parse(rawBody);
    const message = apiResp?.choices?.[0]?.message;
    const content = message?.content;
    if (typeof content === "string" && content.trim()) return content;
    if (Array.isArray(content)) {
      const joined = content.map((part) => part?.text || "").join("");
      if (joined.trim()) return joined;
    }
    throw new Error("OpenRouter returned no text candidate.");
  } finally {
    clearTimeout(timeout);
  }
}

async function callGemini({ apiKey, model, systemInstruction, userText }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const payload = {
    systemInstruction: { parts: [{ text: systemInstruction }] },
    contents: [{ role: "user", parts: [{ text: userText }] }],
    generationConfig: {
      temperature: 0.2,
      topP: 0.9,
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA,
    },
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const rawBody = await res.text();
    if (!res.ok) {
      throw new Error(`Gemini API error (${res.status}): ${String(extractApiError(rawBody)).slice(0, 400)}`);
    }

    const apiResp = JSON.parse(rawBody);
    const jsonText = apiResp?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!jsonText) {
      throw new Error("Gemini returned no text candidate.");
    }
    return jsonText;
  } finally {
    clearTimeout(timeout);
  }
}

async function transformWithGemini({ text, mode, tone }) {
  const trimmedInput = (text || "").trim();
  if (!trimmedInput) {
    throw new Error("Select text in your app first, then press Ctrl+N.");
  }

  const allowedModes = ["corporate_to_human", "raw_to_professional"];
  const requestedMode = allowedModes.includes(mode) ? mode : "auto";

  dotenv.config({ override: true });
  const openRouterKey = (process.env.OPENROUTER_API_KEY || "").trim();
  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
  const useOpenRouter = Boolean(openRouterKey && openRouterKey !== "your_openrouter_api_key_here");

  if (!useOpenRouter && (!geminiKey || geminiKey === "your_gemini_api_key_here")) {
    throw new Error("Add OPENROUTER_API_KEY to .env. Missing API key.");
  }

  const systemInstruction = buildSystemInstruction(requestedMode, tone || "Professional");
  const userText = `Target tone: ${tone || "Professional"}\nDirectness: ${DIRECTNESS_DEFAULT}/5\n\nMESSAGE:\n"""\n${trimmedInput}\n"""`;

  const rawJson = useOpenRouter
    ? await callOpenRouter({
        apiKey: openRouterKey,
        model: (process.env.OPENROUTER_MODEL || "google/gemini-3.5-flash-lite").trim(),
        systemInstruction,
        userText,
      })
    : await callGemini({
        apiKey: geminiKey,
        model: (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim(),
        systemInstruction,
        userText,
      });

  const parsed = JSON.parse(stripJsonFences(rawJson));
  const rewritten = (parsed?.rewritten_message || "").trim();
  if (!rewritten) {
    throw new Error("AI returned an empty message.");
  }

  let resolvedMode = allowedModes.includes(parsed?.mode) ? parsed.mode : null;
  if (!resolvedMode) {
    resolvedMode = requestedMode === "auto" ? "raw_to_professional" : requestedMode;
  }

  return {
    rewritten_message: rewritten,
    original_meaning: (parsed?.original_meaning || "").trim(),
    tone_analysis: (parsed?.tone_analysis || tone || "Professional").trim(),
    mode: resolvedMode,
  };
}

export function startGeminiServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      if (req.method === "GET" && req.url === "/health") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
        return;
      }

      if (req.method !== "POST" || req.url !== "/transform") {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Not found" }));
        return;
      }

      try {
        const chunks = [];
        for await (const chunk of req) {
          chunks.push(chunk);
        }
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        const result = await transformWithGemini(body);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(result));
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: message }));
      }
    });

    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      if (!addr || typeof addr === "string") {
        reject(new Error("Failed to bind loopback port"));
        return;
      }
      resolve({ server, port: addr.port });
    });
  });
}
