import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  CourseDiscoveryResponseSchema,
  StudentProfileSchema,
} from "@/lib/schemas";
import { buildUnsureCoursePrompt } from "@/lib/prompts";
import { generateValidatedJson } from "@/lib/gemini";
import { getFallbackCourseDiscovery } from "@/lib/fallbacks";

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
    const prompt = buildUnsureCoursePrompt(profile);

    const result = await generateValidatedJson({
      prompt,
      schema: CourseDiscoveryResponseSchema,
      enableGoogleSearch: false,
      fallback: () => getFallbackCourseDiscovery(profile),
    });

    return NextResponse.json({
      ...result.data,
      sourceMode: result.sourceMode,
    });
  } catch (error) {
    console.error("[Course Discovery API Error]", error);
    return NextResponse.json(
      { error: "Failed to suggest courses." },
      { status: 500 }
    );
  }
}
