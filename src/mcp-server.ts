import fs from "node:fs/promises";
import path from "node:path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { MAX_INLINE_LHR_BYTES } from "./constants.js";
import { resolveOnlyCategories } from "./categories.js";
import {
  extractIssues,
  filterIssuesByFailing,
  listAuditSummaries,
} from "./extract/issues.js";
import { artifactPath, resolveOutputDir } from "./paths.js";
import { ARTIFACT_REPORT } from "./constants.js";
import { buildCursorPromptsMarkdown } from "./prompts/build-prompts.js";
import { readLastScanFromDir, runScan } from "./scan-runner.js";

function textResult(data: unknown): { content: { type: "text"; text: string }[] } {
  const text =
    typeof data === "string" ? data : JSON.stringify(data, null, 2);
  return { content: [{ type: "text", text }] };
}

export async function startMcpServer(): Promise<void> {
  const server = new McpServer(
    {
      name: "lighthouse-mcp",
      version: "0.1.0",
    },
    {
      instructions:
        "Local Lighthouse MCP: run lighthouse_run against localhost, then use lighthouse_list_audits, lighthouse_get_audit, and lighthouse_build_fix_prompts to fix issues. Full LHR is saved under .lighthouse-mcp/report.json by default.",
    },
  );

  server.registerTool(
    "lighthouse_run",
    {
      description:
        "Probe URL, run Lighthouse (official npm), write report.json, issues.json, cursor-prompts.md under outputDir. Default categories: performance, accessibility, best-practices, seo.",
      inputSchema: z.object({
        url: z.string().default("http://localhost:3000"),
        projectRoot: z.string().default(process.cwd()),
        outputDir: z.string().optional(),
        mobile: z.boolean().default(false),
        includePwa: z.boolean().default(false),
        performanceOnly: z.boolean().default(false),
        categories: z
          .string()
          .optional()
          .describe("Comma-separated Lighthouse categories"),
      }),
    },
    async (args) => {
      const onlyCategories = resolveOnlyCategories({
        performanceOnly: args.performanceOnly,
        includePwa: args.includePwa,
        categories: args.categories,
      });
      const result = await runScan({
        url: args.url,
        projectRoot: args.projectRoot,
        outputDir: args.outputDir,
        mobile: args.mobile,
        onlyCategories,
      });
      return textResult({
        ok: true,
        meta: result.meta,
        paths: {
          report: result.reportPath,
          issues: result.issuesPath,
          prompts: result.promptsPath,
        },
        issueCount: result.issues.length,
      });
    },
  );

  server.registerTool(
    "lighthouse_get_category_scores",
    {
      description:
        "Read category scores from the last scan artifacts in outputDir.",
      inputSchema: z.object({
        projectRoot: z.string().default(process.cwd()),
        outputDir: z.string().optional(),
      }),
    },
    async (args) => {
      const dir = resolveOutputDir(args.projectRoot, args.outputDir);
      const { meta, lhr } = await readLastScanFromDir(dir);
      if (!meta && !lhr) {
        return textResult({
          error: "No scan found. Run lighthouse_run first.",
          outputDir: dir,
        });
      }
      return textResult({
        categoryScores: meta?.categoryScores ?? null,
        categoriesFromLhr: lhr?.categories
          ? Object.fromEntries(
              Object.entries(lhr.categories).map(([k, v]) => [k, v.score]),
            )
          : null,
        fetchTime: lhr?.fetchTime,
        finalUrl: lhr?.finalUrl,
      });
    },
  );

  server.registerTool(
    "lighthouse_list_audits",
    {
      description:
        "List audits from the last report.json with optional category filter.",
      inputSchema: z.object({
        projectRoot: z.string().default(process.cwd()),
        outputDir: z.string().optional(),
        category: z.string().optional(),
        failingOnly: z.boolean().default(true),
        limit: z.number().int().positive().max(500).default(100),
      }),
    },
    async (args) => {
      const dir = resolveOutputDir(args.projectRoot, args.outputDir);
      const { lhr } = await readLastScanFromDir(dir);
      if (!lhr) {
        return textResult({
          error: "No report.json found. Run lighthouse_run first.",
          outputDir: dir,
        });
      }
      const audits = listAuditSummaries(lhr, {
        category: args.category,
        failingOnly: args.failingOnly,
        limit: args.limit,
      });
      return textResult({ count: audits.length, audits });
    },
  );

  server.registerTool(
    "lighthouse_get_audit",
    {
      description:
        "Return the full Lighthouse audit object from the last report.json (same JSON as in LHR).",
      inputSchema: z.object({
        projectRoot: z.string().default(process.cwd()),
        outputDir: z.string().optional(),
        auditId: z.string(),
      }),
    },
    async (args) => {
      const dir = resolveOutputDir(args.projectRoot, args.outputDir);
      const { lhr } = await readLastScanFromDir(dir);
      if (!lhr?.audits?.[args.auditId]) {
        return textResult({
          error: `Audit not found: ${args.auditId}`,
          outputDir: dir,
        });
      }
      return textResult(lhr.audits[args.auditId]);
    },
  );

  server.registerTool(
    "lighthouse_build_fix_prompts",
    {
      description:
        "Build Cursor-ready markdown prompts from last scan; optional audit id filter and max count.",
      inputSchema: z.object({
        projectRoot: z.string().default(process.cwd()),
        outputDir: z.string().optional(),
        auditIds: z.array(z.string()).optional(),
        failingOnly: z.boolean().default(true),
        maxAudits: z.number().int().positive().max(200).default(50),
      }),
    },
    async (args) => {
      const dir = resolveOutputDir(args.projectRoot, args.outputDir);
      const root = path.resolve(args.projectRoot);
      const { lhr, issues } = await readLastScanFromDir(dir);
      if (!lhr) {
        return textResult({
          error: "No report.json found. Run lighthouse_run first.",
          outputDir: dir,
        });
      }
      let selected =
        issues.length > 0 ? issues : await extractIssues(lhr, root);
      if (selected.length === 0) {
        return textResult({
          error: "No issues extracted from LHR.",
          outputDir: dir,
        });
      }
      if (args.failingOnly) {
        selected = filterIssuesByFailing(selected, lhr);
      }
      if (args.auditIds?.length) {
        const set = new Set(args.auditIds);
        selected = selected.filter((i) => set.has(i.auditId));
      }
      selected = selected.slice(0, args.maxAudits);
      const md = buildCursorPromptsMarkdown(selected, lhr);
      return textResult({ markdown: md, auditCount: selected.length });
    },
  );

  server.registerTool(
    "lighthouse_get_artifacts",
    {
      description: "Paths to report.json, issues.json, cursor-prompts.md, meta.json.",
      inputSchema: z.object({
        projectRoot: z.string().default(process.cwd()),
        outputDir: z.string().optional(),
      }),
    },
    async (args) => {
      const dir = resolveOutputDir(args.projectRoot, args.outputDir);
      const { reportPath, issuesPath, promptsPath, meta } =
        await readLastScanFromDir(dir);
      return textResult({
        outputDir: dir,
        meta,
        paths: { reportPath, issuesPath, promptsPath },
      });
    },
  );

  server.registerTool(
    "lighthouse_get_report_json",
    {
      description:
        "Return full LHR JSON if under size cap; otherwise return path to report.json only.",
      inputSchema: z.object({
        projectRoot: z.string().default(process.cwd()),
        outputDir: z.string().optional(),
      }),
    },
    async (args) => {
      const dir = resolveOutputDir(args.projectRoot, args.outputDir);
      const reportPath = artifactPath(dir, ARTIFACT_REPORT);
      try {
        const st = await fs.stat(reportPath);
        if (st.size > MAX_INLINE_LHR_BYTES) {
          return textResult({
            inline: false,
            reason: `report.json is ${st.size} bytes (max ${MAX_INLINE_LHR_BYTES})`,
            path: reportPath,
          });
        }
        const raw = await fs.readFile(reportPath, "utf8");
        return textResult({ inline: true, lhr: JSON.parse(raw) });
      } catch {
        return textResult({
          error: "report.json not found",
          path: reportPath,
        });
      }
    },
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
