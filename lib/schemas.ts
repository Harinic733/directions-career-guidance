import { z } from "zod";

export const GoalTypeSchema = z.enum([
  "Stable job",
  "High salary",
  "Government service",
  "Business",
  "Higher studies",
  "Not sure",
]);

export type GoalType = z.infer<typeof GoalTypeSchema>;

export type CityTier = "Metro / Tier 1" | "Tier 2 City" | "Tier 3 / Town";

export const SkillAssessmentSchema = z.object({
  selfRating: z.number().int().min(1).max(5).optional(),
  quizScore: z.number().min(0).max(100).optional(),
});

export type SkillAssessment = z.infer<typeof SkillAssessmentSchema>;
export type SkillAssessmentsMap = Record<string, SkillAssessment>;

export const StudentProfileSchema = z.object({
  name: z.string().min(1).max(80),
  streamId: z.string().min(1),
  courseId: z.string().min(1),
  isUnsure: z.boolean().default(false),
  yearOrSemester: z.string().min(1),
  interests: z.array(z.string()).min(1).max(8),
  strengths: z.array(z.string()).min(1).max(8),
  goalType: GoalTypeSchema,
  cityTier: z.enum(["Metro / Tier 1", "Tier 2 City", "Tier 3 / Town"]),
  willingToRelocate: z.boolean(),
});

export type StudentProfile = z.infer<typeof StudentProfileSchema>;

/**
 * Empty draft profile where NOTHING is pre-filled or pre-selected.
 */
export interface DraftProfile {
  name: string;
  streamId: string;
  courseId: string;
  isUnsure: boolean;
  yearOrSemester: string;
  interests: string[];
  strengths: string[];
  goalType: GoalType | null;
  cityTier: CityTier | null;
  willingToRelocate: boolean | null;
}

export const EMPTY_DRAFT_PROFILE: DraftProfile = {
  name: "",
  streamId: "",
  courseId: "",
  isUnsure: false,
  yearOrSemester: "",
  interests: [],
  strengths: [],
  goalType: null,
  cityTier: null,
  willingToRelocate: null,
};

export function toValidatedProfile(
  draft: DraftProfile
): StudentProfile | null {
  if (
    !draft.name.trim() ||
    !draft.yearOrSemester ||
    draft.interests.length === 0 ||
    draft.strengths.length === 0 ||
    !draft.goalType ||
    !draft.cityTier ||
    draft.willingToRelocate === null
  ) {
    return null;
  }

  if (!draft.isUnsure && (!draft.streamId || !draft.courseId)) {
    return null;
  }

  return {
    name: draft.name.trim(),
    streamId: draft.streamId || "unsure",
    courseId: draft.courseId || "unsure",
    isUnsure: draft.isUnsure,
    yearOrSemester: draft.yearOrSemester,
    interests: draft.interests,
    strengths: draft.strengths,
    goalType: draft.goalType,
    cityTier: draft.cityTier,
    willingToRelocate: draft.willingToRelocate,
  };
}

export const GroundingSourceSchema = z.object({
  title: z.string(),
  url: z.string(),
});

export type GroundingSource = z.infer<typeof GroundingSourceSchema>;

export const UnsureCourseSuggestionSchema = z.object({
  streamId: z.string(),
  courseId: z.string(),
  courseName: z.string(),
  recommendedPathId: z.string(),
  recommendedPathTitle: z.string(),
  fitPercentage: z.number().min(0).max(100),
  reason: z.string(),
});

export const CourseDiscoveryResponseSchema = z.object({
  suggestions: z.array(UnsureCourseSuggestionSchema).min(3).max(3),
  whyAmISeeingThis: z.string(),
  groundingSources: z.array(GroundingSourceSchema).optional().default([]),
  groundingActive: z.boolean().optional(),
  sourceMode: z.enum(["gemini", "fallback"]).optional(),
});

export type CourseDiscoveryResponse = z.infer<
  typeof CourseDiscoveryResponseSchema
>;

export const PathFitAnnotationSchema = z.object({
  pathId: z.string(),
  fitPercentage: z.number().min(0).max(100),
  whyThisSuitsYou: z.string(),
  groundedExamUpdate: z.string().optional().default(""),
  groundedSalaryNote: z.string().optional().default(""),
});

export const CareerMapFitResponseSchema = z.object({
  courseId: z.string(),
  annotations: z.array(PathFitAnnotationSchema).min(1),
  whyAmISeeingThis: z.string(),
  groundingSources: z.array(GroundingSourceSchema).optional().default([]),
  groundingActive: z.boolean().optional(),
  sourceMode: z.enum(["gemini", "fallback"]).optional(),
});

export type CareerMapFitResponse = z.infer<typeof CareerMapFitResponseSchema>;

export const SkillGapBarSchema = z.object({
  skill: z.string(),
  current: z.number().min(0).max(100).nullable(),
  needed: z.number().min(0).max(100),
  isTopGap: z.boolean(),
  actionNote: z.string(),
  assessmentSource: z
    .enum(["self", "quiz", "none"])
    .optional()
    .default("none"),
  assessmentDetail: z.string().optional().default(""),
});

export type SkillGapBar = z.infer<typeof SkillGapBarSchema>;

export const RoadmapStageSchema = z.object({
  horizon: z.enum(["Yearly", "Monthly", "Weekly"]),
  title: z.string(),
  timeframe: z.string(),
  focus: z.string(),
  examEligibilityNote: z.string(),
});

export const KanbanTaskSchema = z.object({
  id: z.string(),
  title: z.string(),
  stageLabel: z.string(),
  estimatedHours: z.number().min(1).max(40),
  resourceSearchTip: z.string(),
});

export type KanbanStatus = "todo" | "doing" | "done";

export const MilestoneItemSchema = z.object({
  title: z.string(),
  targetTimeframe: z.string(),
  criteria: z.string(),
});

export const RoadmapPlanResponseSchema = z.object({
  courseId: z.string(),
  pathId: z.string(),
  pathTitle: z.string(),
  examDatesAndEligibility: z.string(),
  stages: z.array(RoadmapStageSchema).min(3).max(6),
  skillGaps: z.array(SkillGapBarSchema).min(4).max(7),
  tasks: z.array(KanbanTaskSchema).min(6).max(10),
  milestones: z.array(MilestoneItemSchema).min(3).max(5),
  weeklySummary: z.string(),
  whyAmISeeingThis: z.string(),
  groundingSources: z.array(GroundingSourceSchema).optional().default([]),
  groundingActive: z.boolean().optional(),
  sourceMode: z.enum(["gemini", "fallback"]).optional(),
});

export type RoadmapPlanResponse = z.infer<typeof RoadmapPlanResponseSchema>;

export const QuizQuestionSchema = z.object({
  id: z.string(),
  skill: z.string(),
  question: z.string(),
  options: z.array(z.string()).min(4).max(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string(),
});

export const SkillQuizResponseSchema = z.object({
  courseId: z.string(),
  pathId: z.string(),
  questions: z.array(QuizQuestionSchema).min(3).max(18),
  sourceMode: z.enum(["gemini", "fallback"]).optional(),
});

export type SkillQuizResponse = z.infer<typeof SkillQuizResponseSchema>;
