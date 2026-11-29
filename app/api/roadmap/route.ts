import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  RoadmapPlanResponseSchema,
  SkillAssessmentSchema,
  StudentProfileSchema,
} from "@/lib/schemas";
import { buildRoadmapPrompt } from "@/lib/prompts";
import { generateValidatedJson } from "@/lib/gemini";
import { getFallbackRoadmap } from "@/lib/fallbacks";
import { applyUserSkillAssessments } from "@/lib/skills";

const RequestSchema = z.object({
  profile: StudentProfileSchema,
  pathId: z.string().min(1),
  skillAssessments: z.record(z.string(), SkillAssessmentSchema).optional().default({}),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = RequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid roadmap request", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const { profile, pathId, skillAssessments } = parsed.data;
    const prompt = buildRoadmapPrompt(profile, pathId, skillAssessments);

    const result = await generateValidatedJson({
      prompt,
      schema: RoadmapPlanResponseSchema,
      enableGoogleSearch: true,
      fallback: () =>
        getFallbackRoadmap(profile, profile.courseId, pathId, skillAssessments),
    });

    // Enforce strictly that current skill levels come ONLY from user input (never AI-invented)
    const enforcedSkillGaps = applyUserSkillAssessments(
      result.data.skillGaps,
      skillAssessments
    );

    return NextResponse.json({
      ...result.data,
      skillGaps: enforcedSkillGaps,
      groundingSources:
        result.groundingSources.length > 0
          ? result.groundingSources
          : result.data.groundingSources,
      groundingActive: result.groundingActive,
      sourceMode: result.sourceMode,
    });
  } catch (error) {
    console.error("[Roadmap API Error]", error);
    return NextResponse.json(
      { error: "Failed to generate roadmap." },
      { status: 500 }
    );
  }
}
