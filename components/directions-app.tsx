"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  BookOpen,
  Compass,
  GitBranch,
  History,
  Languages,
  ListChecks,
  RotateCcw,
  UserCheck,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { GuidedProfile } from "@/components/features/guided-profile";
import { CareerMapView } from "@/components/features/career-map-view";
import { RoadmapTrackerView } from "@/components/features/roadmap-tracker-view";
import {
  SAMPLE_STUDENTS,
  type SampleStudentPreset,
} from "@/lib/sample-students";
import { getCourseById } from "@/lib/rag";
import {
  getFallbackCareerMapFit,
  getFallbackCourseDiscovery,
  getFallbackRoadmap,
} from "@/lib/fallbacks";
import { applyUserSkillAssessments } from "@/lib/skills";
import { UI_COPY, type Locale } from "@/lib/i18n";
import {
  EMPTY_DRAFT_PROFILE,
  toValidatedProfile,
  type CareerMapFitResponse,
  type CourseDiscoveryResponse,
  type DraftProfile,
  type KanbanStatus,
  type RoadmapPlanResponse,
  type SkillAssessmentsMap,
  type StudentProfile,
} from "@/lib/schemas";

type ActiveTab = "home" | "profile" | "map" | "roadmap";

const STORAGE_KEY = "directions-india-state-v1";

interface PersistedState {
  locale: Locale;
  draft: DraftProfile;
  profileConfirmed: boolean;
  isSampleData: boolean;
  sampleLabel: string;
  skillAssessments: SkillAssessmentsMap;
  touchedSliders: Record<string, boolean>;
  discoveryResult: CourseDiscoveryResponse | null;
  mapFit: CareerMapFitResponse | null;
  selectedPathId: string;
  roadmap: RoadmapPlanResponse | null;
  taskStatuses: Record<string, KanbanStatus>;
}

