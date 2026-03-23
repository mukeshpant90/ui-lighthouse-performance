export const DEFAULT_OUTPUT_DIR = ".lighthouse-mcp";

export const DEFAULT_CATEGORIES = [
  "performance",
  "accessibility",
  "best-practices",
  "seo",
] as const;

export const PWA_CATEGORY = "pwa";

export const ARTIFACT_REPORT = "report.json";
export const ARTIFACT_ISSUES = "issues.json";
export const ARTIFACT_PROMPTS = "cursor-prompts.md";
export const ARTIFACT_META = "meta.json";

/** Max JSON size (bytes) to inline in MCP `lighthouse_get_report_json`. */
export const MAX_INLINE_LHR_BYTES = 512 * 1024;
