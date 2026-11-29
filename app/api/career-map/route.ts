import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  CareerMapFitResponseSchema,
  StudentProfileSchema,
} from "@/lib/schemas";
import { buildCareerMapFitPrompt } from "@/lib/prompts";
import { generateValidatedJson } from "@/lib/gemini";
import { getFallbackCareerMapFit } from "@/lib/fallbacks";

const RequestSchema = z.object({
  profile: StudentProfileSchema,
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = RequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid profile payload", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const { profile } = parsed.data;
    const prompt = buildCareerMapFitPrompt(profile);

    const result = await generateValidatedJson({
      prompt,
      schema: CareerMapFitResponseSchema,
      enableGoogleSearch: true,
      fallback: () => getFallbackCareerMapFit(profile),
    });

    return NextResponse.json({
      ...result.data,
      groundingSources:
        result.groundingSources.length > 0
          ? result.groundingSources
          : result.data.groundingSources,
      groundingActive: result.groundingActive,
      sourceMode: result.sourceMode,
    });
  } catch (error) {
    console.error("[Career Map API Error]", error);
    return NextResponse.json(
      { error: "Failed to annotate career map." },
      { status: 500 }
    );
  }
}
