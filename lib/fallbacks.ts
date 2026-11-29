import {
  getAllCourses,
  getCourseById,
  getPathById,
} from "@/lib/rag";
import { applyUserSkillAssessments } from "@/lib/skills";
import type {
  CareerMapFitResponse,
  CourseDiscoveryResponse,
  RoadmapPlanResponse,
  SkillAssessmentsMap,
  SkillQuizResponse,
  StudentProfile,
} from "@/lib/schemas";

export function getFallbackCourseDiscovery(
  profile: StudentProfile
): CourseDiscoveryResponse {
  const courses = getAllCourses();
  const interestText = profile.interests.join(" ").toLowerCase();

  const scored = courses.map((course) => {
    const firstPath = course.careerPaths[0];
    let score = 64;
    if (interestText.includes("software") && course.id.includes("btech")) score += 22;
    if (interestText.includes("finance") && course.id === "bcom") score += 24;
    if (interestText.includes("policy") && course.id === "ba-general") score += 22;
    if (interestText.includes("science") && (course.id === "bsc-pcm" || course.id === "medical-health")) score += 20;
    if (interestText.includes("design") && course.id === "design-arch-ug") score += 24;
    if (interestText.includes("writing") && (course.id === "ba-english" || course.id === "bjmc")) score += 22;
    if (interestText.includes("business") && course.id === "bba-mba") score += 21;
    if (interestText.includes("teaching") && course.id === "education-bed") score += 22;

    const matchingPath =
      course.careerPaths.find((p) => {
        if (profile.goalType === "Government service") return p.type === "Government exam";
        if (profile.goalType === "Higher studies") return p.type === "Higher studies";
        if (profile.goalType === "Business") return p.type === "Entrepreneurship";
        if (profile.goalType === "Stable job") return p.type === "Private job" || p.type === "Government exam";
        return true;
      }) ?? firstPath;

    return {
      streamId: course.streamId,
      courseId: course.id,
      courseName: course.name,
      recommendedPathId: matchingPath.id,
      recommendedPathTitle: matchingPath.title,
      fitPercentage: Math.min(93, score),
      reason: `Fits your focus on ${profile.interests.slice(0, 2).join(" and ")} while supporting your goal of "${profile.goalType}" (${matchingPath.typicalLpaRange}).`,
    };
  });

  scored.sort((a, b) => b.fitPercentage - a.fitPercentage);

  return {
    suggestions: scored.slice(0, 3),
    whyAmISeeingThis: `Because you selected "Not sure yet", Directions matched your interests (${profile.interests.slice(0, 2).join(", ")}) and "${profile.goalType}" preference against our curated Indian course directory.`,
    groundingSources: [],
    groundingActive: false,
    sourceMode: "fallback",
  };
}

export function getFallbackCareerMapFit(
  profile: StudentProfile,
  courseId?: string
): CareerMapFitResponse {
  const course = getCourseById(courseId || profile.courseId);
  const interestText = profile.interests.join(" ").toLowerCase();

  const annotations = course.careerPaths.map((path, index) => {
    let fit = 68 - index * 2;
    if (profile.goalType === "Government service" && path.type === "Government exam") fit += 20;
    if (profile.goalType === "High salary" && path.type === "Private job") fit += 14;
    if (profile.goalType === "Higher studies" && path.type === "Higher studies") fit += 18;
    if (profile.goalType === "Business" && path.type === "Entrepreneurship") fit += 20;
    if (profile.goalType === "Stable job" && (path.riskLevel === "Low" || path.type === "Government exam")) fit += 14;

    if (interestText.includes("finance") && path.title.toLowerCase().includes("fin")) fit += 10;
    if (interestText.includes("software") && path.title.toLowerCase().includes("software")) fit += 12;
    if (interestText.includes("policy") && (path.title.toLowerCase().includes("upsc") || path.title.toLowerCase().includes("policy"))) fit += 12;

    const clampedFit = Math.max(54, Math.min(94, fit));

    return {
      pathId: path.id,
      fitPercentage: clampedFit,
      whyThisSuitsYou: `Aligns with your ${profile.strengths[0] || "core strengths"} and "${profile.goalType}" priority at the ${profile.yearOrSemester} stage.`,
      groundedExamUpdate:
        path.keyExams.length > 0
          ? `Primary pathway exams/screens: ${path.keyExams.slice(0, 2).join(", ")}.`
          : "Direct portfolio and skill-based hiring across Indian firms.",
      groundedSalaryNote: `Typical Indian range: ${path.typicalLpaRange}.`,
    };
  });

  return {
    courseId: course.id,
    annotations,
    whyAmISeeingThis: `Fit percentages weigh your "${profile.goalType}" goal, your current stage (${profile.yearOrSemester}), and ${
      profile.willingToRelocate
        ? "your openness to relocating to major hubs"
        : "your preference for opportunities accessible from " + profile.cityTier
    }.`,
    groundingSources: [],
    groundingActive: false,
    sourceMode: "fallback",
  };
}

