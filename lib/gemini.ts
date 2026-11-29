import { GoogleGenAI, type GenerateContentConfig } from "@google/genai";
import { z } from "zod";
import type { GroundingSource } from "@/lib/schemas";

export const DEFAULT_GEMINI_MODEL =
  process.env.GEMINI_MODEL || "gemini-3.8-flash";

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

function toCleanJsonSchema(schema: z.ZodTypeAny): Record<string, unknown> {
  const raw = z.toJSONSchema(schema) as Record<string, unknown>;
  const cleaned = { ...raw };
  delete cleaned.$schema;
  return cleaned;
}

function extractJsonText(text: string): string {
  const trimmed = text.trim();
  if (trimmed.startsWith("```")) {
    const match = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (match?.[1]) return match[1].trim();
  }
  return trimmed;
}

function extractGroundingSources(response: unknown): GroundingSource[] {
  try {
    const resp = response as {
      candidates?: Array<{
        groundingMetadata?: {
          groundingChunks?: Array<{
            web?: { uri?: string; title?: string };
          }>;
        };
      }>;
    };
    const chunks = resp?.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (!Array.isArray(chunks)) return [];

    const seen = new Set<string>();
    const sources: GroundingSource[] = [];
    for (const chunk of chunks) {
      const url = chunk?.web?.uri;
      const title = chunk?.web?.title || url;
      if (url && title && !seen.has(url)) {
        seen.add(url);
        sources.push({ title, url });
      }
    }
    return sources.slice(0, 6);
  } catch {
    return [];
  }
}

export async function generateValidatedJson<T>({
  prompt,
  schema,
  enableGoogleSearch = false,
  fallback,
}: {
  prompt: string;
  schema: z.ZodType<T>;
  enableGoogleSearch?: boolean;
  fallback: () => T;
}): Promise<{
  data: T;
  sourceMode: "gemini" | "fallback";
  groundingSources: GroundingSource[];
  groundingActive: boolean;
}> {
  const ai = getGeminiClient();
  if (!ai) {
    return {
      data: fallback(),
      sourceMode: "fallback",
      groundingSources: [],
      groundingActive: false,
    };
  }

  const jsonSchema = toCleanJsonSchema(schema);
  let useSearch = enableGoogleSearch;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const config: GenerateContentConfig = {
        responseMimeType: "application/json",
        responseJsonSchema: jsonSchema,
        temperature: attempt === 0 ? 0.35 : 0.15,
      };
      if (useSearch) {
        config.tools = [{ googleSearch: {} }];
      }

      const response = await ai.models.generateContent({
        model: DEFAULT_GEMINI_MODEL,
        contents:
          attempt === 0
            ? prompt
            : `${prompt}\n\nIMPORTANT: Ensure your output strictly matches every required JSON property, enum, and array length.`,
        config,
      });

      const rawText = response.text ?? "";
      const parsedJson = JSON.parse(extractJsonText(rawText));
      const validated = schema.parse(parsedJson);
      const groundingSources = useSearch ? extractGroundingSources(response) : [];

      return {
        data: validated,
        sourceMode: "gemini",
        groundingSources,
        groundingActive: useSearch && groundingSources.length > 0,
      };
    } catch (err) {
      console.warn(
        `[Directions Gemini] Attempt ${attempt + 1} failed (search=${useSearch}):`,
        err instanceof Error ? err.message : err
      );
      if (useSearch) {
        useSearch = false;
      }
    }
  }

  return {
    data: fallback(),
    sourceMode: "fallback",
    groundingSources: [],
    groundingActive: false,
  };
}
