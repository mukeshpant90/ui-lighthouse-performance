/** Minimal LHR shape used by this package (full JSON has more fields). */
export type LHRAudit = {
  id: string;
  title: string;
  description: string;
  score: number | null;
  scoreDisplayMode: string;
  displayValue?: string;
  numericValue?: number;
  details?: unknown;
};

export type LHRCategory = {
  id?: string;
  score: number | null;
  auditRefs: { id: string; weight?: number; group?: string }[];
};

export type LHR = {
  categories?: Record<string, LHRCategory>;
  audits?: Record<string, LHRAudit>;
  finalUrl?: string;
  fetchTime?: string;
  configSettings?: {
    onlyCategories?: string[] | null;
    formFactor?: string;
  };
};

export type IssueRecord = {
  auditId: string;
  category: string;
  title: string;
  description: string;
  score: number | null;
  scoreDisplayMode: string;
  displayValue?: string;
  numericValue?: number;
  detailsSnippet: unknown;
  mappedPaths: string[];
};

export type ScanMeta = {
  url: string;
  startedAt: string;
  finishedAt: string;
  projectRoot: string;
  outputDir: string;
  onlyCategories: string[];
  mobile: boolean;
  categoryScores: Record<string, number | null>;
};

export type ScanArtifacts = {
  meta: ScanMeta;
  reportPath: string;
  issuesPath: string;
  promptsPath: string;
  lhr: LHR;
  issues: IssueRecord[];
  promptsMarkdown: string;
};
