import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  SkillQuizResponseSchema,
  StudentProfileSchema,
} from "@/lib/schemas";
import { buildSkillQuizPrompt } from "@/lib/prompts";
import { generateValidatedJson } from "@/lib/gemini";
import { getFallbackSkillQuiz } from "@/lib/fallbacks";

const RequestSchema = z.object({
  profile: StudentProfileSchema,
  pathId: z.string().min(1),
  skills: z.array(z.string().min(1)).min(1).max(6),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = RequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid quiz request", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const { profile, pathId, skills } = parsed.data;
    const prompt = buildSkillQuizPrompt(profile, pathId, skills);

    const result = await generateValidatedJson({
      prompt,
      schema: SkillQuizResponseSchema,
      enableGoogleSearch: false,
      fallback: () => getFallbackSkillQuiz(profile, pathId, skills),
    });

    return NextResponse.json({
      ...result.data,
      sourceMode: result.sourceMode,
    });
  } catch (error) {
    console.error("[Skill Quiz API Error]", error);
    return NextResponse.json(
      { error: "Failed to generate skill check quiz." },
      { status: 500 }
    );
  }
}
