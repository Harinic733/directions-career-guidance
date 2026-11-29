"use client";

import { useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  Handle,
  Position,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  ArrowRight,
  BookOpen,
  Check,
  Columns,
  Copy,
  ExternalLink,
  Globe,
  Info,
  Loader2,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { getCourseById, type CareerPathData } from "@/lib/rag";
import { UI_COPY, type Locale } from "@/lib/i18n";
import type { CareerMapFitResponse, StudentProfile } from "@/lib/schemas";

interface CareerMapViewProps {
  locale: Locale;
  profile: StudentProfile | null;
  mapFit: CareerMapFitResponse | null;
  isLoading: boolean;
  onRefreshFit: () => Promise<void>;
  selectedPathId: string;
  onSelectPathForRoadmap: (pathId: string) => void;
  onGoToProfile: () => void;
}

type TypeFilter = "all" | "private" | "govt" | "higher";
type SalaryFilter = "all" | "under8" | "8to15" | "15plus";
type PrepFilter = "all" | "quick" | "medium" | "long";

function getTypeStyle(type: string): {
  border: string;
  bg: string;
  badgeText: string;
} {
  switch (type) {
    case "Private job":
      return {
        border: "#0F5E59",
        bg: "#EBF4F3",
        badgeText: "#0F5E59",
      };
    case "Government exam":
      return {
        border: "#B45309",
        bg: "#FEF3C7",
        badgeText: "#92400E",
      };
    case "Higher studies":
      return {
        border: "#4338CA",
        bg: "#EEF2FF",
        badgeText: "#3730A3",
      };
    case "Professional certification":
      return {
        border: "#475569",
        bg: "#F1F5F9",
        badgeText: "#334155",
      };
    default:
      return {
        border: "#9D174D",
        bg: "#FDF2F8",
        badgeText: "#831843",
      };
  }
}

function parseMaxLpa(lpaText: string): number {
  const nums = lpaText.match(/\d+(\.\d+)?/g);
  if (!nums || nums.length === 0) return 8;
  return Math.max(...nums.map(Number));
}

interface RootNodeData extends Record<string, unknown> {
  courseName: string;
  streamName: string;
  year: string;
  pathCount: number;
}

interface PathNodeData extends Record<string, unknown> {
  path: CareerPathData;
  fitPercentage?: number;
  whyThisSuitsYou?: string;
  isActive: boolean;
  isCompared: boolean;
}

function CourseRootNode({ data }: NodeProps<Node<RootNodeData>>) {
  return (
    <div className="rounded-xl border-2 border-[#0F5E59] bg-white px-5 py-4 shadow-sm w-[240px]">
      <Handle
        type="source"
        position={Position.Right}
        className="!bg-[#0F5E59] !w-2.5 !h-2.5"
      />
      <p className="text-[11px] font-medium uppercase tracking-wide text-[#0F5E59]">
        {data.streamName}
      </p>
      <p className="mt-1 font-heading text-base font-semibold text-[#1C1917] leading-snug">
        {data.courseName}
      </p>
      <p className="mt-1.5 text-xs text-[#57534E]">
        {data.year} · {data.pathCount} paths shown
      </p>
    </div>
  );
}

function CareerPathNode({ data }: NodeProps<Node<PathNodeData>>) {
  const style = getTypeStyle(data.path.type);
  return (
    <div
      className={`rounded-xl border bg-white p-3.5 shadow-xs transition-all w-[290px] cursor-pointer ${
        data.isActive
          ? "ring-2 ring-[#0F5E59] border-[#0F5E59]"
          : "border-[#E4DFD5] hover:border-[#0F5E59]/60"
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!bg-[#0F5E59] !w-2 !h-2"
      />
      <div className="flex items-center justify-between gap-2">
        <span
          className="rounded px-2 py-0.5 text-[11px] font-medium"
          style={{
            backgroundColor: style.bg,
            color: style.badgeText,
            border: `1px solid ${style.border}33`,
          }}
        >
          {data.path.type}
        </span>
        <div className="flex items-center gap-1.5">
          {data.isCompared && (
            <span className="rounded bg-[#0F5E59] px-1.5 py-0.5 text-[10px] font-medium text-white">
              Compare
            </span>
          )}
          {typeof data.fitPercentage === "number" && (
            <span className="rounded bg-[#EBF4F3] px-2 py-0.5 text-xs font-semibold text-[#0F5E59]">
              {data.fitPercentage}% Fit
            </span>
          )}
        </div>
      </div>

      <p className="mt-2 text-sm font-semibold text-[#1C1917] leading-snug">
        {data.path.title}
      </p>

      <p className="mt-1 text-xs font-medium text-[#57534E]">
        {data.path.typicalLpaRange}
      </p>

      {data.whyThisSuitsYou && (
        <p className="mt-2 border-t border-[#ECE7DE] pt-2 text-[11px] leading-relaxed text-[#57534E] line-clamp-2">
          {data.whyThisSuitsYou}
        </p>
      )}
    </div>
  );
}

const NODE_TYPES = {
  courseRoot: CourseRootNode,
  careerPath: CareerPathNode,
};

export function CareerMapView({
  locale,
  profile,
  mapFit,
  isLoading,
  onRefreshFit,
  selectedPathId,
  onSelectPathForRoadmap,
  onGoToProfile,
}: CareerMapViewProps) {
  const copy = UI_COPY[locale];
  const course = profile ? getCourseById(profile.courseId) : null;

  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [salaryFilter, setSalaryFilter] = useState<SalaryFilter>("all");
  const [prepFilter, setPrepFilter] = useState<PrepFilter>("all");

  const [inspectedPathId, setInspectedPathId] = useState<string>(
    selectedPathId || ""
  );
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const filteredPaths = useMemo(() => {
    if (!course) return [];
    return course.careerPaths.filter((p) => {
      if (typeFilter === "private") {
        if (
          p.type !== "Private job" &&
          p.type !== "Entrepreneurship" &&
          p.type !== "Creative or freelance"
        ) {
          return false;
        }
      } else if (typeFilter === "govt") {
        if (p.type !== "Government exam") return false;
      } else if (typeFilter === "higher") {
        if (
          p.type !== "Higher studies" &&
          p.type !== "Professional certification"
        ) {
          return false;
        }
      }

      const maxLpa = parseMaxLpa(p.typicalLpaRange);
      if (salaryFilter === "under8" && maxLpa > 8) return false;
      if (salaryFilter === "8to15" && (maxLpa < 8 || maxLpa > 16)) return false;
      if (salaryFilter === "15plus" && maxLpa < 15) return false;

      if (prepFilter === "quick" && p.preparationTimeMonths > 6) return false;
      if (
        prepFilter === "medium" &&
        (p.preparationTimeMonths < 7 || p.preparationTimeMonths > 12)
      ) {
        return false;
      }
      if (prepFilter === "long" && p.preparationTimeMonths <= 12) return false;

      return true;
    });
  }, [course, typeFilter, salaryFilter, prepFilter]);

  const annotationMap = useMemo(() => {
    const map = new Map<
      string,
      {
        fitPercentage: number;
        whyThisSuitsYou: string;
        groundedExamUpdate?: string;
        groundedSalaryNote?: string;
      }
    >();
    for (const ann of mapFit?.annotations ?? []) {
      map.set(ann.pathId, ann);
    }
    return map;
  }, [mapFit]);

  const { nodes, edges } = useMemo(() => {
    if (!course || !profile) {
      return { nodes: [], edges: [] };
    }
    const verticalGap = 158;
    const totalHeight = Math.max(1, filteredPaths.length) * verticalGap;
    const rootY = Math.max(60, totalHeight / 2 - 60);

    const rootNode: Node<RootNodeData> = {
      id: "root-course",
      type: "courseRoot",
      position: { x: 24, y: rootY },
      data: {
        courseName: course.name,
        streamName: course.streamName,
        year: profile.yearOrSemester,
        pathCount: filteredPaths.length,
      },
      draggable: false,
    };

    const pathNodes: Array<Node<PathNodeData>> = filteredPaths.map(
      (path, idx) => {
        const ann = annotationMap.get(path.id);
        return {
          id: path.id,
          type: "careerPath",
          position: { x: 350, y: 20 + idx * verticalGap },
          data: {
            path,
            fitPercentage: ann?.fitPercentage,
            whyThisSuitsYou: ann?.whyThisSuitsYou,
            isActive: inspectedPathId === path.id,
            isCompared: compareIds.includes(path.id),
          },
          draggable: false,
        };
      }
    );

    const flowEdges: Edge[] = filteredPaths.map((path) => {
      const style = getTypeStyle(path.type);
      const isActive = inspectedPathId === path.id;
      return {
        id: `e-root-${path.id}`,
        source: "root-course",
        target: path.id,
        type: "smoothstep",
        style: {
          stroke: isActive ? "#0F5E59" : `${style.border}88`,
          strokeWidth: isActive ? 2.5 : 1.5,
        },
      };
    });

    return { nodes: [rootNode, ...pathNodes], edges: flowEdges };
  }, [
    course,
    profile,
    filteredPaths,
    annotationMap,
    inspectedPathId,
    compareIds,
  ]);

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
            Your stream, course, and goals have not been provided yet. Answer the short Guided Profile so Directions can map career options for you.
          </p>
        </div>
        <Button onClick={onGoToProfile}>
          Go to Guided Profile
          <ArrowRight className="h-4 w-4" />
        </Button>
      </Card>
    );
  }

  const inspectedPath =
    filteredPaths.find((p) => p.id === (inspectedPathId || selectedPathId)) ??
    course.careerPaths.find((p) => p.id === (inspectedPathId || selectedPathId)) ??
    null;

  const inspectedAnn = inspectedPath
    ? annotationMap.get(inspectedPath.id)
    : undefined;

  const toggleCompare = (pathId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(pathId)) {
        return prev.filter((id) => id !== pathId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), pathId];
      }
      return [...prev, pathId];
    });
  };

  const comparedPaths = course.careerPaths.filter((p) =>
    compareIds.includes(p.id)
  );

  const handleCopyKeyword = async (kw: string) => {
    try {
      await navigator.clipboard.writeText(kw);
      setCopiedKey(kw);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Filters Bar */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-[#0F5E59]">
                {course.streamName} · {profile.yearOrSemester}
              </p>
              <h2 className="font-heading text-2xl font-semibold text-[#1C1917]">
                Career Map for {course.name}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowCompareModal((v) => !v)}
                disabled={comparedPaths.length < 2}
              >
                <Columns className="h-4 w-4" />
                {copy.compareBtn} ({comparedPaths.length}/3)
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void onRefreshFit()}
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Updating Fit...
                  </>
                ) : (
                  <>
                    <RefreshCw className="h-4 w-4" />
                    Refresh AI Fit %
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-[#ECE7DE]">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E]">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters:
            </span>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: copy.filterAll },
                  { id: "private", label: copy.filterPrivate },
                  { id: "govt", label: copy.filterGovt },
                  { id: "higher", label: copy.filterHigher },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTypeFilter(f.id)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    typeFilter === f.id
                      ? "border-[#0F5E59] bg-[#0F5E59] text-white"
                      : "border-[#E4DFD5] bg-[#FAF8F5] text-[#44403C] hover:bg-[#F3EFE8]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by salary range"
              value={salaryFilter}
              onChange={(e) => setSalaryFilter(e.target.value as SalaryFilter)}
              className="rounded-lg border border-[#E4DFD5] bg-[#FAF8F5] px-2.5 py-1 text-xs text-[#1C1917] focus:border-[#0F5E59] focus:outline-none"
            >
              <option value="all">Salary: All Ranges</option>
              <option value="under8">Under 8 LPA</option>
              <option value="8to15">8 – 15 LPA</option>
              <option value="15plus">15+ LPA potential</option>
            </select>

            <select
              aria-label="Filter by preparation time"
              value={prepFilter}
              onChange={(e) => setPrepFilter(e.target.value as PrepFilter)}
              className="rounded-lg border border-[#E4DFD5] bg-[#FAF8F5] px-2.5 py-1 text-xs text-[#1C1917] focus:border-[#0F5E59] focus:outline-none"
            >
              <option value="all">Prep Time: Any</option>
              <option value="quick">Up to 6 months</option>
              <option value="medium">7 – 12 months</option>
              <option value="long">12+ months</option>
            </select>
          </div>

          {/* Color Legend */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#57534E]">
            <span className="font-medium">Legend:</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#0F5E59]" /> Private job
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#B45309]" /> Government exam
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#4338CA]" /> Higher studies
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#475569]" /> Professional certification
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#9D174D]" /> Entrepreneurship / Creative
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Why am I seeing this + Grounding Sources */}
      {isLoading ? (
        <Skeleton className="h-20 w-full" />
      ) : (
        mapFit && (
          <Card className="border-[#0F5E59]/25 bg-[#EBF4F3]/40">
            <CardContent className="p-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <Info className="h-4 w-4 text-[#0F5E59] mt-0.5 shrink-0" />
                  <div className="text-xs space-y-0.5">
                    <p className="font-semibold text-[#1C1917]">
                      {copy.whySeeingThis}
                    </p>
                    <p className="text-[#57534E] leading-relaxed">
                      {mapFit.whyAmISeeingThis}
                    </p>
                  </div>
                </div>
                <Badge variant={mapFit.groundingActive ? "default" : "neutral"}>
                  {mapFit.groundingActive
                    ? "Search Grounded"
                    : "Curated India Benchmark"}
                </Badge>
              </div>

              {mapFit.groundingSources.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#0F5E59]/15">
                  <span className="text-[11px] font-medium text-[#57534E] inline-flex items-center gap-1">
                    <Globe className="h-3.5 w-3.5 text-[#0F5E59]" />
                    {copy.sourcesTitle}:
                  </span>
                  {mapFit.groundingSources.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-[#E4DFD5] bg-white px-2 py-0.5 text-[11px] text-[#0F5E59] hover:underline"
                    >
                      <span className="max-w-[180px] truncate">{src.title}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )
      )}

      {/* Main Split: React Flow Canvas + Side Details Panel */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* React Flow Interactive Career Map */}
        <Card className="lg:col-span-7 overflow-hidden">
          <div className="h-[560px] w-full bg-[#FAF8F5]">
            {filteredPaths.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-6 text-center space-y-3">
                <p className="text-sm font-medium text-[#1C1917]">
                  No paths match this filter combination.
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setTypeFilter("all");
                    setSalaryFilter("all");
                    setPrepFilter("all");
                  }}
                >
                  Reset Filters
                </Button>
              </div>
            ) : (
              <ReactFlow
                nodes={nodes}
                edges={edges}
                nodeTypes={NODE_TYPES}
                fitView
                fitViewOptions={{ padding: 0.16 }}
                onNodeClick={(_, node) => {
                  if (node.id !== "root-course") {
                    setInspectedPathId(node.id);
                  }
                }}
                minZoom={0.45}
                maxZoom={1.3}
              >
                <Background color="#DDD6CA" gap={22} size={1} />
                <Controls showInteractive={false} />
              </ReactFlow>
            )}
          </div>
        </Card>

        {/* Side Panel for Selected Node */}
        <Card className="lg:col-span-5 flex flex-col justify-between">
          {inspectedPath ? (
            <CardContent className="p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#ECE7DE]">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="neutral">{inspectedPath.type}</Badge>
                    {typeof inspectedAnn?.fitPercentage === "number" && (
                      <Badge variant="default">
                        {inspectedAnn.fitPercentage}% Fit for You
                      </Badge>
                    )}
                  </div>
                  <h3 className="font-heading text-xl font-semibold text-[#1C1917] pt-1">
                    {inspectedPath.title}
                  </h3>
                </div>

                <Button
                  size="sm"
                  variant={
                    compareIds.includes(inspectedPath.id) ? "default" : "secondary"
                  }
                  onClick={() => toggleCompare(inspectedPath.id)}
                >
                  {compareIds.includes(inspectedPath.id) && (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  {compareIds.includes(inspectedPath.id)
                    ? "In Compare"
                    : "Add to Compare"}
                </Button>
              </div>

              {inspectedAnn?.whyThisSuitsYou && (
                <div className="rounded-lg border border-[#0F5E59]/20 bg-[#EBF4F3]/60 p-3 text-xs text-[#1C1917] leading-relaxed">
                  <strong>Why this suits you:</strong>{" "}
                  {inspectedAnn.whyThisSuitsYou}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg border border-[#E4DFD5] bg-[#FAF8F5] p-2.5">
                  <p className="text-[#57534E]">Typical Salary</p>
                  <p className="mt-0.5 font-semibold text-[#1C1917]">
                    {inspectedPath.typicalLpaRange}
                  </p>
                </div>
                <div className="rounded-lg border border-[#E4DFD5] bg-[#FAF8F5] p-2.5">
                  <p className="text-[#57534E]">Prep Duration</p>
                  <p className="mt-0.5 font-semibold text-[#1C1917]">
                    ~{inspectedPath.preparationTimeMonths} months (
                    {inspectedPath.prepEffort})
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#1C1917]">
                  Key Indian Exams / Screening
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {inspectedPath.keyExams.map((ex) => (
                    <Badge key={ex} variant="neutral">
                      {ex}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#1C1917]">
                  Required Skills
                </p>
                <ul className="space-y-1 text-xs text-[#57534E]">
                  {inspectedPath.requiredSkills.map((sk) => (
                    <li key={sk} className="flex items-start gap-2">
                      <span className="text-[#0F5E59]">•</span>
                      <span>{sk}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#1C1917]">
                  Stage Timeline
                </p>
                <div className="space-y-1.5">
                  {inspectedPath.timeline.map((stage, i) => (
                    <div
                      key={stage.stage}
                      className="rounded-lg border border-[#ECE7DE] bg-[#FAF8F5] px-3 py-2 text-xs"
                    >
                      <div className="flex justify-between font-medium text-[#1C1917]">
                        <span>
                          {i + 1}. {stage.stage}
                        </span>
                        <span className="text-[#0F5E59]">{stage.duration}</span>
                      </div>
                      <p className="mt-0.5 text-[#57534E]">{stage.focus}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Free Indian Resources */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#1C1917] flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 text-[#0F5E59]" />
                  Free Indian Resources (Search Keywords)
                </p>
                <div className="space-y-1.5">
                  {inspectedPath.freeResources.map((res) => (
                    <div
                      key={res.name}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#E4DFD5] bg-white px-2.5 py-1.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#1C1917] truncate">
                          {res.name}
                        </p>
                        <p className="text-[11px] text-[#57534E] truncate flex items-center gap-1">
                          <Search className="h-3 w-3 shrink-0" />
                          {res.searchKeywords}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyKeyword(res.searchKeywords)}
                        className="shrink-0 rounded border border-[#E4DFD5] px-2 py-1 text-[11px] font-medium text-[#0F5E59] hover:bg-[#FAF8F5] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="h-3 w-3" />
                        {copiedKey === res.searchKeywords ? "Copied" : "Copy"}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <Button
                className="w-full"
                onClick={() => onSelectPathForRoadmap(inspectedPath.id)}
              >
                {copy.buildRoadmapBtn}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </CardContent>
          ) : (
            <CardContent className="p-6 text-sm text-[#57534E]">
              Click any career node on the map to inspect details.
            </CardContent>
          )}
        </Card>
      </div>

      {/* Side-by-Side Compare Mode */}
      {showCompareModal && comparedPaths.length >= 2 && (
        <Card className="border-[#0F5E59]/40">
          <CardHeader className="flex flex-row items-center justify-between border-b border-[#ECE7DE] pb-3">
            <div>
              <CardTitle className="text-lg">
                Side-by-Side Comparison ({comparedPaths.length} Paths)
              </CardTitle>
              <p className="text-xs text-[#57534E]">
                Compare preparation effort, cost, salary range, risk, and time to first job.
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowCompareModal(false)}
              aria-label="Close comparison"
            >
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E4DFD5] bg-[#FAF8F5]">
                  <th className="p-3.5 font-semibold text-[#57534E] w-44">
                    Dimension
                  </th>
                  {comparedPaths.map((p) => (
                    <th key={p.id} className="p-3.5 font-semibold text-[#1C1917]">
                      {p.title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECE7DE]">
                <tr>
                  <td className="p-3.5 font-medium text-[#57534E]">AI Fit %</td>
                  {comparedPaths.map((p) => {
                    const ann = annotationMap.get(p.id);
                    return (
                      <td key={p.id} className="p-3.5 font-semibold text-[#0F5E59]">
                        {ann ? `${ann.fitPercentage}%` : "—"}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="p-3.5 font-medium text-[#57534E]">Effort Level</td>
                  {comparedPaths.map((p) => (
                    <td key={p.id} className="p-3.5 text-[#1C1917]">
                      {p.prepEffort}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-medium text-[#57534E]">
                    Cost of Preparation
                  </td>
                  {comparedPaths.map((p) => (
                    <td key={p.id} className="p-3.5 text-[#1C1917]">
                      {p.prepCost}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-medium text-[#57534E]">
                    Typical Salary (LPA)
                  </td>
                  {comparedPaths.map((p) => (
                    <td key={p.id} className="p-3.5 font-medium text-[#1C1917]">
                      {p.typicalLpaRange}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-medium text-[#57534E]">Risk Level</td>
                  {comparedPaths.map((p) => (
                    <td key={p.id} className="p-3.5 text-[#1C1917]">
                      {p.riskLevel}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-medium text-[#57534E]">
                    Time to First Job
                  </td>
                  {comparedPaths.map((p) => (
                    <td key={p.id} className="p-3.5 text-[#1C1917]">
                      {p.timeToFirstJob}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 font-medium text-[#57534E]">Action</td>
                  {comparedPaths.map((p) => (
                    <td key={p.id} className="p-3.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onSelectPathForRoadmap(p.id)}
                      >
                        Build Roadmap
                      </Button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
