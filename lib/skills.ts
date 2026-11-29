import { getCourseById, getPathById } from "@/lib/rag";
import type {
  KanbanStatus,
  SkillAssessment,
  SkillAssessmentsMap,
  SkillGapBar,
} from "@/lib/schemas";

export const SKILL_LEVEL_DESCRIPTIONS: Record<number, string> = {
  1: "Haven't started",
  2: "Know the basics",
  3: "Can do with some help",
  4: "Mostly comfortable",
  5: "Confident",
};

export function findAssessment(
  skillName: string,
  assessments: SkillAssessmentsMap
): SkillAssessment | undefined {
  if (assessments[skillName]) return assessments[skillName];
  const lower = skillName.trim().toLowerCase();
  for (const [key, value] of Object.entries(assessments)) {
    if (key.trim().toLowerCase() === lower) return value;
  }
  return undefined;
}

/**
 * Computes the user's current skill percentage strictly from user input:
 * - Self-rating only (1-5): selfRating * 20
 * - Quiz only (0-100): quizScore
 * - Both: 70% quiz + 30% self-rating
 * - Neither: null (never estimated or invented)
 */
export function computeSkillMetrics(
  skillName: string,
  assessments: SkillAssessmentsMap
): {
  current: number | null;
  source: "self" | "quiz" | "none";
  sourceLabel: string;
  detailLabel: string;
} {
  const entry = findAssessment(skillName, assessments);
  if (!entry) {
    return {
      current: null,
      source: "none",
      sourceLabel: "Not assessed yet",
      detailLabel: "",
    };
  }

  const hasSelf = typeof entry.selfRating === "number";
  const hasQuiz = typeof entry.quizScore === "number";

  if (hasQuiz && hasSelf) {
    const selfPct = entry.selfRating! * 20;
    const blended = Math.round(entry.quizScore! * 0.7 + selfPct * 0.3);
    return {
      current: Math.min(100, Math.max(0, blended)),
      source: "quiz",
      sourceLabel: "Quiz result",
      detailLabel: `70% quiz (${Math.round(entry.quizScore!)}%) + 30% self-rated (${selfPct}%)`,
    };
  }

  if (hasQuiz) {
    return {
      current: Math.min(100, Math.max(0, Math.round(entry.quizScore!))),
      source: "quiz",
      sourceLabel: "Quiz result",
      detailLabel: "3-minute skill check quiz",
    };
  }

  if (hasSelf) {
    return {
      current: Math.min(100, Math.max(0, entry.selfRating! * 20)),
      source: "self",
      sourceLabel: "Self-rated",
      detailLabel: `${entry.selfRating}/5 (${SKILL_LEVEL_DESCRIPTIONS[entry.selfRating!] ?? ""})`,
    };
  }

  return {
    current: null,
    source: "none",
    sourceLabel: "Not assessed yet",
    detailLabel: "",
  };
}

export function getSkillsForCourseAndPath(
  courseId: string,
  pathId?: string
): string[] {
  const course = getCourseById(courseId);
  const path = pathId
    ? getPathById(courseId, pathId)
    : course.careerPaths[0];
  return path.requiredSkills.slice(0, 6);
}

/**
 * Enforces that every SkillGapBar strictly uses user-provided assessments,
 * never AI-invented numbers, and highlights the top 3 gaps accurately.
 */
export function applyUserSkillAssessments(
  bars: SkillGapBar[],
  assessments: SkillAssessmentsMap
): SkillGapBar[] {
  const updated = bars.map((bar) => {
    const metrics = computeSkillMetrics(bar.skill, assessments);
    return {
      ...bar,
      current: metrics.current,
      assessmentSource: metrics.source,
      assessmentDetail: metrics.detailLabel,
      isTopGap: false,
    };
  });

  // Rank gaps: largest gap (needed - current) comes first; unassessed skills count as full gap
  const ranked = updated
    .map((item, index) => ({
      index,
      gapSize:
        item.current === null
          ? item.needed + 10
          : Math.max(0, item.needed - item.current),
    }))
    .sort((a, b) => b.gapSize - a.gapSize);

  const topIndices = new Set(ranked.slice(0, 3).map((r) => r.index));

  return updated.map((item, idx) => ({
    ...item,
    isTopGap: topIndices.has(idx),
  }));
}

/**
 * Shared readiness formula combining task completion (60%) and user-assessed skills (40%).
 */
export function computeUnifiedReadiness(
  tasks: Array<{ id: string }>,
  taskStatuses: Record<string, KanbanStatus>,
  skillGaps: SkillGapBar[]
): {
  readinessPct: number;
  doneCount: number;
  doingCount: number;
  assessedCount: number;
} {
  const totalTasks = tasks.length;
  const doneCount = tasks.filter((t) => taskStatuses[t.id] === "done").length;
  const doingCount = tasks.filter((t) => taskStatuses[t.id] === "doing").length;

  const taskPct =
    totalTasks > 0 ? ((doneCount + doingCount * 0.35) / totalTasks) * 100 : 0;

  const assessedBars = skillGaps.filter((g) => g.current !== null);
  const assessedCount = assessedBars.length;

  let skillPct = 0;
  if (skillGaps.length > 0 && assessedCount > 0) {
    const avgRatio =
      assessedBars.reduce((acc, g) => {
        const ratio = g.needed > 0 ? Math.min(1, (g.current ?? 0) / g.needed) : 1;
        return acc + ratio;
      }, 0) / assessedCount;
    const coverage = assessedCount / skillGaps.length;
    skillPct = avgRatio * coverage * 100;
  }

  const readinessPct = Math.min(
    100,
    Math.round(taskPct * 0.6 + skillPct * 0.4)
  );

  return {
    readinessPct,
    doneCount,
    doingCount,
    assessedCount,
  };
}
