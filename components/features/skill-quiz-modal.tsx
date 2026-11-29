"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, ClipboardCheck, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  computeSkillMetrics,
  SKILL_LEVEL_DESCRIPTIONS,
} from "@/lib/skills";
import type {
  SkillAssessmentsMap,
  SkillQuizResponse,
  StudentProfile,
} from "@/lib/schemas";

interface SkillQuizModalProps {
  open: boolean;
  onClose: () => void;
  profile: StudentProfile;
  pathId: string;
  skills: string[];
  existingAssessments: SkillAssessmentsMap;
  onSaveAssessments: (updates: SkillAssessmentsMap) => void;
}

interface QuizSummaryState {
  totalCorrect: number;
  totalQuestions: number;
  overallPct: number;
  perSkill: Record<string, { correct: number; total: number; scorePct: number }>;
}

export function SkillQuizModal({
  open,
  onClose,
  profile,
  pathId,
  skills,
  existingAssessments,
  onSaveAssessments,
}: SkillQuizModalProps) {
  const [quizData, setQuizData] = useState<SkillQuizResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [quizSummary, setQuizSummary] = useState<QuizSummaryState | null>(null);

  // Never pre-fill a slider value: start untouched as null ("Not rated")
  const [quickSelfRating, setQuickSelfRating] = useState<number | null>(null);
  const [selfSliderTouched, setSelfSliderTouched] = useState(false);

  const profileRef = useRef(profile);
  const skillsRef = useRef(skills);
  useEffect(() => {
    profileRef.current = profile;
    skillsRef.current = skills;
  });

  const skillsKey = skills.join("|");

  useEffect(() => {
    if (!open || skillsRef.current.length === 0) return;

    let cancelled = false;
    const loadQuiz = async () => {
      setIsLoading(true);
      setSubmitted(false);
      setQuizSummary(null);
      setAnswers({});
      setQuizData(null);
      setQuickSelfRating(null);
      setSelfSliderTouched(false);

      try {
        const res = await fetch("/api/skill-quiz", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            profile: profileRef.current,
            pathId,
            skills: skillsRef.current,
          }),
        });
        const json = (await res.json()) as SkillQuizResponse;
        if (!cancelled && res.ok && json.questions) {
          setQuizData(json);
        }
      } catch {
        // Fallback handled server-side
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void loadQuiz();
    return () => {
      cancelled = true;
    };
  }, [open, pathId, skillsKey]);

  if (!open) return null;

  const questions = quizData?.questions ?? [];
  const allAnswered =
    questions.length > 0 && questions.every((q) => answers[q.id] !== undefined);

  const handleSubmitQuiz = () => {
    const bySkill = new Map<string, { correct: number; total: number }>();
    for (const sk of skills) {
      bySkill.set(sk, { correct: 0, total: 0 });
    }

    let totalCorrect = 0;
    let totalQuestions = 0;

    for (const q of questions) {
      const canonicalSkill =
        skills.find(
          (sk) => sk.trim().toLowerCase() === q.skill.trim().toLowerCase()
        ) ?? q.skill;
      const bucket = bySkill.get(canonicalSkill) ?? { correct: 0, total: 0 };
      bucket.total += 1;
      totalQuestions += 1;
      if (answers[q.id] === q.correctIndex) {
        bucket.correct += 1;
        totalCorrect += 1;
      }
      bySkill.set(canonicalSkill, bucket);
    }

    const updates: SkillAssessmentsMap = {};
    const perSkill: QuizSummaryState["perSkill"] = {};
    for (const [sk, stats] of bySkill.entries()) {
      const rawPct =
        stats.total > 0 ? (stats.correct / stats.total) * 100 : 0;
      const scorePct = Number.isFinite(rawPct) ? Math.round(rawPct) : 0;
      perSkill[sk] = {
        correct: stats.correct,
        total: stats.total,
        scorePct,
      };
      const prev = existingAssessments[sk] ?? {};
      updates[sk] = {
        ...prev,
        quizScore: scorePct,
      };
    }

    const rawOverall =
      totalQuestions > 0 ? (totalCorrect / totalQuestions) * 100 : 0;
    const overallPct = Number.isFinite(rawOverall)
      ? Math.round(rawOverall)
      : 0;

    setQuizSummary({
      totalCorrect,
      totalQuestions,
      overallPct,
      perSkill,
    });
    onSaveAssessments(updates);
    setSubmitted(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="skill-quiz-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/40 p-4 overflow-y-auto"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[#E4DFD5] bg-[#FAF8F5] shadow-xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E4DFD5] bg-white px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ClipboardCheck className="h-5 w-5 text-[#0F5E59]" />
            <div>
              <h3
                id="skill-quiz-title"
                className="font-heading text-lg font-semibold text-[#1C1917]"
              >
                {skills.length === 1
                  ? `Quick Skill Check: ${skills[0]}`
                  : "3-Minute Skill Check Quiz"}
              </h3>
              <p className="text-xs text-[#57534E]">
                3 multiple-choice questions per skill · Blended 70% quiz + 30% self-rating when both exist
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Close quiz"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Quick 1-5 Self-Rating option (starts unrated, never pre-selected) */}
          {skills.length === 1 && !submitted && (
            <div className="rounded-xl border border-[#E4DFD5] bg-white p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#1C1917]">
                  Option A: Quick Self-Rating (1–5)
                </p>
                <span className="text-xs font-medium text-[#0F5E59]">
                  {selfSliderTouched && quickSelfRating !== null
                    ? `${quickSelfRating}/5 · ${SKILL_LEVEL_DESCRIPTIONS[quickSelfRating]}`
                    : "Not rated"}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                value={quickSelfRating ?? 1}
                aria-label={`Self-rate ${skills[0]}`}
                onChange={(e) => {
                  setSelfSliderTouched(true);
                  setQuickSelfRating(Number(e.target.value));
                }}
                className={`w-full accent-[#0F5E59] cursor-pointer ${
                  selfSliderTouched ? "opacity-100" : "opacity-55"
                }`}
              />
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      setSelfSliderTouched(true);
                      setQuickSelfRating(lvl);
                    }}
                    className={`rounded border py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      selfSliderTouched && quickSelfRating === lvl
                        ? "border-[#0F5E59] bg-[#0F5E59] text-white"
                        : "border-[#E4DFD5] bg-[#FAF8F5] text-[#57534E] hover:bg-[#F3EFE8]"
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-[11px] text-[#57534E]">
                  {selfSliderTouched
                    ? "Ready to save rating"
                    : "Tap a number or move slider to rate"}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!selfSliderTouched || quickSelfRating === null}
                  onClick={() => {
                    if (quickSelfRating === null) return;
                    onSaveAssessments({
                      [skills[0]]: {
                        ...existingAssessments[skills[0]],
                        selfRating: quickSelfRating,
                      },
                    });
                    onClose();
                  }}
                >
                  Save Self-Rating
                </Button>
              </div>
            </div>
          )}

          {isLoading ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs text-[#57534E]">
                <Loader2 className="h-4 w-4 animate-spin text-[#0F5E59]" />
                Preparing diagnostic questions...
              </div>
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
          ) : (
            <div className="space-y-4">
              {questions.map((q, idx) => {
                const chosen = answers[q.id];
                return (
                  <div
                    key={q.id}
                    className="rounded-xl border border-[#E4DFD5] bg-white p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="neutral">{q.skill}</Badge>
                      <span className="text-xs text-[#57534E]">
                        Q{idx + 1} of {questions.length}
                      </span>
                    </div>

                    <p className="text-sm font-medium text-[#1C1917] leading-relaxed">
                      {q.question}
                    </p>

                    <div className="space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const isSelected = chosen === optIdx;
                        const isCorrect = q.correctIndex === optIdx;
                        let style =
                          "border-[#E4DFD5] bg-[#FAF8F5] text-[#1C1917] hover:bg-[#F3EFE8]";

                        if (submitted) {
                          if (isCorrect) {
                            style =
                              "border-[#0F5E59] bg-[#EBF4F3] text-[#0F5E59] font-medium";
                          } else if (isSelected && !isCorrect) {
                            style =
                              "border-[#B91C1C]/40 bg-[#FEF2F2] text-[#991B1B]";
                          }
                        } else if (isSelected) {
                          style =
                            "border-[#0F5E59] bg-[#EBF4F3] text-[#0F5E59] font-medium";
                        }

                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={submitted}
                            onClick={() =>
                              setAnswers((prev) => ({
                                ...prev,
                                [q.id]: optIdx,
                              }))
                            }
                            className={`w-full rounded-lg border px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer disabled:cursor-default ${style}`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>

                    {submitted && (
                      <p className="text-xs text-[#57534E] bg-[#FAF8F5] border border-[#ECE7DE] rounded-lg px-3 py-2">
                        <strong className="text-[#1C1917]">Explanation: </strong>
                        {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {submitted && (
            <div className="rounded-xl border border-[#0F5E59]/35 bg-[#EBF4F3] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-[#0F5E59]">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" />
                  Quiz Scores Saved
                </span>
                {quizSummary && (
                  <span>
                    Overall Score: {quizSummary.totalCorrect} of{" "}
                    {quizSummary.totalQuestions} ({quizSummary.overallPct}%)
                  </span>
                )}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {skills.map((sk) => {
                  const raw = quizSummary?.perSkill[sk];
                  const mergedAssessment = raw
                    ? {
                        ...existingAssessments,
                        [sk]: {
                          ...existingAssessments[sk],
                          quizScore: raw.scorePct,
                        },
                      }
                    : existingAssessments;
                  const metrics = computeSkillMetrics(sk, mergedAssessment);
                  return (
                    <div
                      key={sk}
                      className="rounded-lg border border-[#0F5E59]/20 bg-white px-3 py-2 text-xs space-y-0.5"
                    >
                      <p className="font-semibold text-[#1C1917]">
                        {sk}
                        {raw ? `: ${raw.correct} of ${raw.total}` : ""}
                      </p>
                      <p className="text-[#0F5E59] font-medium">
                        {metrics.current !== null ? `${metrics.current}%` : "—"} ·{" "}
                        {metrics.detailLabel}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-[#E4DFD5] bg-white px-5 py-3.5 flex items-center justify-between gap-3">
          <span className="text-xs text-[#57534E]">
            {Object.keys(answers).length}/{questions.length} answered
          </span>
          {!submitted ? (
            <Button
              onClick={handleSubmitQuiz}
              disabled={isLoading || !allAnswered}
            >
              Score My Skills
            </Button>
          ) : (
            <Button onClick={onClose}>Done & Apply to Skill Gap</Button>
          )}
        </div>
      </div>
    </div>
  );
}
