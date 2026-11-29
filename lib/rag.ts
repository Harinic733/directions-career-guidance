import coursesData from "@/data/courses.json";

export type StreamData = (typeof coursesData.streams)[number];
export type CourseData = StreamData["courses"][number];
export type CareerPathData = CourseData["careerPaths"][number];

export function getAllStreams(): StreamData[] {
  return coursesData.streams;
}

export function getAllCourses(): Array<CourseData & { streamId: string; streamName: string }> {
  const result: Array<CourseData & { streamId: string; streamName: string }> = [];
  for (const stream of coursesData.streams) {
    for (const course of stream.courses) {
      result.push({
        ...course,
        streamId: stream.id,
        streamName: stream.name,
      });
    }
  }
  return result;
}

export function getCourseById(courseId: string): (CourseData & { streamId: string; streamName: string }) {
  const all = getAllCourses();
  return all.find((c) => c.id === courseId) ?? all[0];
}

export function getPathById(
  courseId: string,
  pathId: string
): CareerPathData {
  const course = getCourseById(courseId);
  return course.careerPaths.find((p) => p.id === pathId) ?? course.careerPaths[0];
}

export function buildCourseRagContext(courseId: string): string {
  const course = getCourseById(courseId);
  const pathsBlock = course.careerPaths
    .map(
      (p) =>
        `- Path ID: ${p.id} | Title: ${p.title} | Type: ${p.type}
  LPA: ${p.typicalLpaRange} | Prep Time: ${p.preparationTimeMonths} months | Risk: ${p.riskLevel}
  Key Exams: ${p.keyExams.join(", ")}
  Required Skills: ${p.requiredSkills.join(", ")}
  Resources: ${p.freeResources.map((r) => `${r.name} ("${r.searchKeywords}")`).join("; ")}`
    )
    .join("\n");

  return `CURATED INDIAN COURSE CONTEXT (LIGHTWEIGHT RAG):
- Stream: ${course.streamName}
- Course: ${course.name} (id: ${course.id}, level: ${course.level})
- Available Career Paths:
${pathsBlock}`;
}

export function buildPathSpecificRagContext(
  courseId: string,
  pathId: string
): string {
  const course = getCourseById(courseId);
  const path = getPathById(courseId, pathId);

  return `CURATED INDIAN CAREER PATH CONTEXT (LIGHTWEIGHT RAG):
- Stream: ${course.streamName} | Course: ${course.name}
- Selected Path: ${path.title} (${path.type})
- Typical Indian LPA Range: ${path.typicalLpaRange}
- Key Exams: ${path.keyExams.join(", ")}
- Required Skills: ${path.requiredSkills.join(", ")}
- Preparation Effort: ${path.prepEffort} | Prep Time: ~${path.preparationTimeMonths} months | Cost: ${path.prepCost}
- Curated Timeline Stages: ${path.timeline.map((t) => `${t.stage} (${t.duration}): ${t.focus}`).join(" | ")}
- Verified Free Indian Resources (use names & search keywords only, NEVER invent URLs): ${path.freeResources
    .map((r) => `${r.name} (search: "${r.searchKeywords}")`)
    .join("; ")}`;
}

export function buildAllCoursesSummaryRag(): string {
  return getAllCourses()
    .map(
      (c) =>
        `- Stream "${c.streamName}" (${c.streamId}) -> Course "${c.name}" (${c.id}): paths [${c.careerPaths
          .map((p) => `${p.id}: ${p.title} (${p.type}, ${p.typicalLpaRange})`)
          .join("; ")}]`
    )
    .join("\n");
}
