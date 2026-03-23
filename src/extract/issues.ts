import type { LHRAudit, LHR, IssueRecord } from "../types.js";
import { mapAuditToPaths } from "../map/next-mapper.js";

function hasUsefulDetails(audit: LHRAudit): boolean {
  const d = audit.details as { items?: unknown[] } | undefined;
  return !!(d && Array.isArray(d.items) && d.items.length > 0);
}

/** Whether this audit should appear in issues / fix prompts. */
export function shouldIncludeAudit(audit: LHRAudit): boolean {
  const mode = audit.scoreDisplayMode;
  if (mode === "notApplicable") return false;
  if (mode === "error") return true;
  if (mode === "manual") return hasUsefulDetails(audit) || Boolean(audit.description);
  if (typeof audit.score === "number" && audit.score < 1) return true;
  if (mode === "informative" && hasUsefulDetails(audit)) return true;
  return false;
}

export function isFailingAudit(audit: LHRAudit): boolean {
  if (audit.scoreDisplayMode === "notApplicable") return false;
  if (audit.scoreDisplayMode === "error") return true;
  if (typeof audit.score === "number" && audit.score < 1) return true;
  if (audit.scoreDisplayMode === "manual") return true;
  if (audit.scoreDisplayMode === "informative" && hasUsefulDetails(audit))
    return true;
  return false;
}

function trimDetails(details: unknown, maxItems = 25): unknown {
  if (!details || typeof details !== "object") return details;
  const d = details as { items?: unknown[] };
  if (!Array.isArray(d.items)) return details;
  return {
    ...d,
    items: d.items.slice(0, maxItems),
    _truncated: d.items.length > maxItems,
    _totalItems: d.items.length,
  };
}

/**
 * Build issue records from LHR (one row per audit id, first category wins for label).
 */
export async function extractIssues(
  lhr: LHR,
  projectRoot: string,
): Promise<IssueRecord[]> {
  const categories = lhr.categories ?? {};
  const audits = lhr.audits ?? {};
  const byId = new Map<string, { category: string; weight: number }>();

  for (const [categoryId, cat] of Object.entries(categories)) {
    for (const ref of cat.auditRefs ?? []) {
      const w = ref.weight ?? 1;
      const prev = byId.get(ref.id);
      if (!prev || w > prev.weight) {
        byId.set(ref.id, { category: categoryId, weight: w });
      }
    }
  }

  const out: IssueRecord[] = [];
  for (const [auditId, meta] of byId) {
    const audit = audits[auditId];
    if (!audit) continue;
    if (!shouldIncludeAudit(audit)) continue;

    const mappedPaths = await mapAuditToPaths(projectRoot, lhr, audit.details);
    out.push({
      auditId,
      category: meta.category,
      title: audit.title,
      description: audit.description,
      score: audit.score,
      scoreDisplayMode: audit.scoreDisplayMode,
      displayValue: audit.displayValue,
      numericValue: audit.numericValue,
      detailsSnippet: trimDetails(audit.details),
      mappedPaths,
    });
  }

  out.sort((a, b) => {
    const sa = a.score ?? 1;
    const sb = b.score ?? 1;
    if (sa !== sb) return sa - sb;
    return a.auditId.localeCompare(b.auditId);
  });
  return out;
}

export function filterIssuesByFailing(
  issues: IssueRecord[],
  lhr: LHR,
): IssueRecord[] {
  const audits = lhr.audits ?? {};
  return issues.filter((i) => {
    const a = audits[i.auditId];
    return a ? isFailingAudit(a) : true;
  });
}

export type AuditSummary = {
  id: string;
  category: string;
  title: string;
  score: number | null;
  scoreDisplayMode: string;
  displayValue?: string;
};

/**
 * Summaries for MCP `lighthouse_list_audits` (dedupes audit ids across categories).
 */
export function listAuditSummaries(
  lhr: LHR,
  options: { category?: string; failingOnly: boolean; limit: number },
): AuditSummary[] {
  const audits = lhr.audits ?? {};
  const categories = lhr.categories ?? {};
  const catIds = options.category
    ? [options.category]
    : Object.keys(categories);
  const out: AuditSummary[] = [];
  const seen = new Set<string>();

  for (const cid of catIds) {
    const cat = categories[cid];
    if (!cat) continue;
    for (const ref of cat.auditRefs ?? []) {
      if (seen.has(ref.id)) continue;
      seen.add(ref.id);
      const a = audits[ref.id];
      if (!a) continue;
      if (options.failingOnly && !isFailingAudit(a)) continue;
      out.push({
        id: ref.id,
        category: cid,
        title: a.title,
        score: a.score,
        scoreDisplayMode: a.scoreDisplayMode,
        displayValue: a.displayValue,
      });
      if (out.length >= options.limit) return out;
    }
  }
  return out;
}
