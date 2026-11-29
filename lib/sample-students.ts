import type { SkillAssessmentsMap, StudentProfile } from "@/lib/schemas";

export interface SampleStudentPreset {
  id: string;
  label: string;
  shortDesc: string;
  profile: StudentProfile;
  defaultPathId: string;
  skillAssessments: SkillAssessmentsMap;
}

export const SAMPLE_STUDENTS: SampleStudentPreset[] = [
  {
    id: "sample-bcom",
    label: "B.Com Student (Priya Nair)",
    shortDesc: "Year 2 · Tier 2 City · Numbers & Finance",
    defaultPathId: "com-ca",
    profile: {
      name: "Priya Nair",
      streamId: "commerce",
      courseId: "bcom",
      isUnsure: false,
      yearOrSemester: "Year 2",
      interests: ["Numbers & Finance", "Business & Markets"],
      strengths: ["Numerical accuracy", "Consistency & exam discipline"],
      goalType: "Stable job",
      cityTier: "Tier 2 City",
      willingToRelocate: true,
    },
    // Leave 1 skill unassessed so user can also see "Not assessed yet" + assess CTA on sample
    skillAssessments: {
      "Direct & Indirect Tax (GST)": { selfRating: 2 },
      "Financial Reporting & Audit": { selfRating: 3 },
      "Consistent discipline": { selfRating: 4 },
      "MS Excel & financial spreadsheets": { selfRating: 3 },
    },
  },
  {
    id: "sample-ba",
    label: "BA Student (Rohan Verma)",
    shortDesc: "Year 3 · Tier 3 / Town · Policy & Governance",
    defaultPathId: "arts-upsc",
    profile: {
      name: "Rohan Verma",
      streamId: "arts-humanities",
      courseId: "ba-general",
      isUnsure: false,
      yearOrSemester: "Year 3 (Final)",
      interests: ["Public Policy & Society", "Reading & Writing", "Teaching & Mentoring"],
      strengths: ["Written communication", "Consistency & exam discipline"],
      goalType: "Government service",
      cityTier: "Tier 3 / Town",
      willingToRelocate: true,
    },
    skillAssessments: {
      "Analytical answer writing": { selfRating: 3 },
      "Current affairs synthesis": { selfRating: 3 },
      "Polity, Economy & History depth": { selfRating: 4 },
      "Structured essay & note synthesis": { selfRating: 3 },
    },
  },
  {
    id: "sample-btech",
    label: "B.Tech Student (Ananya Kulkarni)",
    shortDesc: "Sem 5 · Metro / Tier 1 · Software & Systems",
    defaultPathId: "eng-sde",
    profile: {
      name: "Ananya Kulkarni",
      streamId: "engineering",
      courseId: "btech-any",
      isUnsure: false,
      yearOrSemester: "Year 3 (Sem 5-6)",
      interests: ["Building Software & Tech", "Business & Markets"],
      strengths: ["Logical problem solving", "Hands-on / practical making"],
      goalType: "High salary",
      cityTier: "Metro / Tier 1",
      willingToRelocate: true,
    },
    skillAssessments: {
      "Data Structures & Algorithms": { selfRating: 3 },
      "CS Core (OS, DBMS, CN)": { selfRating: 3 },
      "Full-stack or Backend project": { selfRating: 4 },
      "Technical documentation & Git": { selfRating: 4 },
    },
  },
];

export const INTEREST_CARDS = [
  { id: "Building Software & Tech", label: "Building Software & Tech", desc: "Apps, coding, automation & systems", icon: "code" },
  { id: "Numbers & Finance", label: "Numbers & Finance", desc: "Accounting, markets, tax & valuation", icon: "calculator" },
  { id: "Public Policy & Society", label: "Public Policy & Society", desc: "Governance, law, civil services & NGOs", icon: "landmark" },
  { id: "Science & Research", label: "Science & Research", desc: "Labs, experiments, health & discovery", icon: "microscope" },
  { id: "Visual Design & Media", label: "Visual Design & Media", desc: "UI/UX, storytelling, video & architecture", icon: "palette" },
  { id: "Reading & Writing", label: "Reading & Writing", desc: "Journalism, publishing, content & editing", icon: "book" },
  { id: "Business & Markets", label: "Business & Markets", desc: "Startups, marketing, HR & consulting", icon: "briefcase" },
  { id: "Teaching & Mentoring", label: "Teaching & Mentoring", desc: "Schools, academia, EdTech & counseling", icon: "graduation" },
] as const;

export const STRENGTH_OPTIONS = [
  "Logical problem solving",
  "Written communication",
  "Speaking & persuasion",
  "Numerical accuracy",
  "Visual & spatial creativity",
  "Consistency & exam discipline",
  "Hands-on / practical making",
  "Empathy & teamwork",
];
