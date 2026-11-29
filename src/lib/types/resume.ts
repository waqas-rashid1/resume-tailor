export type ContactInfo = {
  name: string;
  email?: string;
  phone?: string;
  location?: string;
  title?: string;
  links: string[];
  raw: string;
};

export type ExperienceRole = {
  title: string;
  company: string;
  location: string;
  dates: string;
  bullets: string[];
  rawHeader: string;
};

export type EducationEntry = {
  school: string;
  degree: string;
  location: string;
  dates: string;
  details: string[];
  raw: string;
};

export type SkillGroup = {
  category: string;
  items: string[];
};

export type ParsedResume = {
  contact: ContactInfo;
  summary: string;
  skillGroups: SkillGroup[];
  /** Flat skill list for ATS scoring */
  skills: string[];
  /** Soft / non-technical skills (exported as their own section). */
  softSkills: string[];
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

export type RedesignIntensity =
  | "titles"
  | "skills-summary"
  | "transferable"
  | "full";

export type HonestyFlag = {
  term: string;
  reason: string;
  locations: ("skills" | "summary" | "title" | "bullets")[];
};

export type TailoredResume = ParsedResume & {
  highlightedSkills: string[];
  notes: string[];
  honestyFlags?: HonestyFlag[];
  coverLetter?: string;
  intensity?: RedesignIntensity;
};

export type MasterResume = {
  id: string;
  name: string;
  resumeText: string;
  updatedAt: number;
};

export type LlmExperiencePatch = {
  index: number;
  title?: string;
  company?: string;
  location?: string;
  dates?: string;
  bullets?: string[];
};

export type LlmPatch = {
  contact?: { title?: string; location?: string };
  summary?: string;
  skills?: string[];
  skillGroups?: SkillGroup[];
  experience?: LlmExperiencePatch[];
  education?: {
    index: number;
    school?: string;
    degree?: string;
    location?: string;
    dates?: string;
  }[];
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
