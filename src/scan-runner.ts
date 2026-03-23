import fs from "node:fs/promises";
import path from "node:path";
import { probeUrl } from "./audit/probe.js";
import { runLighthouseAudit, loadLhrFromFixture } from "./audit/run-lighthouse.js";
import {
  ARTIFACT_ISSUES,
  ARTIFACT_META,
  ARTIFACT_PROMPTS,
  ARTIFACT_REPORT,
} from "./constants.js";
import { extractIssues } from "./extract/issues.js";
import { buildCursorPromptsMarkdown } from "./prompts/build-prompts.js";
import { artifactPath, resolveOutputDir } from "./paths.js";
import type { LHR, ScanArtifacts, ScanMeta } from "./types.js";

export type ScanOptions = {
  url: string;
  projectRoot: string;
  outputDir?: string;
  mobile: boolean;
  onlyCategories: string[];
  /** When set, skip probe + Chrome (tests). */
  fixtureReportPath?: string;
};

function categoryScores(lhr: LHR): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  for (const [id, cat] of Object.entries(lhr.categories ?? {})) {
    out[id] = cat.score;
  }
  return out;
}

export async function runScan(options: ScanOptions): Promise<ScanArtifacts> {
  const projectRoot = path.resolve(options.projectRoot);
  const startedAt = new Date().toISOString();
  const outDir = resolveOutputDir(projectRoot, options.outputDir);
  await fs.mkdir(outDir, { recursive: true });

  let lhr: LHR;
  if (options.fixtureReportPath) {
    const abs = path.isAbsolute(options.fixtureReportPath)
      ? options.fixtureReportPath
      : path.join(projectRoot, options.fixtureReportPath);
    lhr = await loadLhrFromFixture(abs);
  } else {
    const probe = await probeUrl(options.url);
    if (!probe.ok) {
      throw new Error(probe.message);
    }
    lhr = await runLighthouseAudit({
      url: options.url,
      onlyCategories: options.onlyCategories,
      mobile: options.mobile,
    });
  }

  const issues = await extractIssues(lhr, projectRoot);
  const promptsMarkdown = buildCursorPromptsMarkdown(issues, lhr);
  const finishedAt = new Date().toISOString();

  const reportPath = artifactPath(outDir, ARTIFACT_REPORT);
  const issuesPath = artifactPath(outDir, ARTIFACT_ISSUES);
  const promptsPath = artifactPath(outDir, ARTIFACT_PROMPTS);
  const metaPath = artifactPath(outDir, ARTIFACT_META);

  await fs.writeFile(reportPath, JSON.stringify(lhr), "utf8");
  await fs.writeFile(issuesPath, JSON.stringify(issues, null, 2), "utf8");
  await fs.writeFile(promptsPath, promptsMarkdown, "utf8");

  const meta: ScanMeta = {
    url: options.url,
    startedAt,
    finishedAt,
    projectRoot,
    outputDir: outDir,
    onlyCategories: options.onlyCategories,
    mobile: options.mobile,
    categoryScores: categoryScores(lhr),
  };
  await fs.writeFile(metaPath, JSON.stringify(meta, null, 2), "utf8");

  return {
    meta,
    reportPath,
    issuesPath,
    promptsPath,
    lhr,
    issues,
    promptsMarkdown,
  };
}

export async function readLastScanFromDir(
  outputDir: string,
): Promise<{
  meta: ScanMeta | null;
  lhr: LHR | null;
  issues: import("./types.js").IssueRecord[];
  promptsMarkdown: string;
  reportPath: string;
  issuesPath: string;
  promptsPath: string;
}> {
  const reportPath = artifactPath(outputDir, ARTIFACT_REPORT);
  const issuesPath = artifactPath(outputDir, ARTIFACT_ISSUES);
  const promptsPath = artifactPath(outputDir, ARTIFACT_PROMPTS);
  const metaPath = artifactPath(outputDir, ARTIFACT_META);

  let meta: ScanMeta | null = null;
  let lhr: LHR | null = null;
  let issues: import("./types.js").IssueRecord[] = [];
  let promptsMarkdown = "";

  try {
    meta = JSON.parse(await fs.readFile(metaPath, "utf8")) as ScanMeta;
  } catch {
    /* no meta */
  }
  try {
    lhr = JSON.parse(await fs.readFile(reportPath, "utf8")) as LHR;
  } catch {
    /* no report */
  }
  try {
    issues = JSON.parse(await fs.readFile(issuesPath, "utf8")) as import("./types.js").IssueRecord[];
  } catch {
    /* no issues */
  }
  try {
    promptsMarkdown = await fs.readFile(promptsPath, "utf8");
  } catch {
    /* no prompts */
  }

  return {
    meta,
    lhr,
    issues,
    promptsMarkdown,
    reportPath,
    issuesPath,
    promptsPath,
  };
}