export function getFallbackRoadmap(
  profile: StudentProfile,
  courseId: string,
  pathId: string,
  skillAssessments: SkillAssessmentsMap = {}
): RoadmapPlanResponse {
  const course = getCourseById(courseId);
  const path = getPathById(courseId, pathId);

  // IMPORTANT: Never hardcode current skill numbers — strictly computed from user assessments (null if unassessed)
  const rawBars = path.requiredSkills.slice(0, 6).map((skill, idx) => ({
    skill,
    current: null,
    needed: idx === 0 ? 88 : idx === 1 ? 85 : idx === 2 ? 82 : 78,
    isTopGap: false,
    actionNote: `Strengthen ${skill} with structured weekly drills and past paper / project practice.`,
    assessmentSource: "none" as const,
    assessmentDetail: "",
  }));

  const skillGaps = applyUserSkillAssessments(rawBars, skillAssessments);

  const tasks = [
    {
      id: `${path.id}-t1`,
      title: `Review official syllabus & eligibility criteria for ${path.keyExams[0] || path.title}`,
      stageLabel: "Week 1",
      estimatedHours: 3,
      resourceSearchTip: path.freeResources[0]?.searchKeywords || `${path.title} syllabus official India`,
    },
    {
      id: `${path.id}-t2`,
      title: `Strengthen foundation in ${path.requiredSkills[0] || "core subject"}`,
      stageLabel: "Month 1",
      estimatedHours: 8,
      resourceSearchTip: path.freeResources[0]?.searchKeywords || `SWAYAM NPTEL ${course.name}`,
    },
    {
      id: `${path.id}-t3`,
      title: `Complete 1 practical output or PYQ set for ${path.requiredSkills[1] || "applied skills"}`,
      stageLabel: "Month 2",
      estimatedHours: 6,
      resourceSearchTip: path.freeResources[1]?.searchKeywords || `${path.title} previous year questions`,
    },
    {
      id: `${path.id}-t4`,
      title: `Document a crisp 1-page resume / portfolio proof of your work`,
      stageLabel: "Month 3",
      estimatedHours: 4,
      resourceSearchTip: `${path.title} fresher resume portfolio India`,
    },
    {
      id: `${path.id}-t5`,
      title: `Take 2 timed mock evaluations and log recurring mistakes`,
      stageLabel: "Month 4",
      estimatedHours: 5,
      resourceSearchTip: `${path.keyExams[0] || path.title} mock test analysis`,
    },
    {
      id: `${path.id}-t6`,
      title: `Shortlist 10 target colleges, companies, or exam notifications & deadlines`,
      stageLabel: "Month 5",
      estimatedHours: 3,
      resourceSearchTip: `${path.title} official application dates India`,
    },
    {
      id: `${path.id}-t7`,
      title: `Conduct 2 peer mock interviews or viva practice sessions`,
      stageLabel: "Month 6",
      estimatedHours: 4,
      resourceSearchTip: `${path.title} interview questions India`,
    },
  ];

  const stages = [
    {
      horizon: "Yearly" as const,
      title: `${profile.yearOrSemester} Foundation & Direction Lock`,
      timeframe: "Next 6–12 Months",
      focus: path.timeline[0]?.focus || `Build core readiness for ${path.title}.`,
      examEligibilityNote: `Target eligibility for ${path.keyExams[0] || path.title} while keeping your current ${course.name} aggregate strong.`,
    },
    {
      horizon: "Monthly" as const,
      title: path.timeline[1]?.stage || "Applied Practice & Proof",
      timeframe: "Months 2–4",
      focus: path.timeline[1]?.focus || "Move from passive reading to timed mock sets and portfolio proof.",
      examEligibilityNote: "Track official registration windows at least 6 weeks ahead.",
    },
    {
      horizon: "Weekly" as const,
      title: "Consistent Weekly Cadence",
      timeframe: "Every Week (8–10 hrs)",
      focus: `Split your week 60% on ${path.requiredSkills[0] || "core syllabus"} and 40% on revision + practical drills.`,
      examEligibilityNote: "Use Sunday evenings for a 30-minute review of completed tasks.",
    },
  ];

  const milestones = path.timeline.slice(0, 3).map((t) => ({
    title: t.stage,
    targetTimeframe: t.duration,
    criteria: t.focus,
  }));

  return {
    courseId: course.id,
    pathId: path.id,
    pathTitle: path.title,
    examDatesAndEligibility: `Key milestones for ${path.title} center on ${path.keyExams.join(", ")}. Verify official notification dates on government/body portals 2–3 months before your ${profile.yearOrSemester} completion.`,
    stages,
    skillGaps,
    tasks,
    milestones,
    weeklySummary: `This week, focus on locking your syllabus/skill baseline for ${path.title} by completing your first foundational task and scheduling 2 focused study blocks.`,
    whyAmISeeingThis: `This roadmap uses your exact assessed skill inputs (with unassessed skills marked honestly as pending) alongside the curated ${course.name} -> ${path.title} track for ${profile.yearOrSemester}.`,
    groundingSources: [],
    groundingActive: false,
    sourceMode: "fallback",
  };
}

