import assert from "node:assert";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import {
  extractIssues,
  listAuditSummaries,
  shouldIncludeAudit,
} from "../extract/issues.js";
import { buildCursorPromptsMarkdown } from "../prompts/build-prompts.js";
import type { LHR } from "../types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(__dirname, "..", "..");
const fixturePath = path.join(
  repoRoot,
  "test",
  "fixtures",
  "minimal-lhr.json",
);

test("shouldIncludeAudit matches fixture audits", async () => {
  const raw = await readFile(fixturePath, "utf8");
  const lhr = JSON.parse(raw) as LHR;
  const audits = lhr.audits!;
  assert.strictEqual(shouldIncludeAudit(audits["unused-javascript"]!), true);
  assert.strictEqual(shouldIncludeAudit(audits["first-contentful-paint"]!), false);
  assert.strictEqual(shouldIncludeAudit(audits["color-contrast"]!), true);
});

test("extractIssues and listAuditSummaries", async () => {
  const raw = await readFile(fixturePath, "utf8");
  const lhr = JSON.parse(raw) as LHR;
  const projectRoot = repoRoot;
  const issues = await extractIssues(lhr, projectRoot);
  assert.ok(issues.length >= 2);
  const ids = issues.map((i) => i.auditId).sort();
  assert.ok(ids.includes("color-contrast"));
  assert.ok(ids.includes("unused-javascript"));

  const listed = listAuditSummaries(lhr, {
    failingOnly: true,
    limit: 50,
  });
  assert.ok(listed.some((a) => a.id === "unused-javascript"));

  const md = buildCursorPromptsMarkdown(issues, lhr);
  assert.match(md, /Reduce unused JavaScript/);
  assert.match(md, /color-contrast/);
});
