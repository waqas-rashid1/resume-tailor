export type ContactInfo = {
  name: string;
  email?: string;
  phone?: string;
  location?: string;
  links: string[];
  raw: string;
};

export type ExperienceRole = {
  title: string;
  company: string;
  dates: string;
  bullets: string[];
  rawHeader: string;
};

export type EducationEntry = {
  school: string;
  degree: string;
  dates: string;
  details: string[];
  raw: string;
};

export type ParsedResume = {
  contact: ContactInfo;
  summary: string;
  skills: string[];
  experience: ExperienceRole[];
  education: EducationEntry[];
  otherSections: { heading: string; body: string }[];
  raw: string;
};

export type KeywordHit = {
  term: string;
  weight: number;
  category: "skill" | "tool" | "verb" | "seniority" | "domain";
};

export type AtsResult = {
  score: number;
  matched: KeywordHit[];
  gaps: KeywordHit[];
  keywords: KeywordHit[];
};

export type TailoredResume = ParsedResume & {
  highlightedSkills: string[];
  notes: string[];
};

export type LlmPatch = {
  summary?: string;
  skills?: string[];
  experience?: { index: number; bullets: string[] }[];
};

export type HistoryEntry = {
  id: string;
  createdAt: number;
  label: string;
  resumeText: string;
  jdText: string;
  tailoredMarkdown: string;
  score: number;
  usedLlm: boolean;
};
