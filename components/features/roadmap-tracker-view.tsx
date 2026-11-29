"use client";

import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Globe,
  GripVertical,
  Info,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { SkillQuizModal } from "@/components/features/skill-quiz-modal";
import { getCourseById } from "@/lib/rag";
import {
  computeSkillMetrics,
  computeUnifiedReadiness,
} from "@/lib/skills";
import { UI_COPY, type Locale } from "@/lib/i18n";
import type {
  KanbanStatus,
  RoadmapPlanResponse,
  SkillAssessmentsMap,
  StudentProfile,
} from "@/lib/schemas";

interface RoadmapTrackerViewProps {
  locale: Locale;
  profile: StudentProfile | null;
  selectedPathId: string;
  onChangePath: (pathId: string) => void;
  roadmap: RoadmapPlanResponse | null;
  isLoading: boolean;
  onGenerateRoadmap: (pathId?: string) => Promise<void>;
  taskStatuses: Record<string, KanbanStatus>;
  onUpdateTaskStatus: (taskId: string, nextStatus: KanbanStatus) => void;
  skillAssessments: SkillAssessmentsMap;
  onUpdateSkillAssessments: (updates: SkillAssessmentsMap) => void;
  onGoToProfile: () => void;
}

type TaskItem = RoadmapPlanResponse["tasks"][number];

function DraggableTaskCard({
  task,
  status,
  onMove,
}: {
  task: TaskItem;
  status: KanbanStatus;
  onMove: (taskId: string, nextStatus: KanbanStatus) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: task.id,
    });

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
      }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-lg border border-[#E4DFD5] bg-white p-3.5 shadow-xs space-y-2 transition-opacity ${
        isDragging ? "opacity-40" : "opacity-100"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          {...listeners}
          {...attributes}
          aria-label={`Drag task: ${task.title}`}
          className="mt-0.5 text-[#78716C] hover:text-[#1C1917] cursor-grab active:cursor-grabbing shrink-0"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        <p className="flex-1 text-xs font-medium text-[#1C1917] leading-relaxed">
          {task.title}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#57534E] pl-6">
        <span className="rounded bg-[#FAF8F5] border border-[#E4DFD5] px-1.5 py-0.5">
          {task.stageLabel}
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {task.estimatedHours}h
        </span>
      </div>

      <p className="pl-6 text-[11px] text-[#0F5E59] flex items-center gap-1">
        <Search className="h-3 w-3 shrink-0" />
        <span className="truncate">{task.resourceSearchTip}</span>
      </p>

      {/* Accessible move controls for keyboard/mobile */}
      <div className="pl-6 pt-1 flex items-center justify-between border-t border-[#F3EFE8]">
        <button
          type="button"
          disabled={status === "todo"}
          onClick={() =>
            onMove(task.id, status === "done" ? "doing" : "todo")
          }
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#57534E] hover:text-[#1C1917] disabled:opacity-30 cursor-pointer"
        >
          <ArrowLeft className="h-3 w-3" />
          Move Left
        </button>
        <button
          type="button"
          disabled={status === "done"}
          onClick={() =>
            onMove(task.id, status === "todo" ? "doing" : "done")
          }
          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F5E59] hover:underline disabled:opacity-30 cursor-pointer"
        >
          Move Right
          <ArrowRight className="h-3 w-3" />
        </button>
      </div>
    </div>
  );
}

