"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Briefcase,
  Calculator,
  Check,
  ClipboardCheck,
  Code2,
  Compass,
  Edit3,
  GraduationCap,
  HelpCircle,
  Info,
  Landmark,
  Loader2,
  MapPin,
  Microscope,
  Palette,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SkillQuizModal } from "@/components/features/skill-quiz-modal";
import { getAllStreams, getCourseById } from "@/lib/rag";
import {
  computeSkillMetrics,
  getSkillsForCourseAndPath,
  SKILL_LEVEL_DESCRIPTIONS,
} from "@/lib/skills";
import {
  INTEREST_CARDS,
  SAMPLE_STUDENTS,
  STRENGTH_OPTIONS,
  type SampleStudentPreset,
} from "@/lib/sample-students";
import { UI_COPY, type Locale } from "@/lib/i18n";
import {
  toValidatedProfile,
  type CourseDiscoveryResponse,
  type DraftProfile,
  type GoalType,
  type SkillAssessmentsMap,
} from "@/lib/schemas";

interface GuidedProfileProps {
  locale: Locale;
  draft: DraftProfile;
  onDraftChange: (next: DraftProfile) => void;
  selectedPathId: string;
  onChangePath: (pathId: string) => void;
  skillAssessments: SkillAssessmentsMap;
  touchedSliders: Record<string, boolean>;
  onRateSkillSlider: (skill: string, rating: number) => void;
  onUpdateSkillAssessments: (updates: SkillAssessmentsMap) => void;
  onClearSkillAssessment: (skillName: string) => void;
  discoveryResult: CourseDiscoveryResponse | null;
  isDiscovering: boolean;
  onRunDiscovery: () => Promise<void>;
  onConfirmProfile: (courseIdOverride?: string) => void;
  onLoadSample: (preset: SampleStudentPreset) => void;
}

const GOAL_TYPES: Array<{ id: GoalType; desc: string }> = [
  { id: "Stable job", desc: "Reliable placement or steady career growth after graduation" },
  { id: "High salary", desc: "Fast compensation growth in product, finance, or consulting" },
  { id: "Government service", desc: "UPSC, State PSC, Banking, Railways, Judiciary, or PSUs" },
  { id: "Business", desc: "Starting a venture, freelancing studio, or growing family business" },
  { id: "Higher studies", desc: "Master's, PhD, M.Tech, MBA, or specialized PG fellowship" },
  { id: "Not sure", desc: "Keep options open and compare across types first" },
];

const TOTAL_STEPS = 9;

function InterestIcon({ icon }: { icon: string }) {
  const cls = "h-5 w-5 text-[#0F5E59]";
  switch (icon) {
    case "code":
      return <Code2 className={cls} />;
    case "calculator":
      return <Calculator className={cls} />;
    case "landmark":
      return <Landmark className={cls} />;
    case "microscope":
      return <Microscope className={cls} />;
    case "palette":
      return <Palette className={cls} />;
    case "book":
      return <BookOpen className={cls} />;
    case "briefcase":
      return <Briefcase className={cls} />;
    default:
      return <GraduationCap className={cls} />;
  }
}

