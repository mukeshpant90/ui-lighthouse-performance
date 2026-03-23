import type { IssueRecord, LHR } from "../types.js";

function formatDetailsSnippet(snippet: unknown): string {
  try {
    return JSON.stringify(snippet, null, 2).slice(0, 8000);
  } catch {
    return String(snippet);
  }
}

/**
 * One Cursor-ready block per issue (paste into agent).
 */
export function buildCursorPromptsMarkdown(
  issues: IssueRecord[],
  lhr: LHR,
): string {
  const lines: string[] = [
    "# Lighthouse — Cursor fix prompts",
    "",
    `**Final URL:** ${lhr.finalUrl ?? "unknown"}`,
    `**Fetch time:** ${lhr.fetchTime ?? "unknown"}`,
    "",
    "Fix one block at a time. Prefer editing the listed files; if paths are guesses, search the repo using URLs or strings from the evidence.",
    "",
  ];

  for (const issue of issues) {
    lines.push("---", "");
    lines.push(`## ${issue.auditId}`);
    lines.push("");
    lines.push(`**Category:** ${issue.category}`);
    lines.push(`**Title:** ${issue.title}`);
    lines.push(
      `**Score:** ${issue.score === null ? "n/a" : issue.score} (${issue.scoreDisplayMode})`,
    );
    if (issue.displayValue) lines.push(`**Display:** ${issue.displayValue}`);
    if (issue.numericValue !== undefined)
      lines.push(`**Numeric:** ${issue.numericValue}`);
    lines.push("");
    lines.push("### Description (from Lighthouse)");
    lines.push(issue.description);
    lines.push("");
    lines.push("### Evidence (trimmed details)");
    lines.push("```json");
    lines.push(formatDetailsSnippet(issue.detailsSnippet));
    lines.push("```");
    lines.push("");
    lines.push("### Likely project files");
    if (issue.mappedPaths.length) {
      for (const p of issue.mappedPaths) lines.push(`- \`${p}\``);
    } else {
      lines.push(
        "- *(none auto-mapped)* — search the codebase for script URLs, image names, or selectors from the evidence above.",
      );
    }
    lines.push("");
    lines.push("### Task for Cursor");
    lines.push(
      `1. Open the files above (or locate the correct files) for audit \`${issue.auditId}\`.`,
    );
    lines.push(
      "2. Apply changes that address the Lighthouse finding while keeping behavior and a11y intact.",
    );
    lines.push(
      "3. Re-run `lighthouse-mcp scan` (or MCP `lighthouse_run`) to confirm the audit improves.",
    );
    lines.push("");
  }

  return lines.join("\n");
}