export function getFallbackSkillQuiz(
  profile: StudentProfile,
  pathId: string,
  skills: string[]
): SkillQuizResponse {
  const course = getCourseById(profile.courseId);
  const path = getPathById(profile.courseId, pathId);

  const questions: SkillQuizResponse["questions"] = [];
  let counter = 1;

  for (const skill of skills) {
    questions.push(
      {
        id: `q${counter++}`,
        skill,
        question: `When building foundational competence in "${skill}" for ${path.title}, what should come first?`,
        options: [
          "Master core principles and solve baseline exercises without skipping steps",
          "Memorize final interview answers without practicing fundamentals",
          "Wait until the final week before exams or placements to begin",
          "Focus only on unrelated electives and skip practice",
        ],
        correctIndex: 0,
        explanation: `Strong fundamentals and deliberate baseline practice are essential for ${skill}.`,
      },
      {
        id: `q${counter++}`,
        skill,
        question: `During an Indian screening test or interview evaluating "${skill}" (${course.name}), which habit makes your response stand out?`,
        options: [
          "Giving vague one-word answers without reasoning",
          "Explaining your step-by-step reasoning, edge cases, and practical evidence",
          "Avoiding examples or real problem scenarios",
          "Guessing quickly without verifying constraints",
        ],
        correctIndex: 1,
        explanation: "Indian recruiters and exam panels reward structured step-by-step reasoning and concrete examples.",
      },
      {
        id: `q${counter++}`,
        skill,
        question: `How do you reliably measure progress in "${skill}" over a 4-week cycle?`,
        options: [
          "Only re-reading highlighted notes passively",
          "Timed self-tests or reviewed outputs with an error log of weak areas",
          "Switching study resources every three days",
          "Skipping mock evaluations to save time",
        ],
        correctIndex: 1,
        explanation: "Timed practice combined with an error log produces measurable improvement.",
      }
    );
  }

  return {
    courseId: course.id,
    pathId: path.id,
    questions,
    sourceMode: "fallback",
  };
}