export function GuidedProfile({
  locale,
  draft,
  onDraftChange,
  selectedPathId,
  onChangePath,
  skillAssessments,
  touchedSliders,
  onRateSkillSlider,
  onUpdateSkillAssessments,
  onClearSkillAssessment,
  discoveryResult,
  isDiscovering,
  onRunDiscovery,
  onConfirmProfile,
  onLoadSample,
}: GuidedProfileProps) {
  const copy = UI_COPY[locale];
  const streams = getAllStreams();
  const [step, setStep] = useState<number>(1);
  const [showSampleDrawer, setShowSampleDrawer] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [deferSkillCheck, setDeferSkillCheck] = useState(false);

  const selectedStream =
    streams.find((s) => s.id === draft.streamId) ?? null;
  const selectedCourse = draft.courseId
    ? getCourseById(draft.courseId)
    : null;
  const activePath = selectedCourse
    ? selectedCourse.careerPaths.find((p) => p.id === selectedPathId) ?? null
    : null;

  const pathSkills =
    selectedCourse && activePath
      ? getSkillsForCourseAndPath(selectedCourse.id, activePath.id)
      : [];

  const yearOptions = draft.isUnsure
    ? [
        "Class 11",
        "Class 12",
        "Diploma Student",
        "UG Year 1-2",
        "UG Final Year",
        "Graduate",
      ]
    : selectedCourse?.yearOptions ?? [];

  const toggleInterest = (id: string) => {
    const exists = draft.interests.includes(id);
    const next = exists
      ? draft.interests.filter((i) => i !== id)
      : [...draft.interests, id];
    onDraftChange({ ...draft, interests: next });
  };

  const toggleStrength = (s: string) => {
    const exists = draft.strengths.includes(s);
    const next = exists
      ? draft.strengths.filter((x) => x !== s)
      : [...draft.strengths, s];
    onDraftChange({ ...draft, strengths: next });
  };

  // Strict per-step validation so Continue is disabled until answered
  const hasAnySkillInput = pathSkills.some(
    (sk) => touchedSliders[sk] || typeof skillAssessments[sk]?.quizScore === "number"
  );

  const stepValidation: Record<number, { valid: boolean; helper: string }> = {
    1: {
      valid: draft.name.trim().length > 0 && (draft.isUnsure || draft.streamId !== ""),
      helper: "Enter your first name and select a stream (or 'Not sure yet') to continue.",
    },
    2: {
      valid: draft.courseId !== "",
      helper: "Select your course from the dropdown to continue.",
    },
    3: {
      valid: draft.yearOrSemester !== "",
      helper: "Choose your current year or stage to continue.",
    },
    4: {
      valid: draft.interests.length > 0,
      helper: "Select at least one interest card to continue.",
    },
    5: {
      valid: draft.strengths.length > 0,
      helper: "Choose at least one strength to continue.",
    },
    6: {
      valid: draft.goalType !== null,
      helper: "Choose one career goal option to continue.",
    },
    7: {
      valid:
        selectedPathId !== "" && (hasAnySkillInput || deferSkillCheck),
      helper:
        "Select a target path and rate at least one skill (or take the 3-minute quiz) to continue.",
    },
    8: {
      valid: draft.cityTier !== null && draft.willingToRelocate !== null,
      helper: "Select both your city tier and relocation preference to continue.",
    },
    9: {
      valid: toValidatedProfile(draft) !== null,
      helper: "Please complete all required answers before confirming.",
    },
  };

  const currentValid = stepValidation[step]?.valid ?? false;
  const currentHelper = stepValidation[step]?.helper ?? "";

  const handleNext = () => {
    if (!currentValid) return;
    if (step === 1 && draft.isUnsure) {
      setStep(3);
      return;
    }
    if (step === 6 && draft.isUnsure) {
      setStep(8);
      return;
    }
    if (step < TOTAL_STEPS) {
      setStep(step + 1);
    }
  };

  const handleBack = () => {
    if (step === 3 && draft.isUnsure) {
      setStep(1);
      return;
    }
    if (step === 8 && draft.isUnsure) {
      setStep(6);
      return;
    }
    if (step > 1) {
      setStep(step - 1);
    }
  };

  const handleConfirm = () => {
    if (!currentValid) return;
    if (draft.isUnsure) {
      void onRunDiscovery();
    } else {
      onConfirmProfile();
    }
  };

  const validatedForQuiz = toValidatedProfile({
    ...draft,
    yearOrSemester: draft.yearOrSemester || "UG",
    interests: draft.interests.length > 0 ? draft.interests : ["General"],
    strengths: draft.strengths.length > 0 ? draft.strengths : ["Consistency"],
    goalType: draft.goalType ?? "Not sure",
    cityTier: draft.cityTier ?? "Tier 2 City",
    willingToRelocate: draft.willingToRelocate ?? true,
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Sample Students Opt-In Bar */}
      <div className="rounded-xl border border-[#E4DFD5] bg-white p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold text-[#1C1917]">
              {copy.sampleBtn}
            </p>
            <Badge variant="neutral">{copy.sampleBadge}</Badge>
          </div>
          <p className="text-xs text-[#57534E]">
            Optional: load a sample B.Com, BA, or B.Tech student profile instead of filling out the steps manually.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowSampleDrawer(!showSampleDrawer)}
        >
          <Compass className="h-4 w-4" />
          {showSampleDrawer ? "Hide Samples" : copy.sampleBtn}
        </Button>
      </div>

      {showSampleDrawer && (
        <div className="grid gap-3 sm:grid-cols-3">
          {SAMPLE_STUDENTS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                onLoadSample(preset);
                setShowSampleDrawer(false);
              }}
              className="rounded-xl border border-[#E4DFD5] bg-white p-4 text-left hover:border-[#0F5E59] hover:bg-[#EBF4F3]/40 transition-colors cursor-pointer"
            >
              <Badge variant="neutral" className="mb-1.5">
                {copy.sampleBadge}
              </Badge>
              <p className="text-sm font-semibold text-[#1C1917]">
                {preset.label}
              </p>
              <p className="mt-1 text-xs text-[#57534E]">{preset.shortDesc}</p>
            </button>
          ))}
        </div>
      )}

      {/* Conversational One-Question-Per-Screen Card */}
      <Card>
        <CardHeader className="border-b border-[#E4DFD5] pb-4">
          <div className="flex items-center justify-between gap-2">
            <Badge variant="default">
              {copy.questionProgress} {step} {copy.of} {TOTAL_STEPS}
            </Badge>
            <div className="flex gap-1.5" aria-hidden="true">
              {Array.from({ length: TOTAL_STEPS }, (_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 w-4 sm:w-5 rounded-full transition-colors ${
                    idx + 1 <= step ? "bg-[#0F5E59]" : "bg-[#E4DFD5]"
                  }`}
                />
              ))}
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6">
          <AnimatePresence mode="wait">
            {/* STEP 1: Name + Stream */}
            {step === 1 && (
              <motion.div
                key="q1"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="space-y-5"
              >
                <div className="space-y-1">
                  <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
                    What is your name and academic stream?
                  </h2>
                  <p className="text-sm text-[#57534E]">
                    Select your stream across school, diploma, UG, or PG — or choose &ldquo;Not sure yet&rdquo;.
                  </p>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="student-name-input"
                    className="text-xs font-medium text-[#57534E]"
                  >
                    First Name
                  </label>
                  <input
                    id="student-name-input"
                    type="text"
                    value={draft.name}
                    onChange={(e) =>
                      onDraftChange({ ...draft, name: e.target.value })
                    }
                    placeholder="Type your name"
                    className="w-full rounded-lg border border-[#E4DFD5] bg-[#FAF8F5] px-3.5 py-2.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#0F5E59] focus:outline-none"
                  />
                </div>

                {/* Not sure yet option */}
                <button
                  type="button"
                  onClick={() =>
                    onDraftChange({
                      ...draft,
                      isUnsure: !draft.isUnsure,
                      streamId: !draft.isUnsure ? "" : draft.streamId,
                      courseId: !draft.isUnsure ? "" : draft.courseId,
                      yearOrSemester: "",
                    })
                  }
                  className={`w-full rounded-xl border p-4 text-left flex items-start gap-3 transition-colors cursor-pointer ${
                    draft.isUnsure
                      ? "border-[#0F5E59] bg-[#EBF4F3]"
                      : "border-[#E4DFD5] bg-[#FAF8F5] hover:bg-[#F3EFE8]"
                  }`}
                >
                  <HelpCircle className="h-5 w-5 text-[#0F5E59] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-[#1C1917]">
                      {copy.notSureBtn} — suggest courses & paths for me
                    </p>
                    <p className="text-xs text-[#57534E] mt-0.5">
                      Directions will recommend 3 matching Indian courses based on your interests and goals.
                    </p>
                  </div>
                </button>

                {/* Stream Dropdown (starts on disabled placeholder) */}
                <div className="space-y-2">
                  <label
                    htmlFor="stream-select"
                    className="text-xs font-medium text-[#57534E]"
                  >
                    Select Stream
                  </label>
                  <select
                    id="stream-select"
                    disabled={draft.isUnsure}
                    value={draft.streamId}
                    onChange={(e) => {
                      onDraftChange({
                        ...draft,
                        isUnsure: false,
                        streamId: e.target.value,
                        courseId: "",
                        yearOrSemester: "",
                      });
                      onChangePath("");
                    }}
                    className="w-full rounded-lg border border-[#E4DFD5] bg-white px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#0F5E59] focus:outline-none disabled:opacity-50"
                  >
                    <option value="" disabled>
                      Select your stream
                    </option>
                    {streams.map((stream) => (
                      <option key={stream.id} value={stream.id}>
                        {stream.name}
                      </option>
                    ))}
                  </select>
                </div>
              </motion.div>
            )}

            {/* STEP 2: Course (dropdown + cards, starts empty) */}
            {step === 2 && (
              <motion.div
                key="q2"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="space-y-5"
              >
                <div className="space-y-1">
                  <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
                    Which specific course are you studying?
                  </h2>
                  <p className="text-sm text-[#57534E]">
                    Stream: <strong>{selectedStream?.name}</strong>
                  </p>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="course-select"
                    className="text-xs font-medium text-[#57534E]"
                  >
                    Course
                  </label>
                  <select
                    id="course-select"
                    value={draft.courseId}
                    onChange={(e) => {
                      onDraftChange({
                        ...draft,
                        courseId: e.target.value,
                        yearOrSemester: "",
                      });
                      onChangePath("");
                    }}
                    className="w-full rounded-lg border border-[#E4DFD5] bg-white px-3.5 py-2.5 text-sm text-[#1C1917] focus:border-[#0F5E59] focus:outline-none"
                  >
                    <option value="" disabled>
                      Select your course
                    </option>
                    {(selectedStream?.courses ?? []).map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.name} ({course.level})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-2">
                  {(selectedStream?.courses ?? []).map((course) => {
                    const active = draft.courseId === course.id;
                    return (
                      <button
                        key={course.id}
                        type="button"
                        onClick={() => {
                          onDraftChange({
                            ...draft,
                            courseId: course.id,
                            yearOrSemester: "",
                          });
                          onChangePath("");
                        }}
                        className={`w-full rounded-xl border p-3.5 text-left flex items-center justify-between transition-colors cursor-pointer ${
                          active
                            ? "border-[#0F5E59] bg-[#EBF4F3]"
                            : "border-[#E4DFD5] bg-white hover:bg-[#FAF8F5]"
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-[#1C1917]">
                            {course.name}
                          </p>
                          <p className="text-xs text-[#57534E]">
                            {course.level} · {course.careerPaths.length} mapped paths
                          </p>
                        </div>
                        {active && <Check className="h-4 w-4 text-[#0F5E59]" />}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* STEP 3: Year or Semester (unselected initially) */}
            {step === 3 && (
              <motion.div
                key="q3"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="space-y-5"
              >
                <div className="space-y-1">
                  <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
                    Which year or stage are you in right now?
                  </h2>
                  <p className="text-sm text-[#57534E]">
                    Choose one option so we calibrate your preparation timeline accurately.
                  </p>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {yearOptions.map((yr) => {
                    const active = draft.yearOrSemester === yr;
                    return (
                      <button
                        key={yr}
                        type="button"
                        onClick={() =>
                          onDraftChange({ ...draft, yearOrSemester: yr })
                        }
                        className={`rounded-xl border p-4 text-left font-medium text-sm transition-colors cursor-pointer ${
                          active
                            ? "border-[#0F5E59] bg-[#EBF4F3] text-[#0F5E59]"
                            : "border-[#E4DFD5] bg-white text-[#1C1917] hover:bg-[#FAF8F5]"
                        }`}
                      >
                        {yr}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* STEP 4: Interests (chips/cards start unselected) */}
            {step === 4 && (
              <motion.div
                key="q4"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="space-y-5"
              >
                <div className="space-y-1">
                  <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
                    What kind of work naturally draws your curiosity?
                  </h2>
                  <p className="text-sm text-[#57534E]">
                    Pick one or more areas that genuinely interest you.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {INTEREST_CARDS.map((card) => {
                    const active = draft.interests.includes(card.id);
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => toggleInterest(card.id)}
                        className={`rounded-xl border p-4 text-left flex items-start gap-3 transition-colors cursor-pointer ${
                          active
                            ? "border-[#0F5E59] bg-[#EBF4F3]"
                            : "border-[#E4DFD5] bg-white hover:bg-[#FAF8F5]"
                        }`}
                      >
                        <div className="mt-0.5 rounded-lg border border-[#E4DFD5] bg-[#FAF8F5] p-2">
                          <InterestIcon icon={card.icon} />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-[#1C1917]">
                            {card.label}
                          </p>
                          <p className="text-xs text-[#57534E] mt-0.5">
                            {card.desc}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* STEP 5: Strengths (chips start unselected) */}
            {step === 5 && (
              <motion.div
                key="q5"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="space-y-5"
              >
                <div className="space-y-1">
                  <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
                    What are your strongest personal habits or abilities?
                  </h2>
                  <p className="text-sm text-[#57534E]">
                    Select one or more strengths you feel confident leaning on.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {STRENGTH_OPTIONS.map((str) => {
                    const active = draft.strengths.includes(str);
                    return (
                      <button
                        key={str}
                        type="button"
                        onClick={() => toggleStrength(str)}
                        className={`rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                          active
                            ? "border-[#0F5E59] bg-[#0F5E59] text-white"
                            : "border-[#E4DFD5] bg-white text-[#1C1917] hover:bg-[#FAF8F5]"
                        }`}
                      >
                        {str}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* STEP 6: Goal Type (radio cards start unselected) */}
            {step === 6 && (
              <motion.div
                key="q6"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="space-y-5"
              >
                <div className="space-y-1">
                  <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
                    What matters most in your next career step?
                  </h2>
                  <p className="text-sm text-[#57534E]">
                    Select one primary priority.
                  </p>
                </div>

                <div className="grid gap-2.5 sm:grid-cols-2">
                  {GOAL_TYPES.map((g) => {
                    const active = draft.goalType === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() =>
                          onDraftChange({ ...draft, goalType: g.id })
                        }
                        className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                          active
                            ? "border-[#0F5E59] bg-[#EBF4F3]"
                            : "border-[#E4DFD5] bg-white hover:bg-[#FAF8F5]"
                        }`}
                      >
                        <p className="text-sm font-semibold text-[#1C1917]">
                          {g.id}
                        </p>
                        <p className="text-xs text-[#57534E] mt-1">{g.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* STEP 7: Quick Skill Check (target dropdown starts on placeholder, sliders start as "Not rated") */}
            {step === 7 && (
              <motion.div
                key="q7"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="space-y-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
                      {copy.skillCheckHeading}
                    </h2>
                    <p className="text-sm text-[#57534E]">
                      Choose a target path, then rate each skill (1–5) or take an optional 3-minute quiz. Untouched skills stay &ldquo;Not rated&rdquo;.
                    </p>
                  </div>

                  {selectedPathId && pathSkills.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setQuizOpen(true)}
                      className="shrink-0"
                    >
                      <ClipboardCheck className="h-4 w-4" />
                      {copy.takeQuizBtn}
                    </Button>
                  )}
                </div>

                {/* Target Path Dropdown starting on disabled placeholder */}
                <div className="rounded-xl border border-[#E4DFD5] bg-[#FAF8F5] p-3.5 space-y-1.5">
                  <label
                    htmlFor="skill-check-path"
                    className="text-xs font-medium text-[#57534E] block"
                  >
                    Target Career Path for {selectedCourse?.name}
                  </label>
                  <select
                    id="skill-check-path"
                    value={selectedPathId}
                    onChange={(e) => onChangePath(e.target.value)}
                    className="w-full rounded-lg border border-[#E4DFD5] bg-white px-3 py-2 text-sm text-[#1C1917] focus:border-[#0F5E59] focus:outline-none"
                  >
                    <option value="" disabled>
                      Select your target path
                    </option>
                    {(selectedCourse?.careerPaths ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 5-6 Required Skills — sliders start untouched ("Not rated") */}
                {selectedPathId && (
                  <div className="space-y-3">
                    {pathSkills.map((skill) => {
                      const entry = skillAssessments[skill];
                      const isTouched = Boolean(touchedSliders[skill]);
                      const hasQuiz = typeof entry?.quizScore === "number";
                      const metrics = computeSkillMetrics(
                        skill,
                        skillAssessments
                      );

                      return (
                        <div
                          key={skill}
                          className="rounded-xl border border-[#E4DFD5] bg-white p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-sm font-semibold text-[#1C1917]">
                                {skill}
                              </p>
                              <p className="text-xs text-[#57534E]">
                                {isTouched || hasQuiz
                                  ? `${metrics.sourceLabel}: ${metrics.current}% (${metrics.detailLabel})`
                                  : "Not rated — move slider or tap 1–5"}
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              {hasQuiz && (
                                <Badge variant="default">
                                  Quiz: {Math.round(entry!.quizScore!)}%
                                </Badge>
                              )}
                              {(isTouched || hasQuiz) && (
                                <button
                                  type="button"
                                  onClick={() => onClearSkillAssessment(skill)}
                                  className="text-[11px] text-[#57534E] hover:text-[#1C1917] underline cursor-pointer"
                                >
                                  Clear
                                </button>
                              )}
                            </div>
                          </div>

                          <input
                            type="range"
                            min={1}
                            max={5}
                            step={1}
                            value={isTouched ? entry?.selfRating ?? 1 : 1}
                            aria-label={`Rate ${skill} from 1 to 5`}
                            onChange={(e) =>
                              onRateSkillSlider(skill, Number(e.target.value))
                            }
                            className={`w-full accent-[#0F5E59] cursor-pointer ${
                              isTouched ? "opacity-100" : "opacity-50"
                            }`}
                          />

                          {/* Direct 1-5 buttons so Level 1 is also tap-selectable & marks touched */}
                          <div className="grid grid-cols-5 gap-1.5">
                            {[1, 2, 3, 4, 5].map((lvl) => (
                              <button
                                key={lvl}
                                type="button"
                                onClick={() => onRateSkillSlider(skill, lvl)}
                                className={`rounded border py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                                  isTouched && entry?.selfRating === lvl
                                    ? "border-[#0F5E59] bg-[#0F5E59] text-white"
                                    : "border-[#E4DFD5] bg-[#FAF8F5] text-[#57534E] hover:bg-[#F3EFE8]"
                                }`}
                              >
                                {lvl}
                              </button>
                            ))}
                          </div>

                          <div className="flex justify-between text-[11px] text-[#57534E]">
                            <span>1: {SKILL_LEVEL_DESCRIPTIONS[1]}</span>
                            <span className="hidden sm:inline">
                              3: {SKILL_LEVEL_DESCRIPTIONS[3]}
                            </span>
                            <span>5: {SKILL_LEVEL_DESCRIPTIONS[5]}</span>
                          </div>
                        </div>
                      );
                    })}

                    <label className="flex items-center gap-2.5 text-xs text-[#57534E] pt-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={deferSkillCheck}
                        onChange={(e) => setDeferSkillCheck(e.target.checked)}
                        className="h-4 w-4 accent-[#0F5E59] rounded"
                      />
                      <span>
                        Skip remaining unrated skills for now (they will show as &ldquo;Not assessed yet&rdquo; until I assess them)
                      </span>
                    </label>
                  </div>
                )}
              </motion.div>
            )}

            {/* STEP 8: City Tier & Relocation (unselected initially) */}
            {step === 8 && (
              <motion.div
                key="q8"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="space-y-6"
              >
                <div className="space-y-1">
                  <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
                    Where are you based, and are you open to relocating?
                  </h2>
                  <p className="text-sm text-[#57534E]">
                    Helps account for local opportunities vs metro/national hiring hubs.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {(
                    [
                      {
                        tier: "Metro / Tier 1",
                        sub: "Delhi NCR, Mumbai, Bengaluru, Hyderabad, Pune, Chennai, Kolkata",
                      },
                      {
                        tier: "Tier 2 City",
                        sub: "Jaipur, Indore, Lucknow, Kochi, Chandigarh, Nagpur, etc.",
                      },
                      {
                        tier: "Tier 3 / Town",
                        sub: "District towns & regional university campuses",
                      },
                    ] as const
                  ).map((c) => (
                    <button
                      key={c.tier}
                      type="button"
                      onClick={() =>
                        onDraftChange({ ...draft, cityTier: c.tier })
                      }
                      className={`rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                        draft.cityTier === c.tier
                          ? "border-[#0F5E59] bg-[#EBF4F3]"
                          : "border-[#E4DFD5] bg-white hover:bg-[#FAF8F5]"
                      }`}
                    >
                      <p className="text-sm font-semibold text-[#1C1917] flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#0F5E59]" />
                        {c.tier}
                      </p>
                      <p className="text-xs text-[#57534E] mt-1">{c.sub}</p>
                    </button>
                  ))}
                </div>

                <div className="space-y-2">
                  <span className="text-sm font-medium text-[#1C1917] block">
                    Are you willing to relocate for study or your first job?
                  </span>
                  <div className="grid grid-cols-2 gap-3 max-w-md">
                    {[
                      { val: true, label: "Yes, open to relocating" },
                      { val: false, label: "Prefer nearby / remote" },
                    ].map((opt) => (
                      <button
                        key={String(opt.val)}
                        type="button"
                        onClick={() =>
                          onDraftChange({
                            ...draft,
                            willingToRelocate: opt.val,
                          })
                        }
                        className={`rounded-xl border px-4 py-3 text-sm font-medium transition-colors cursor-pointer ${
                          draft.willingToRelocate === opt.val
                            ? "border-[#0F5E59] bg-[#EBF4F3] text-[#0F5E59]"
                            : "border-[#E4DFD5] bg-white text-[#1C1917]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {/* STEP 9: Review & Confirm Screen with Edit links */}
            {step === 9 && (
              <motion.div
                key="q9"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18 }}
                className="space-y-5"
              >
                <div className="space-y-1">
                  <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
                    {copy.reviewHeading}
                  </h2>
                  <p className="text-sm text-[#57534E]">
                    Confirm your answers below or edit any step before generating your personalized guidance.
                  </p>
                </div>

                <div className="divide-y divide-[#ECE7DE] rounded-xl border border-[#E4DFD5] bg-[#FAF8F5]">
                  {[
                    {
                      label: "Name & Stream",
                      value: draft.isUnsure
                        ? `${draft.name} · Not sure yet (Discover courses)`
                        : `${draft.name} · ${selectedStream?.name ?? "—"}`,
                      editStep: 1,
                    },
                    ...(!draft.isUnsure
                      ? [
                          {
                            label: "Course",
                            value: selectedCourse?.name ?? "—",
                            editStep: 2,
                          },
                        ]
                      : []),
                    {
                      label: "Current Year / Stage",
                      value: draft.yearOrSemester || "—",
                      editStep: 3,
                    },
                    {
                      label: "Interests",
                      value: draft.interests.join(", ") || "—",
                      editStep: 4,
                    },
                    {
                      label: "Strengths",
                      value: draft.strengths.join(", ") || "—",
                      editStep: 5,
                    },
                    {
                      label: "Primary Goal",
                      value: draft.goalType ?? "—",
                      editStep: 6,
                    },
                    ...(!draft.isUnsure
                      ? [
                          {
                            label: "Target Path & Skill Check",
                            value: activePath
                              ? `${activePath.title} (${
                                  pathSkills.filter(
                                    (sk) =>
                                      computeSkillMetrics(sk, skillAssessments)
                                        .current !== null
                                  ).length
                                }/${pathSkills.length} skills assessed)`
                              : "—",
                            editStep: 7,
                          },
                        ]
                      : []),
                    {
                      label: "Location & Relocation",
                      value: `${draft.cityTier ?? "—"} · ${
                        draft.willingToRelocate === null
                          ? "—"
                          : draft.willingToRelocate
                            ? "Open to relocating"
                            : "Prefer nearby / remote"
                      }`,
                      editStep: 8,
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-start justify-between gap-4 px-4 py-3 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="font-semibold text-[#57534E]">
                          {row.label}
                        </p>
                        <p className="text-sm font-medium text-[#1C1917]">
                          {row.value}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStep(row.editStep)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0F5E59] hover:underline shrink-0 cursor-pointer"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        {copy.editLabel}
                      </button>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Validation Helper + Navigation Footer */}
          <div className="mt-8 pt-5 border-t border-[#E4DFD5] space-y-3">
            {!currentValid && (
              <p className="text-xs text-[#92400E] bg-[#FEF3C7]/60 border border-[#B45309]/20 rounded-lg px-3 py-2">
                {currentHelper}
              </p>
            )}

            <div className="flex items-center justify-between gap-3">
              <Button
                variant="secondary"
                onClick={handleBack}
                disabled={step === 1}
              >
                <ArrowLeft className="h-4 w-4" />
                {copy.back}
              </Button>

              {step < TOTAL_STEPS ? (
                <Button onClick={handleNext} disabled={!currentValid}>
                  {copy.next}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  onClick={handleConfirm}
                  disabled={!currentValid || isDiscovering}
                >
                  {isDiscovering ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Matching courses...
                    </>
                  ) : draft.isUnsure ? (
                    <>
                      {copy.suggestCourses}
                      <ArrowRight className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      {copy.submitProfile}
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* "Not sure yet" Discovery Results */}
      {isDiscovering && (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <div className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        </div>
      )}

      {!isDiscovering && draft.isUnsure && discoveryResult && (
        <div className="space-y-4">
          <Card className="border-[#0F5E59]/30 bg-[#EBF4F3]/40">
            <CardContent className="p-4 flex items-start gap-3">
              <Info className="h-4 w-4 text-[#0F5E59] mt-0.5 shrink-0" />
              <div className="text-xs text-[#1C1917] space-y-1">
                <p className="font-semibold">{copy.whySeeingThis}</p>
                <p className="text-[#57534E] leading-relaxed">
                  {discoveryResult.whyAmISeeingThis}
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4 md:grid-cols-3">
            {discoveryResult.suggestions.map((sug) => (
              <Card key={sug.courseId} className="flex flex-col justify-between">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="default">{sug.fitPercentage}% Fit</Badge>
                  </div>
                  <CardTitle className="text-base mt-2">
                    {sug.courseName}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4 flex-1 flex flex-col justify-between">
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-[#0F5E59]">
                      Suggested Path: {sug.recommendedPathTitle}
                    </p>
                    <p className="text-xs text-[#57534E] leading-relaxed">
                      {sug.reason}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={() => {
                      onDraftChange({
                        ...draft,
                        isUnsure: false,
                        streamId: sug.streamId,
                        courseId: sug.courseId,
                      });
                      onChangePath(sug.recommendedPathId);
                      onConfirmProfile(sug.courseId);
                    }}
                  >
                    Open Career Map
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Optional 3-Minute Quiz Modal */}
      {validatedForQuiz && activePath && (
        <SkillQuizModal
          open={quizOpen}
          onClose={() => setQuizOpen(false)}
          profile={validatedForQuiz}
          pathId={activePath.id}
          skills={pathSkills}
          existingAssessments={skillAssessments}
          onSaveAssessments={onUpdateSkillAssessments}
        />
      )}
    </div>
  );
}
