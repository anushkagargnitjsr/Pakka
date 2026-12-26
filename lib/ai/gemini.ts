/**
 * Server-side only Gemini JSON helper.
 * Uses GEMINI_API_KEY and GEMINI_MODEL from process.env with a strict 6s timeout.
 * Never throws: returns { ok: false, reason } so routes cleanly fall back to templates.
 */

const GEMINI_TIMEOUT_MS = 6000;

export interface GeminiJsonResult {
  ok: true;
  data: unknown;
}

export interface GeminiErrorResult {
  ok: false;
  reason: "NO_API_KEY" | "TIMEOUT" | "HTTP_ERROR" | "INVALID_JSON" | "NETWORK_ERROR";
}

export async function callGeminiJson(params: {
  systemInstruction: string;
  userPrompt: string;
  timeoutMs?: number;
}): Promise<GeminiJsonResult | GeminiErrorResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, reason: "NO_API_KEY" };
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const controller = new AbortController();
  const timeoutHandle = setTimeout(
    () => controller.abort(),
    params.timeoutMs ?? GEMINI_TIMEOUT_MS
  );

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: params.systemInstruction }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: params.userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) {
      return { ok: false, reason: "HTTP_ERROR" };
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return { ok: false, reason: "INVALID_JSON" };
    }

    try {
      const parsed: unknown = JSON.parse(rawText);
      return { ok: true, data: parsed };
    } catch {
      return { ok: false, reason: "INVALID_JSON" };
    }
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      return { ok: false, reason: "TIMEOUT" };
    }
    return { ok: false, reason: "NETWORK_ERROR" };
  } finally {
    clearTimeout(timeoutHandle);
  }
}
