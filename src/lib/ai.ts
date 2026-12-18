export type AiProvider = "auto" | "gemini" | "groq";

let rrCounter = 0;

export type AiAttempt = {
  provider: "gemini" | "groq";
  model: string;
  keyIndex: number;
  status: number;
  reason: string;
};

type AiCallOptions = {
  prompt: string;
  provider?: AiProvider;
  maxTokens?: number;
  temperature?: number;
  jsonMode?: boolean;
  signal?: AbortSignal;
};

function getKeys(baseName: string): string[] {
  const rawList: string[] = [];
  const primary = process.env[baseName];
  if (primary) {
    rawList.push(...primary.split(",").map((k) => k.trim()));
  }
  for (let i = 2; i <= 5; i++) {
    const extra = process.env[`${baseName}_${i}`];
    if (extra) {
      rawList.push(...extra.split(",").map((k) => k.trim()));
    }
  }
  return Array.from(new Set(rawList.filter(Boolean)));
}

function classifyStatus(status: number): string {
  if (status === 429) return "rate limit reached (429)";
  if (status === 403) return "quota/billing limit reached (403)";
  if (status === 401) return "invalid API key (401)";
  if (status === 404) return "model unavailable (404)";
  if (status >= 500) return `provider error (${status})`;
  return `failed (${status})`;
}

const GEMINI_MODELS = ["gemini-3.5-flash", "gemini-2.5-flash", "gemini-2.5-flash-lite"];
const GROQ_MODELS = ["openai/gpt-oss-20b", "qwen/qwen3.8-27b", "openai/gpt-oss-120b", "allam-2-7b"];

async function tryGemini(
  prompt: string,
  model: string,
  apiKey: string,
  keyIndex: number,
  opts: { maxTokens: number; temperature: number; jsonMode: boolean; signal?: AbortSignal }
): Promise<{ text: string } | { attempt: AiAttempt }> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: opts.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: opts.temperature,
            maxOutputTokens: opts.maxTokens,
            ...(opts.jsonMode ? { responseMimeType: "application/json" } : {}),
          },
        }),
      }
    );

    if (!res.ok) {
      return {
        attempt: {
          provider: "gemini",
          model,
          keyIndex,
          status: res.status,
          reason: classifyStatus(res.status),
        },
      };
    }

    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) {
      return {
        attempt: {
          provider: "gemini",
          model,
          keyIndex,
          status: 502,
          reason: "empty response",
        },
      };
    }
    return { text };
  } catch (err: any) {
    if (err?.name === "AbortError") throw err;
    return {
      attempt: {
        provider: "gemini",
        model,
        keyIndex,
        status: 0,
        reason: "network error",
      },
    };
  }
}

async function tryGroq(
  prompt: string,
  model: string,
  apiKey: string,
  keyIndex: number,
  opts: { maxTokens: number; temperature: number; jsonMode: boolean; signal?: AbortSignal }
): Promise<{ text: string } | { attempt: AiAttempt }> {
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: opts.signal,
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "system",
            content: opts.jsonMode
              ? "You are a helpful AI assistant. Always respond with valid JSON only."
              : "You are a helpful AI assistant. Respond with concise plain text only.",
          },
          { role: "user", content: prompt },
        ],
        temperature: opts.temperature,
        max_tokens: opts.maxTokens + 700,
        ...(opts.jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
    });

    if (!res.ok) {
      return {
        attempt: {
          provider: "groq",
          model,
          keyIndex,
          status: res.status,
          reason: classifyStatus(res.status),
        },
      };
    }

    const json = await res.json();
    const text = json?.choices?.[0]?.message?.content?.trim();
    if (!text) {
      return {
        attempt: {
          provider: "groq",
          model,
          keyIndex,
          status: 502,
          reason: "empty response",
        },
      };
    }
    return { text };
  } catch (err: any) {
    if (err?.name === "AbortError") throw err;
    return {
      attempt: {
        provider: "groq",
        model,
        keyIndex,
        status: 0,
        reason: "network error",
      },
    };
  }
}

export type AiCallResult = {
  ok: true;
  text: string;
  usedProvider: "gemini" | "groq";
  usedModel: string;
  usedKeyIndex: number;
  switches: string[];
} | {
  ok: false;
  aborted?: boolean;
  switches: string[];
};

export async function callAiText({
  prompt,
  provider = "auto",
  maxTokens = 450,
  temperature = 0.25,
  jsonMode = false,
  signal,
}: AiCallOptions): Promise<AiCallResult> {
  const opts = { maxTokens, temperature, jsonMode, signal };
  const geminiKeys = getKeys("GEMINI_API_KEY");
  const groqKeys = getKeys("GROQ_API_KEY");

  let order: ("gemini" | "groq")[];
  if (provider === "gemini") {
    order = ["gemini", "groq"];
  } else if (provider === "groq") {
    order = ["groq", "gemini"];
  } else {
    const first = rrCounter % 2 === 0 ? "gemini" : "groq";
    rrCounter = (rrCounter + 1) % 100000;
    order = first === "gemini" ? ["gemini", "groq"] : ["groq", "gemini"];
  }

  const switches: string[] = [];

  try {
    for (const target of order) {
      if (signal?.aborted) {
        return { ok: false, aborted: true, switches };
      }

      if (target === "gemini") {
        for (let kIdx = 0; kIdx < geminiKeys.length; kIdx++) {
          const key = geminiKeys[kIdx]!;
          for (const model of GEMINI_MODELS) {
            if (signal?.aborted) return { ok: false, aborted: true, switches };
            const res = await tryGemini(prompt, model, key, kIdx + 1, opts);
            if ("text" in res) {
              return {
                ok: true,
                text: res.text,
                usedProvider: "gemini",
                usedModel: model,
                usedKeyIndex: kIdx + 1,
                switches,
              };
            }
            switches.push(`Gemini ${model} (Key #${kIdx + 1}): ${res.attempt.reason}`);
            // If key itself is 401/403 (invalid or billing-disabled), skip remaining models on this key and switch key/provider
            if (res.attempt.status === 401 || res.attempt.status === 403) {
              break;
            }
          }
        }
      } else {
        for (let kIdx = 0; kIdx < groqKeys.length; kIdx++) {
          const key = groqKeys[kIdx]!;
          for (const model of GROQ_MODELS) {
            if (signal?.aborted) return { ok: false, aborted: true, switches };
            const res = await tryGroq(prompt, model, key, kIdx + 1, opts);
            if ("text" in res) {
              return {
                ok: true,
                text: res.text,
                usedProvider: "groq",
                usedModel: model,
                usedKeyIndex: kIdx + 1,
                switches,
              };
            }
            switches.push(`Groq ${model} (Key #${kIdx + 1}): ${res.attempt.reason}`);
            if (res.attempt.status === 401) {
              break;
            }
          }
        }
      }
    }
  } catch (err: any) {
    if (err?.name === "AbortError") {
      return { ok: false, aborted: true, switches };
    }
  }

  return { ok: false, switches };
}
