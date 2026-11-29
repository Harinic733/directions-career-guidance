import {
  buildAllCoursesSummaryRag,
  buildCourseRagContext,
  buildPathSpecificRagContext,
  getCourseById,
  getPathById,
} from "@/lib/rag";
import { computeSkillMetrics } from "@/lib/skills";
import type { SkillAssessmentsMap, StudentProfile } from "@/lib/schemas";

export function buildUnsureCoursePrompt(profile: StudentProfile): string {
  const catalog = buildAllCoursesSummaryRag();

  return `You are "Directions", a calm, honest Indian career guidance counselor helping a student who chose "Not sure yet" regarding their stream/course.

STUDENT PROFILE:
- Name: ${profile.name}
- Current Stage / Year: ${profile.yearOrSemester}
- Interests: ${profile.interests.join(", ")}
- Strengths: ${profile.strengths.join(", ")}
- Primary Goal Type: ${profile.goalType}
- Location: ${profile.cityTier}, Willing to relocate: ${profile.willingToRelocate ? "Yes" : "Prefers nearby / remote"}

CURATED INDIAN COURSES & PATHS CATALOG:
${catalog}

TASK:
1. Suggest EXACTLY 3 courses from the catalog above (using their exact streamId, courseId, courseName, recommendedPathId, and recommendedPathTitle) that best match the student's interests, strengths, goal type, and relocation preference.
2. Provide a realistic fitPercentage (0-100) and a calm, plain-language reason grounded in Indian education realities.
3. Provide "whyAmISeeingThis": a transparent 2-sentence explanation of exactly how their goal (${profile.goalType}), interests (${profile.interests.slice(0, 2).join(", ")}), and relocation preference shaped these 3 suggestions.

Return ONLY valid JSON matching the schema.`;
}

export function buildCareerMapFitPrompt(profile: StudentProfile): string {
  const ragContext = buildCourseRagContext(profile.courseId);

  return `You are "Directions", a calm, trustworthy Indian career counselor. Use Google Search grounding (if enabled) to verify current Indian exam cycles, eligibility updates, and salary trends for the paths in this course.

${ragContext}

STUDENT PROFILE:
- Name: ${profile.name}
- Year / Semester: ${profile.yearOrSemester}
- Interests: ${profile.interests.join(", ")}
- Strengths: ${profile.strengths.join(", ")}
- Goal Type: ${profile.goalType}
- City Tier: ${profile.cityTier} | Willing to relocate: ${profile.willingToRelocate ? "Yes" : "No (prefers staying near home / Tier 2-3 / remote)"}

TASK:
1. Return an entry in "annotations" for EVERY career path listed in the course context above (using the exact "pathId").
2. For each path:
   - fitPercentage (0-100 integer) calibrated to their goalType, interests, strengths, and relocation willingness.
   - whyThisSuitsYou: 1 crisp, honest sentence in plain language.
   - groundedExamUpdate: brief note on current exam cycle or hiring eligibility in India.
   - groundedSalaryNote: brief note confirming realistic LPA range for freshers.
3. Include "whyAmISeeingThis": 2 calm sentences explaining how their specific profile inputs (${profile.goalType}, ${profile.yearOrSemester}, ${profile.cityTier}) influenced the Fit % scores.

Return ONLY valid JSON matching the schema.`;
}

export function buildRoadmapPrompt(
  profile: StudentProfile,
  pathId: string,
  skillAssessments: SkillAssessmentsMap
): string {
  const ragContext = buildPathSpecificRagContext(profile.courseId, pathId);
  const path = getPathById(profile.courseId, pathId);

  const currentLevelsPayload: Record<string, number | null> = {};
  for (const skill of path.requiredSkills) {
    currentLevelsPayload[skill] = computeSkillMetrics(
      skill,
      skillAssessments
    ).current;
  }

  return `You are "Directions", a calm, structured Indian career mentor building an actionable preparation plan.
Use Google Search grounding (if enabled) to verify up-to-date Indian exam dates, application windows, and eligibility criteria for this path.

${ragContext}

STUDENT PROFILE:
- Name: ${profile.name}
- Year / Semester: ${profile.yearOrSemester}
- Interests: ${profile.interests.join(", ")}
- Strengths: ${profile.strengths.join(", ")}
- Goal Type: ${profile.goalType}
- City Tier: ${profile.cityTier} | Willing to relocate: ${profile.willingToRelocate ? "Yes" : "Prefers local/remote"}

USER-ASSESSED SKILL LEVELS (current_levels, 0-100 scale, null = not assessed yet):
${JSON.stringify(currentLevelsPayload, null, 2)}

CRITICAL SKILL-GAP RULE:
Use only the provided current_levels. Never invent or estimate a current level. If a skill in current_levels is null, set "current": null and "assessmentSource": "none".

TASK:
1. examDatesAndEligibility: 2-3 plain, factual sentences summarizing current Indian exam windows/eligibility or direct hiring timelines for this path.
2. stages: 4-5 clear stages progressing logically across "Yearly", "Monthly", and "Weekly" horizons from their current stage (${profile.yearOrSemester}) to their goal.
3. skillGaps: Include ALL skills from current_levels above (using their exact skill names), setting "current" strictly to the provided value (or null), "needed" (70-95 target for this path), and marking the top 3 largest gaps with "isTopGap": true.
4. tasks: 7 concrete, checkable preparation tasks for a To do / Doing / Done board. For "resourceSearchTip", cite verified free Indian resources (NPTEL, SWAYAM, Unacademy free, ICAI BOS, NCERT, official portals, YouTube channel names) using search keywords ONLY — NEVER invent URLs.
5. milestones: 3-4 realistic checkpoints with criteria.
6. weeklySummary: 2 calm sentences summarizing this week's priority focus.
7. whyAmISeeingThis: 2 plain sentences explaining how the student's current year (${profile.yearOrSemester}), strengths, location, and assessed skill levels shaped this roadmap.

Return ONLY valid JSON matching the schema.`;
}

export function buildSkillQuizPrompt(
  profile: StudentProfile,
  pathId: string,
  skills: string[]
): string {
  const course = getCourseById(profile.courseId);
  const path = getPathById(profile.courseId, pathId);

  return `You are "Directions", creating a short, calm, diagnostic 3-minute skill check quiz for an Indian student.

CONTEXT:
- Course: ${course.name} (${course.streamName})
- Student Stage: ${profile.yearOrSemester}
- Target Career Path: ${path.title}
- Skills to assess: ${skills.join(" | ")}

TASK:
Generate EXACTLY 3 multiple-choice questions for EACH skill listed above (total = ${skills.length * 3} questions).
Guidelines:
- Keep each question practical, conceptual, and relevant to Indian exams or industry screening for "${course.name} -> ${path.title}".
- Each question must have EXACTLY 4 concise answer options, a "correctIndex" (0, 1, 2, or 3), and a 1-sentence "explanation".
- Use the EXACT skill string from the list above in each question's "skill" field.
- Assign unique ids like "q1", "q2", ...

Return ONLY valid JSON matching the schema.`;
}