export function DirectionsApp() {
  const [locale, setLocale] = useState<Locale>("en");
  const [activeTab, setActiveTab] = useState<ActiveTab>("home");
  const [hasChosenPersistenceAction, setHasChosenPersistenceAction] =
    useState(false);
  const [pendingSavedState, setPendingSavedState] =
    useState<PersistedState | null>(null);

  const [draft, setDraft] = useState<DraftProfile>(EMPTY_DRAFT_PROFILE);
  const [profileConfirmed, setProfileConfirmed] = useState(false);
  const [isSampleData, setIsSampleData] = useState(false);
  const [sampleLabel, setSampleLabel] = useState("");

  const [skillAssessments, setSkillAssessments] =
    useState<SkillAssessmentsMap>({});
  const [touchedSliders, setTouchedSliders] = useState<Record<string, boolean>>(
    {}
  );
  const [discoveryResult, setDiscoveryResult] =
    useState<CourseDiscoveryResponse | null>(null);
  const [mapFit, setMapFit] = useState<CareerMapFitResponse | null>(null);
  const [selectedPathId, setSelectedPathId] = useState<string>("");
  const [roadmap, setRoadmap] = useState<RoadmapPlanResponse | null>(null);
  const [taskStatuses, setTaskStatuses] = useState<
    Record<string, KanbanStatus>
  >({});

  const [isDiscovering, setIsDiscovering] = useState(false);
  const [isMapping, setIsMapping] = useState(false);
  const [isRoadmapping, setIsRoadmapping] = useState(false);

  const copy = UI_COPY[locale];

  // Check localStorage on mount WITHOUT silently auto-filling!
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<PersistedState>;
          const hasMeaningfulData = Boolean(
            parsed.draft?.name ||
              parsed.profileConfirmed ||
              parsed.roadmap ||
              Object.keys(parsed.skillAssessments ?? {}).length > 0
          );
          if (hasMeaningfulData && parsed.draft) {
            setPendingSavedState(parsed as PersistedState);
            return;
          }
        }
      } catch {
        // Ignore corrupted localStorage
      }
      setHasChosenPersistenceAction(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Persist to localStorage only after user has interacted / cleared prompt
  useEffect(() => {
    if (!hasChosenPersistenceAction) return;
    const hasAnything =
      draft.name.trim().length > 0 ||
      draft.streamId !== "" ||
      profileConfirmed ||
      Object.keys(skillAssessments).length > 0 ||
      roadmap !== null;
    if (!hasAnything) return;

    try {
      const payload: PersistedState = {
        locale,
        draft,
        profileConfirmed,
        isSampleData,
        sampleLabel,
        skillAssessments,
        touchedSliders,
        discoveryResult,
        mapFit,
        selectedPathId,
        roadmap,
        taskStatuses,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [
    hasChosenPersistenceAction,
    locale,
    draft,
    profileConfirmed,
    isSampleData,
    sampleLabel,
    skillAssessments,
    touchedSliders,
    discoveryResult,
    mapFit,
    selectedPathId,
    roadmap,
    taskStatuses,
  ]);

  const validatedProfile: StudentProfile | null = profileConfirmed
    ? toValidatedProfile(draft)
    : null;

  const handleRestoreSaved = () => {
    if (!pendingSavedState) return;
    if (pendingSavedState.locale) setLocale(pendingSavedState.locale);
    if (pendingSavedState.draft) setDraft(pendingSavedState.draft);
    setProfileConfirmed(Boolean(pendingSavedState.profileConfirmed));
    setIsSampleData(Boolean(pendingSavedState.isSampleData));
    setSampleLabel(pendingSavedState.sampleLabel ?? "");
    setSkillAssessments(pendingSavedState.skillAssessments ?? {});
    setTouchedSliders(pendingSavedState.touchedSliders ?? {});
    setDiscoveryResult(pendingSavedState.discoveryResult ?? null);
    setMapFit(pendingSavedState.mapFit ?? null);
    setSelectedPathId(pendingSavedState.selectedPathId ?? "");
    setRoadmap(pendingSavedState.roadmap ?? null);
    setTaskStatuses(pendingSavedState.taskStatuses ?? {});
    setPendingSavedState(null);
    setHasChosenPersistenceAction(true);

    if (pendingSavedState.roadmap) {
      setActiveTab("roadmap");
    } else if (pendingSavedState.profileConfirmed) {
      setActiveTab("map");
    } else {
      setActiveTab("profile");
    }
  };

  const clearAllData = (targetTab: ActiveTab = "home") => {
    localStorage.removeItem(STORAGE_KEY);
    setPendingSavedState(null);
    setHasChosenPersistenceAction(true);
    setDraft(EMPTY_DRAFT_PROFILE);
    setProfileConfirmed(false);
    setIsSampleData(false);
    setSampleLabel("");
    setSkillAssessments({});
    setTouchedSliders({});
    setDiscoveryResult(null);
    setMapFit(null);
    setSelectedPathId("");
    setRoadmap(null);
    setTaskStatuses({});
    setActiveTab(targetTab);
  };

  const handleRateSkillSlider = (skill: string, rating: number) => {
    setHasChosenPersistenceAction(true);
    setTouchedSliders((prev) => ({ ...prev, [skill]: true }));
    const nextAssessments: SkillAssessmentsMap = {
      ...skillAssessments,
      [skill]: {
        ...skillAssessments[skill],
        selfRating: rating,
      },
    };
    setSkillAssessments(nextAssessments);
    if (roadmap) {
      setRoadmap({
        ...roadmap,
        skillGaps: applyUserSkillAssessments(roadmap.skillGaps, nextAssessments),
      });
    }
  };

  const handleUpdateSkillAssessments = (updates: SkillAssessmentsMap) => {
    setHasChosenPersistenceAction(true);
    const nextAssessments = { ...skillAssessments, ...updates };
    const nextTouched = { ...touchedSliders };
    for (const [k, v] of Object.entries(updates)) {
      if (typeof v.selfRating === "number") {
        nextTouched[k] = true;
      }
    }
    setTouchedSliders(nextTouched);
    setSkillAssessments(nextAssessments);

    if (roadmap) {
      setRoadmap({
        ...roadmap,
        skillGaps: applyUserSkillAssessments(roadmap.skillGaps, nextAssessments),
      });
    }
  };

  const handleClearSkillAssessment = (skillName: string) => {
    const nextAssessments = { ...skillAssessments };
    delete nextAssessments[skillName];
    const nextTouched = { ...touchedSliders };
    delete nextTouched[skillName];
    setTouchedSliders(nextTouched);
    setSkillAssessments(nextAssessments);

    if (roadmap) {
      setRoadmap({
        ...roadmap,
        skillGaps: applyUserSkillAssessments(roadmap.skillGaps, nextAssessments),
      });
    }
  };

  const runDiscovery = async () => {
    const p = toValidatedProfile({ ...draft, isUnsure: true });
    if (!p) return;
    setHasChosenPersistenceAction(true);
    setIsDiscovering(true);
    try {
      const res = await fetch("/api/course-discovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: p }),
      });
      const json = (await res.json()) as CourseDiscoveryResponse;
      if (res.ok && json.suggestions) {
        setDiscoveryResult(json);
      } else {
        setDiscoveryResult(getFallbackCourseDiscovery(p));
      }
    } catch {
      setDiscoveryResult(getFallbackCourseDiscovery(p));
    } finally {
      setIsDiscovering(false);
    }
  };

  const runCareerMapFit = async (profileOverride?: StudentProfile) => {
    const p = profileOverride ?? validatedProfile;
    if (!p || p.isUnsure) return;
    setIsMapping(true);
    try {
      const res = await fetch("/api/career-map", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: p }),
      });
      const json = (await res.json()) as CareerMapFitResponse;
      if (res.ok && json.annotations) {
        setMapFit(json);
      } else {
        setMapFit(getFallbackCareerMapFit(p));
      }
    } catch {
      setMapFit(getFallbackCareerMapFit(p));
    } finally {
      setIsMapping(false);
    }
  };

  const runRoadmap = async (
    pathOverride?: string,
    profileOverride?: StudentProfile,
    assessmentsOverride?: SkillAssessmentsMap
  ) => {
    const p = profileOverride ?? validatedProfile;
    const pId = pathOverride ?? selectedPathId;
    if (!p || p.isUnsure || !pId) return;

    const assessments = assessmentsOverride ?? skillAssessments;
    setIsRoadmapping(true);
    try {
      const res = await fetch("/api/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: p,
          pathId: pId,
          skillAssessments: assessments,
        }),
      });
      const json = (await res.json()) as RoadmapPlanResponse;
      if (res.ok && json.tasks) {
        setRoadmap(json);
        setTaskStatuses((prev) => {
          const next = { ...prev };
          for (const t of json.tasks) {
            if (!next[t.id]) next[t.id] = "todo";
          }
          return next;
        });
      } else {
        setRoadmap(getFallbackRoadmap(p, p.courseId, pId, assessments));
      }
    } catch {
      setRoadmap(getFallbackRoadmap(p, p.courseId, pId, assessments));
    } finally {
      setIsRoadmapping(false);
    }
  };

  const handleLoadSample = (preset: SampleStudentPreset) => {
    const p = preset.profile;
    const nextDraft: DraftProfile = {
      name: p.name,
      streamId: p.streamId,
      courseId: p.courseId,
      isUnsure: false,
      yearOrSemester: p.yearOrSemester,
      interests: p.interests,
      strengths: p.strengths,
      goalType: p.goalType,
      cityTier: p.cityTier,
      willingToRelocate: p.willingToRelocate,
    };
    const touched: Record<string, boolean> = {};
    for (const sk of Object.keys(preset.skillAssessments)) {
      touched[sk] = true;
    }

    setPendingSavedState(null);
    setHasChosenPersistenceAction(true);
    setDraft(nextDraft);
    setProfileConfirmed(true);
    setIsSampleData(true);
    setSampleLabel(preset.label);
    setSkillAssessments(preset.skillAssessments);
    setTouchedSliders(touched);
    setSelectedPathId(preset.defaultPathId);
    setTaskStatuses({});
    setActiveTab("map");

    void runCareerMapFit(p);
    void runRoadmap(preset.defaultPathId, p, preset.skillAssessments);
  };

  const handleConfirmProfile = (courseIdOverride?: string) => {
    const cId = courseIdOverride ?? draft.courseId;
    if (!cId) return;
    const course = getCourseById(cId);
    const nextDraft: DraftProfile = {
      ...draft,
      isUnsure: false,
      streamId: course.streamId,
      courseId: course.id,
    };
    const valid = toValidatedProfile(nextDraft);
    if (!valid) return;

    setHasChosenPersistenceAction(true);
    setDraft(nextDraft);
    setProfileConfirmed(true);
    setIsSampleData(false);
    setSampleLabel("");
    setActiveTab("map");
    void runCareerMapFit(valid);
    if (selectedPathId) {
      void runRoadmap(selectedPathId, valid, skillAssessments);
    }
  };

  const handleSelectPathForRoadmap = (pathId: string) => {
    if (!validatedProfile) return;
    setSelectedPathId(pathId);
    setActiveTab("roadmap");
    void runRoadmap(pathId, validatedProfile, skillAssessments);
  };

  const handleUpdateTaskStatus = (taskId: string, nextStatus: KanbanStatus) => {
    setHasChosenPersistenceAction(true);
    setTaskStatuses((prev) => ({
      ...prev,
      [taskId]: nextStatus,
    }));
  };

  const navTabs: Array<{ id: ActiveTab; label: string; icon: React.ReactNode }> = [
    {
      id: "profile",
      label: copy.navProfile,
      icon: <UserCheck className="h-4 w-4" />,
    },
    {
      id: "map",
      label: copy.navMap,
      icon: <GitBranch className="h-4 w-4" />,
    },
    {
      id: "roadmap",
      label: copy.navRoadmap,
      icon: <ListChecks className="h-4 w-4" />,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1C1917]">
      {/* Calm Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-[#E4DFD5] bg-[#FAF8F5]/95 backdrop-blur-xs">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveTab("home")}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0F5E59] text-white">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <span className="font-heading text-lg font-semibold tracking-tight text-[#1C1917] block leading-none">
                {copy.brandName}
              </span>
              <span className="text-[11px] text-[#57534E]">
                {copy.brandTagline}
              </span>
            </div>
          </button>

          {/* Desktop Tab Navigation */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-1 rounded-lg border border-[#E4DFD5] bg-white p-1"
          >
            {navTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-[#0F5E59] text-white"
                      : "text-[#57534E] hover:bg-[#FAF8F5] hover:text-[#1C1917]"
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Hindi Toggle & Reset */}
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setLocale(locale === "en" ? "hi" : "en")}
              aria-label="Toggle English or Hindi labels"
            >
              <Languages className="h-3.5 w-3.5 text-[#0F5E59]" />
              {copy.langToggle}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => clearAllData("home")}
              aria-label={copy.resetBtn}
              title={copy.resetBtn}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{copy.resetBtn}</span>
            </Button>
          </div>
        </div>

        {/* Mobile Tab Bar */}
        <div className="md:hidden border-t border-[#E4DFD5] px-4 py-2 flex items-center gap-1.5 overflow-x-auto bg-white">
          {navTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                activeTab === tab.id
                  ? "bg-[#0F5E59] text-white"
                  : "bg-[#FAF8F5] text-[#57534E]"
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 space-y-6">
        {/* Saved Session Prompt ("Continue where you left off?" — never auto-fills silently) */}
        {pendingSavedState && (
          <Card className="border-[#0F5E59]/35 bg-[#EBF4F3]/60">
            <CardContent className="p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <History className="h-5 w-5 text-[#0F5E59] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-[#1C1917]">
                    {copy.continuePromptTitle}
                  </p>
                  <p className="text-xs text-[#57534E]">
                    Saved session found for{" "}
                    <strong>
                      {pendingSavedState.draft.name || "your previous session"}
                    </strong>
                    {pendingSavedState.draft.courseId
                      ? ` (${getCourseById(pendingSavedState.draft.courseId).name})`
                      : ""}
                    .
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button size="sm" onClick={handleRestoreSaved}>
                  {copy.continueBtn}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => clearAllData("home")}
                >
                  {copy.startFreshBtn}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Clear "Sample data" Badge Banner with 1-Click Clear */}
        {isSampleData && (
          <Card className="border-[#B45309]/30 bg-[#FEF3C7]/45">
            <CardContent className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs">
                <Badge variant="govt">{copy.sampleBadge}</Badge>
                <span className="text-[#1C1917] font-medium">
                  Viewing sample student: <strong>{sampleLabel}</strong>
                </span>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => clearAllData("profile")}
              >
                <X className="h-3.5 w-3.5" />
                {copy.clearSampleBtn}
              </Button>
            </CardContent>
          </Card>
        )}

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
          >
            {activeTab === "home" && (
              <div className="space-y-10 pb-8">
                {/* Editorial Hero */}
                <section className="rounded-2xl border border-[#E4DFD5] bg-white p-7 sm:p-11 space-y-6">
                  <Badge variant="default">{copy.heroBadge}</Badge>

                  <div className="max-w-3xl space-y-4">
                    <h1 className="font-heading text-3xl font-semibold tracking-tight text-[#1C1917] sm:text-5xl sm:leading-[1.12]">
                      {copy.heroTitle}
                    </h1>
                    <p className="text-base leading-relaxed text-[#57534E] sm:text-lg">
                      {copy.heroSubtitle}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Button
                      size="lg"
                      onClick={() => {
                        setHasChosenPersistenceAction(true);
                        setActiveTab("profile");
                      }}
                    >
                      {copy.startBtn}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                    <Button
                      size="lg"
                      variant="secondary"
                      onClick={() => {
                        setHasChosenPersistenceAction(true);
                        setDraft({ ...EMPTY_DRAFT_PROFILE, isUnsure: true });
                        setActiveTab("profile");
                      }}
                    >
                      {copy.notSureBtn}
                    </Button>
                  </div>
                </section>

                {/* Sample Student Quick Start */}
                <section className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
                          {copy.sampleBtn}
                        </h2>
                        <Badge variant="neutral">{copy.sampleBadge}</Badge>
                      </div>
                      <p className="text-sm text-[#57534E]">
                        Optional: load a sample student profile to preview the interactive map and roadmap right away.
                      </p>
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-3">
                    {SAMPLE_STUDENTS.map((preset) => (
                      <Card
                        key={preset.id}
                        className="flex flex-col justify-between hover:border-[#0F5E59]/50 transition-colors"
                      >
                        <CardContent className="p-5 space-y-4">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <Badge variant="neutral">
                                {preset.profile.cityTier}
                              </Badge>
                              <Badge variant="govt">{copy.sampleBadge}</Badge>
                            </div>
                            <h3 className="font-heading text-lg font-semibold text-[#1C1917] pt-1">
                              {preset.label}
                            </h3>
                            <p className="text-xs text-[#57534E]">
                              {preset.shortDesc}
                            </p>
                          </div>
                          <div className="text-xs text-[#44403C] space-y-1 border-t border-[#ECE7DE] pt-3">
                            <p>
                              <strong>Goal:</strong> {preset.profile.goalType}
                            </p>
                            <p>
                              <strong>Interests:</strong>{" "}
                              {preset.profile.interests.slice(0, 2).join(", ")}
                            </p>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full"
                            onClick={() => handleLoadSample(preset)}
                          >
                            Load Sample Profile
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Button>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </section>

                {/* 3 Core Pillars Summary */}
                <section className="grid gap-4 md:grid-cols-3">
                  <Card className="bg-[#FAF8F5]">
                    <CardContent className="p-5 space-y-2">
                      <UserCheck className="h-5 w-5 text-[#0F5E59]" />
                      <h3 className="font-heading text-base font-semibold text-[#1C1917]">
                        1. Guided Profile (All Streams)
                      </h3>
                      <p className="text-xs leading-relaxed text-[#57534E]">
                        Covers Class 11–12, Diploma, B.Tech, B.Sc, Medical, B.Com, BBA/MBA, BA, Law, Design, Mass Comm, Hospitality, Agriculture, and B.Ed — with a Quick Skill Check and Review screen.
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="bg-[#FAF8F5]">
                    <CardContent className="p-5 space-y-2">
                      <GitBranch className="h-5 w-5 text-[#0F5E59]" />
                      <h3 className="font-heading text-base font-semibold text-[#1C1917]">
                        2. Interactive Career Map & Compare
                      </h3>
                      <p className="text-xs leading-relaxed text-[#57534E]">
                        Visual branch map powered by React Flow with Fit %, type/salary/prep-time filters, and side-by-side comparison of effort, cost, and risk.
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="bg-[#FAF8F5]">
                    <CardContent className="p-5 space-y-2">
                      <BookOpen className="h-5 w-5 text-[#0F5E59]" />
                      <h3 className="font-heading text-base font-semibold text-[#1C1917]">
                        3. Grounded Roadmap & Task Board
                      </h3>
                      <p className="text-xs leading-relaxed text-[#57534E]">
                        Yearly to weekly plans grounded with Indian exam dates, honest user-assessed skill-gap bars, free NPTEL/SWAYAM resources, and a To do / Doing / Done board.
                      </p>
                    </CardContent>
                  </Card>
                </section>
              </div>
            )}

            {activeTab === "profile" && (
              <GuidedProfile
                locale={locale}
                draft={draft}
                onDraftChange={(next) => {
                  setHasChosenPersistenceAction(true);
                  setDraft(next);
                  setProfileConfirmed(false);
                }}
                selectedPathId={selectedPathId}
                onChangePath={setSelectedPathId}
                skillAssessments={skillAssessments}
                touchedSliders={touchedSliders}
                onRateSkillSlider={handleRateSkillSlider}
                onUpdateSkillAssessments={handleUpdateSkillAssessments}
                onClearSkillAssessment={handleClearSkillAssessment}
                discoveryResult={discoveryResult}
                isDiscovering={isDiscovering}
                onRunDiscovery={runDiscovery}
                onConfirmProfile={handleConfirmProfile}
                onLoadSample={handleLoadSample}
              />
            )}

            {activeTab === "map" && (
              <CareerMapView
                locale={locale}
                profile={validatedProfile}
                mapFit={mapFit}
                isLoading={isMapping}
                onRefreshFit={() => runCareerMapFit()}
                selectedPathId={selectedPathId}
                onSelectPathForRoadmap={handleSelectPathForRoadmap}
                onGoToProfile={() => setActiveTab("profile")}
              />
            )}

            {activeTab === "roadmap" && (
              <RoadmapTrackerView
                locale={locale}
                profile={validatedProfile}
                selectedPathId={selectedPathId}
                onChangePath={setSelectedPathId}
                roadmap={roadmap}
                isLoading={isRoadmapping}
                onGenerateRoadmap={(pId) => runRoadmap(pId)}
                taskStatuses={taskStatuses}
                onUpdateTaskStatus={handleUpdateTaskStatus}
                skillAssessments={skillAssessments}
                onUpdateSkillAssessments={handleUpdateSkillAssessments}
                onGoToProfile={() => setActiveTab("profile")}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Calm Footer */}
      <footer className="border-t border-[#E4DFD5] bg-white py-5 text-xs text-[#57534E]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            Directions · Calm Career Guidance Across All Indian Academic Streams
          </span>
          <span>
            Saved locally in your browser · Powered by Google Gemini & Search Grounding
          </span>
        </div>
      </footer>
    </div>
  );
}