function DroppableColumn({
  id,
  title,
  count,
  children,
}: {
  id: KanbanStatus;
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  const { isOver, setNodeRef } = useDroppable({ id });

  return (
    <div
      ref={setNodeRef}
      className={`rounded-xl border p-3.5 min-h-[280px] flex flex-col gap-3 transition-colors ${
        isOver
          ? "border-[#0F5E59] bg-[#EBF4F3]/60"
          : "border-[#E4DFD5] bg-[#FAF8F5]"
      }`}
    >
      <div className="flex items-center justify-between pb-2 border-b border-[#E4DFD5]">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-[#1C1917]">
          {title}
        </h4>
        <Badge variant="neutral">{count}</Badge>
      </div>
      <div className="space-y-2.5 flex-1">{children}</div>
    </div>
  );
}

export function RoadmapTrackerView({
  locale,
  profile,
  selectedPathId,
  onChangePath,
  roadmap,
  isLoading,
  onGenerateRoadmap,
  taskStatuses,
  onUpdateTaskStatus,
  skillAssessments,
  onUpdateSkillAssessments,
  onGoToProfile,
}: RoadmapTrackerViewProps) {
  const copy = UI_COPY[locale];
  const course = profile ? getCourseById(profile.courseId) : null;
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [quizSkills, setQuizSkills] = useState<string[] | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  const tasks = roadmap?.tasks ?? [];
  const totalTasks = tasks.length;
  const skillGaps = roadmap?.skillGaps ?? [];

  const { readinessPct, doneCount, doingCount, assessedCount } =
    computeUnifiedReadiness(tasks, taskStatuses, skillGaps);

  if (!profile || !course) {
    return (
      <Card className="mx-auto max-w-xl p-8 text-center space-y-4">
        <Badge variant="neutral" className="mx-auto">
          {copy.notProvidedLabel}
        </Badge>
        <div className="space-y-1.5">
          <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
            Complete your Guided Profile first
          </h2>
          <p className="text-sm text-[#57534E]">
            Your course, goals, and skill check have not been provided yet. Complete the Guided Profile before generating your roadmap.
          </p>
        </div>
        <Button onClick={onGoToProfile}>
          Go to Guided Profile
          <ArrowRight className="h-4 w-4" />
        </Button>
      </Card>
    );
  }

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragId(null);
    const { active, over } = event;
    if (!over) return;
    const targetCol = String(over.id) as KanbanStatus;
    if (targetCol === "todo" || targetCol === "doing" || targetCol === "done") {
      onUpdateTaskStatus(String(active.id), targetCol);
    }
  };

  const activeTask = tasks.find((t) => t.id === activeDragId) ?? null;

  return (
    <div className="space-y-6">
      {/* Header + Path Switcher */}
      <Card>
        <CardContent className="p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-[#0F5E59]">
              {course.name} · {profile.yearOrSemester}
            </p>
            <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
              Personalized Roadmap & Progress Tracker
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label htmlFor="roadmap-path-select" className="sr-only">
              Target Career Path
            </label>
            <select
              id="roadmap-path-select"
              value={selectedPathId}
              onChange={(e) => {
                const nextId = e.target.value;
                onChangePath(nextId);
                void onGenerateRoadmap(nextId);
              }}
              className="rounded-lg border border-[#E4DFD5] bg-[#FAF8F5] px-3 py-2 text-sm text-[#1C1917] focus:border-[#0F5E59] focus:outline-none max-w-xs"
            >
              <option value="" disabled>
                Select your target path
              </option>
              {course.careerPaths.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>

            <Button
              size="sm"
              onClick={() => void onGenerateRoadmap()}
              disabled={isLoading || !selectedPathId}
            >
              {isLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" />
                  {roadmap ? "Refresh Plan" : "Generate Plan"}
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {isLoading && (
        <div className="space-y-4">
          <Skeleton className="h-28 w-full" />
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-64 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
          <Skeleton className="h-72 w-full" />
        </div>
      )}

      {!isLoading && !roadmap && (
        <Card className="p-10 text-center space-y-4">
          <Calendar className="h-9 w-9 text-[#0F5E59] mx-auto" />
          <div className="space-y-1">
            <h3 className="font-heading text-xl font-semibold text-[#1C1917]">
              Generate your step-by-step preparation plan
            </h3>
            <p className="text-sm text-[#57534E] max-w-md mx-auto">
              Includes grounded exam dates and eligibility, honest user-assessed skill-gap bars, milestones, and a drag-and-drop task tracker.
            </p>
          </div>
          <Button onClick={() => void onGenerateRoadmap()}>
            Generate Roadmap
          </Button>
        </Card>
      )}

      {!isLoading && roadmap && (
        <div className="space-y-6">
          {/* Readiness Bar + Weekly Summary */}
          <div className="grid gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-[#57534E]">
                      {copy.readinessLabel}
                    </p>
                    <h3 className="font-heading text-xl font-semibold text-[#1C1917]">
                      {roadmap.pathTitle}
                    </h3>
                  </div>
                  <span className="font-heading text-3xl font-semibold text-[#0F5E59]">
                    {readinessPct}%
                  </span>
                </div>

                <Progress value={readinessPct} />

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#57534E]">
                  <span>
                    {doneCount}/{totalTasks} tasks done ({doingCount} doing) ·{" "}
                    {assessedCount}/{skillGaps.length} skills assessed
                  </span>
                  <Badge
                    variant={roadmap.groundingActive ? "default" : "neutral"}
                  >
                    {roadmap.groundingActive
                      ? "Search Grounded Dates"
                      : "Curated India Benchmark"}
                  </Badge>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5 bg-[#FAF8F5]">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{copy.weeklySummaryTitle}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs leading-relaxed text-[#44403C]">
                  {roadmap.weeklySummary}
                </p>
                <div className="rounded-lg border border-[#E4DFD5] bg-white p-3 text-xs text-[#57534E]">
                  <strong className="text-[#1C1917]">Exam & Eligibility Note: </strong>
                  {roadmap.examDatesAndEligibility}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Why am I seeing this + Grounding Sources */}
          <Card className="border-[#0F5E59]/25 bg-[#EBF4F3]/40">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <Info className="h-4 w-4 text-[#0F5E59] mt-0.5 shrink-0" />
                <div className="text-xs space-y-0.5">
                  <p className="font-semibold text-[#1C1917]">
                    {copy.whySeeingThis}
                  </p>
                  <p className="text-[#57534E] leading-relaxed">
                    {roadmap.whyAmISeeingThis}
                  </p>
                </div>
              </div>

              {roadmap.groundingSources.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#0F5E59]/15">
                  <span className="text-[11px] font-medium text-[#57534E] inline-flex items-center gap-1">
                    <Globe className="h-3.5 w-3.5 text-[#0F5E59]" />
                    {copy.sourcesTitle}:
                  </span>
                  {roadmap.groundingSources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-[#E4DFD5] bg-white px-2 py-0.5 text-[11px] text-[#0F5E59] hover:underline"
                    >
                      <span className="max-w-[200px] truncate">{src.title}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Skill-Gap Horizontal Bars + Yearly/Monthly/Weekly Stages */}
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Honest User-Sourced Skill-Gap Bars */}
            <Card className="lg:col-span-6">
              <CardHeader className="pb-3 border-b border-[#ECE7DE]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg">{copy.skillGapTitle}</CardTitle>
                    <p className="text-xs text-[#57534E]">
                      Values come strictly from your self-ratings or quiz scores — never estimated.
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setQuizSkills(skillGaps.map((s) => s.skill))
                    }
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" />
                    {copy.takeQuizBtn}
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="p-5 space-y-4">
                {skillGaps.map((sg) => {
                  const liveMetrics = computeSkillMetrics(
                    sg.skill,
                    skillAssessments
                  );
                  const currentVal = liveMetrics.current;

                  return (
                    <div
                      key={sg.skill}
                      className={`rounded-lg border p-3.5 space-y-2.5 ${
                        sg.isTopGap
                          ? "border-[#0F5E59]/45 bg-[#EBF4F3]/40"
                          : "border-[#ECE7DE] bg-[#FAF8F5]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1C1917]">
                          {sg.skill}
                        </span>
                        {sg.isTopGap && <Badge variant="default">Top Gap</Badge>}
                      </div>

                      {currentVal === null ? (
                        <div className="rounded-lg border border-dashed border-[#D6CFC3] bg-white px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="text-xs font-medium text-[#57534E]">
                              {copy.notAssessedLabel}
                            </p>
                            <p className="text-[11px] text-[#78716C]">
                              Target needed: {sg.needed}%
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setQuizSkills([sg.skill])}
                          >
                            {copy.assessSkillBtn}
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="w-14 text-[#57534E]">Current</span>
                            <div className="flex-1 h-2 rounded-full bg-[#E4DFD5] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#78716C] transition-all duration-300"
                                style={{ width: `${currentVal}%` }}
                              />
                            </div>
                            <span className="w-9 text-right font-medium text-[#57534E]">
                              {currentVal}%
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[11px]">
                            <span className="w-14 text-[#0F5E59] font-medium">
                              Needed
                            </span>
                            <div className="flex-1 h-2 rounded-full bg-[#E4DFD5] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-[#0F5E59]"
                                style={{ width: `${sg.needed}%` }}
                              />
                            </div>
                            <span className="w-9 text-right font-semibold text-[#0F5E59]">
                              {sg.needed}%
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                            <span className="text-[11px] font-medium text-[#0F5E59]">
                              Source:{" "}
                              {liveMetrics.source === "quiz"
                                ? copy.quizResultLabel
                                : copy.selfRatedLabel}{" "}
                              <span className="text-[#57534E] font-normal">
                                ({liveMetrics.detailLabel})
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => setQuizSkills([sg.skill])}
                              className="text-[11px] font-medium text-[#0F5E59] hover:underline cursor-pointer"
                            >
                              Update / Quiz
                            </button>
                          </div>
                        </div>
                      )}

                      <p className="text-[11px] text-[#57534E] leading-relaxed">
                        {sg.actionNote}
                      </p>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            {/* Yearly -> Monthly -> Weekly Stages + Milestones */}
            <div className="lg:col-span-6 space-y-5">
              <Card>
                <CardHeader className="pb-3 border-b border-[#ECE7DE]">
                  <CardTitle className="text-lg">
                    Yearly → Monthly → Weekly Plan
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-5 space-y-3">
                  {roadmap.stages.map((st) => (
                    <div
                      key={`${st.horizon}-${st.title}`}
                      className="rounded-lg border border-[#E4DFD5] bg-[#FAF8F5] p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant={
                            st.horizon === "Yearly"
                              ? "default"
                              : st.horizon === "Monthly"
                                ? "higher"
                                : "neutral"
                          }
                        >
                          {st.horizon}
                        </Badge>
                        <span className="text-xs font-medium text-[#57534E]">
                          {st.timeframe}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-[#1C1917]">
                        {st.title}
                      </p>
                      <p className="text-xs text-[#44403C] leading-relaxed">
                        {st.focus}
                      </p>
                      <p className="text-[11px] text-[#0F5E59]">
                        {st.examEligibilityNote}
                      </p>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3 border-b border-[#ECE7DE]">
                  <CardTitle className="text-lg">Milestone Timeline</CardTitle>
                </CardHeader>
                <CardContent className="p-5 space-y-3">
                  {roadmap.milestones.map((m, idx) => (
                    <div
                      key={m.title}
                      className="flex items-start gap-3 text-xs"
                    >
                      <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#0F5E59] text-[11px] font-semibold text-[#0F5E59]">
                        {idx + 1}
                      </div>
                      <div className="flex-1 pb-3 border-b border-[#F3EFE8] last:border-b-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-semibold text-[#1C1917]">
                            {m.title}
                          </p>
                          <span className="text-[#0F5E59] font-medium">
                            {m.targetTimeframe}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[#57534E]">{m.criteria}</p>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Drag-and-Drop Board (To do / Doing / Done) */}
          <Card>
            <CardHeader className="pb-3 border-b border-[#ECE7DE]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-lg">
                    Preparation Task Board
                  </CardTitle>
                  <p className="text-xs text-[#57534E]">
                    Drag tasks across columns (or use the Move buttons) to update your readiness percentage.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F5E59]">
                  <CheckCircle2 className="h-4 w-4" />
                  Saved automatically
                </span>
              </div>
            </CardHeader>

            <CardContent className="p-5">
              <DndContext
                sensors={sensors}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
              >
                <div className="grid gap-4 md:grid-cols-3">
                  {(
                    [
                      { id: "todo" as const, title: copy.todoCol },
                      { id: "doing" as const, title: copy.doingCol },
                      { id: "done" as const, title: copy.doneCol },
                    ]
                  ).map((col) => {
                    const colTasks = tasks.filter(
                      (t) => (taskStatuses[t.id] ?? "todo") === col.id
                    );
                    return (
                      <DroppableColumn
                        key={col.id}
                        id={col.id}
                        title={col.title}
                        count={colTasks.length}
                      >
                        {colTasks.length === 0 ? (
                          <div className="rounded-lg border border-dashed border-[#D6CFC3] p-6 text-center text-xs text-[#78716C]">
                            Drop tasks here
                          </div>
                        ) : (
                          colTasks.map((task) => (
                            <DraggableTaskCard
                              key={task.id}
                              task={task}
                              status={col.id}
                              onMove={onUpdateTaskStatus}
                            />
                          ))
                        )}
                      </DroppableColumn>
                    );
                  })}
                </div>

                <DragOverlay>
                  {activeTask ? (
                    <div className="rounded-lg border border-[#0F5E59] bg-white p-3.5 shadow-md text-xs font-medium text-[#1C1917] max-w-xs">
                      {activeTask.title}
                    </div>
                  ) : null}
                </DragOverlay>
              </DndContext>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Assess / 3-Minute Quiz Modal */}
      <SkillQuizModal
        open={quizSkills !== null}
        onClose={() => setQuizSkills(null)}
        profile={profile}
        pathId={selectedPathId}
        skills={quizSkills ?? []}
        existingAssessments={skillAssessments}
        onSaveAssessments={onUpdateSkillAssessments}
      />
    </div>
  );
}
