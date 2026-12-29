// Google's free AI. GEMINI_API_KEY comes from a project without billing, so it stops at the free limit instead of charging.
// Two models, each with a daily limit of its own: BEST does 20 a day and QUICK 500.
export const BEST = "gemini-3.8-flash";
export const QUICK = "gemini-3.5-flash-lite";

// Something to tell the person, with the status to send
export class AiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// Sends text, pictures or a YouTube link and gets JSON back. Tries the models in order.
//   subject: what it's looking at, for the messages. ms: how long all of it may take
export async function askAi(parts, { models, ms, subject }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiError("AI isn't set up yet. Add GEMINI_API_KEY in Vercel, then redeploy.", 503);
  const body = JSON.stringify({ contents: [{ parts }], generationConfig: { responseMimeType: "application/json" } });
  const end = Date.now() + ms;
  let last = 0;
  let why = "";
  for (const model of models) {
    const left = end - Date.now();
    if (left < Math.min(8000, ms / 2)) break;
    let answer;
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body,
        signal: AbortSignal.timeout(left),
      });
      answer = { ok: res.ok, status: res.status, data: await res.json().catch(() => ({})) };
    } catch (e) {
      if (e.name === "TimeoutError") throw new AiError(`The ${subject} is too long for the AI to go through in time. Write this one yourself.`, 504);
      throw e;
    }
    last = answer.status;
    why = String(answer.data.error?.message || "");
    if (answer.ok) {
      const text = (answer.data.candidates?.[0]?.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("");
      try {
        return JSON.parse(text.replace(/^\s*```(?:json)?|```\s*$/g, ""));
      } catch {
        last = 502;
      }
    } else console.error(`${model} answered ${answer.status}: ${why}`);
    if (![404, 429, 500, 502, 503].includes(last)) break; // the next one would say the same
  }
  if (last === 429) throw new AiError("Google's free limit is used up for now. Try again later, or tomorrow.", 429);
  if (last === 401 || /api key/i.test(why)) throw new AiError("Google didn't accept the key. Check GEMINI_API_KEY in Vercel.", 502);
  throw new AiError(`Google's AI couldn't go through this ${subject}. Try again, or write it yourself.`, 502);
}
