import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";

// Bureau Twelve Intelligence: the only place the portal talks to an AI model.
// Swap provider or model here without touching the screens.
export const AI_MODEL = "claude-opus-5-5";
export const aiConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);

let client: Anthropic | null = null;
function ai() {
  if (!client) client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment (Vercel)
  return client;
}

type Source = { title: string; url: string };

/** One request with live web search; resumes paused turns; returns final text + sources seen. */
async function ask(system: string, prompt: string, effort: "low" | "medium", maxSearches: number) {
  const messages: Anthropic.Beta.Messages.BetaMessageParam[] = [{ role: "user", content: prompt }];
  const sources = new Map<string, Source>();
  let response: Anthropic.Beta.Messages.BetaMessage | null = null;

  for (let i = 0; i < 4; i++) {
    response = await ai().beta.messages.create({
      model: AI_MODEL,
      max_tokens: 16000,
      system,
      output_config: { effort },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default", // if the model declines, the API retries on a suitable fallback model
      tools: [{ type: "web_search_20260318", name: "web_search", max_uses: maxSearches }],
      messages,
    });
    for (const block of response.content) {
      if (block.type === "web_search_tool_result" && Array.isArray(block.content)) {
        for (const r of block.content) {
          if (r.type === "web_search_result" && sources.size < 12) sources.set(r.url, { title: r.title, url: r.url });
        }
      }
    }
    if (response.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: response.content });
  }

  if (!response || response.stop_reason === "refusal") throw new Error("The estimate service declined this request.");
  if (response.stop_reason === "pause_turn") throw new Error("The search took too long. Please try again.");
  const text = response.content
    .filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n");
  return { text, sources: [...sources.values()], model: response.model };
}

/** Pull the JSON object out of <json>…</json> (or the last {...}) and validate it. */
function parseJson<T>(text: string, schema: z.ZodType<T>): T {
  const tagged = text.match(/<json>([\s\S]*?)<\/json>/i)?.[1];
  const raw = tagged ?? text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  return schema.parse(JSON.parse(raw));
}

const money = z.number().nonnegative().max(100_000_000).nullable();

// ---------- Reference lookup -------------------------------------------------
const LookupSchema = z.object({
  found: z.boolean(),
  brand: z.string().max(80).nullable(),
  model: z.string().max(120).nullable(),
  specs: z.string().max(400).nullable(),
  note: z.string().max(300).nullable(),
});
export type ReferenceLookup = z.infer<typeof LookupSchema>;

const LOOKUP_SYSTEM = `You identify luxury wristwatches from their manufacturer reference numbers for a private watch dealer's client records.
Search the web to confirm the reference before answering. Prefer manufacturer pages and established watch databases.
If you cannot confirm the exact reference, set found to false rather than guessing.
Reply with only a JSON object inside <json></json> tags:
{"found": boolean, "brand": string|null, "model": string|null, "specs": string|null, "note": string|null}
- brand: the maker as commonly written (e.g. "Patek Philippe", "A. Lange & Söhne").
- model: the model name without the brand (e.g. "Calatrava", "Submariner Date").
- specs: one short line, items separated by " · ": case size and material, movement or calibre, dial, production years if known. Under 200 characters.
- note: anything the person should double-check (e.g. the reference covers several dial variants), or null.`;

export async function lookupReference(reference: string, brandHint?: string | null): Promise<ReferenceLookup> {
  const prompt = `Reference number: ${reference.slice(0, 60)}${brandHint ? `\nBrand (if given): ${brandHint.slice(0, 80)}` : ""}`;
  const { text } = await ask(LOOKUP_SYSTEM, prompt, "low", 3);
  return parseJson(text, LookupSchema);
}

// ---------- Market estimate --------------------------------------------------
const EstimateSchema = z.object({
  retail: z.object({ low: money, high: money, estimate: money }),
  trade: z.object({ low: money, high: money, estimate: money }),
  summary: z.string().max(1200),
  trade_note: z.string().max(1200).nullable(),
});
export type MarketEstimate = z.infer<typeof EstimateSchema> & { sources: Source[]; model: string };

const ESTIMATE_SYSTEM = `You prepare market value estimates for pre-owned luxury wristwatches for a private watch dealer (Bureau Twelve, USA). Values are in US dollars.
Search the web for CURRENT asking prices and recent sold prices for this exact reference (dealer listings, marketplaces, auction results, price-tracking sites). Adjust for the stated condition and what is included (box, papers).
Give two figures, each with a low–high range and a single best estimate:
- retail: what a collector would typically pay a reputable dealer today.
- trade: what a dealer would typically pay to buy it for stock (usually meaningfully below retail).
If the evidence is thin, widen the ranges and say so. Never invent precision. If you truly cannot find this reference, use null values.
Reply with only a JSON object inside <json></json> tags:
{"retail": {"low": number|null, "high": number|null, "estimate": number|null},
 "trade": {"low": number|null, "high": number|null, "estimate": number|null},
 "summary": string,  // 1–3 sentences for the client: what the market is doing for this reference. No mention of trade prices.
 "trade_note": string|null}  // 1–2 sentences for the dealer only: liquidity, demand, anything affecting a buy price.`;

export type WatchForEstimate = {
  brand: string;
  model: string;
  reference: string | null;
  year: number | null;
  condition: string | null;
  includes: string | null;
  specs: string | null;
};

export async function estimateWatch(w: WatchForEstimate): Promise<MarketEstimate> {
  const lines = [
    `Brand: ${w.brand}`,
    `Model: ${w.model}`,
    w.reference && `Reference: ${w.reference}`,
    w.year && `Year: ${w.year}`,
    w.specs && `Details: ${w.specs}`,
    `Condition: ${w.condition || "not stated (assume good pre-owned)"}`,
    `Includes: ${w.includes || "not stated"}`,
  ].filter(Boolean);
  const { text, sources, model } = await ask(ESTIMATE_SYSTEM, lines.join("\n"), "medium", 5);
  return { ...parseJson(text, EstimateSchema), sources, model };
}
