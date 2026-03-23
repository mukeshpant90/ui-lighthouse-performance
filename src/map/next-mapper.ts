import path from "node:path";
import { fileExists, findPublicAsset, searchStringInProject } from "../fs/find-in-project.js";
import type { LHR } from "../types.js";

function tryParseUrl(u: string): URL | null {
  try {
    return new URL(u);
  } catch {
    return null;
  }
}

/** Candidate Next.js routes for a URL pathname (project-relative). */
export function pathnameToRouteCandidates(pathname: string): string[] {
  const normalized = pathname.split("?")[0] ?? "/";
  const noHash = normalized.split("#")[0] ?? "/";
  let p = noHash.startsWith("/") ? noHash.slice(1) : noHash;
  p = p.replace(/\/$/, "");
  const segments = p.split("/").filter(Boolean);

  const candidates: string[] = [];
  if (segments.length === 0) {
    candidates.push(
      "app/page.tsx",
      "app/page.jsx",
      "src/app/page.tsx",
      "src/app/page.jsx",
      "pages/index.tsx",
      "pages/index.jsx",
    );
    return candidates;
  }

  const appJoin = path.join("app", ...segments, "page.tsx");
  const appJoinJsx = appJoin.replace(/\.tsx$/, ".jsx");
  const srcApp = path.join("src", "app", ...segments, "page.tsx");
  const srcAppJsx = srcApp.replace(/\.tsx$/, ".jsx");
  candidates.push(appJoin, appJoinJsx, srcApp, srcAppJsx);

  const flat = segments.join("/");
  candidates.push(
    `pages/${flat}.tsx`,
    `pages/${flat}.jsx`,
    `src/pages/${flat}.tsx`,
    `src/pages/${flat}.jsx`,
  );
  if (segments.length === 1) {
    candidates.push(
      `pages/${segments[0]}/index.tsx`,
      `src/pages/${segments[0]}/index.tsx`,
    );
  }
  return candidates;
}

function collectUrlsFromDetails(details: unknown): string[] {
  if (!details || typeof details !== "object") return [];
  const d = details as { items?: unknown[]; headings?: unknown[] };
  const urls: string[] = [];
  if (Array.isArray(d.items)) {
    for (const item of d.items) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      for (const key of ["url", "source", "scriptUrl", "urlFragment"]) {
        const v = row[key];
        if (typeof v === "string" && v.startsWith("http")) urls.push(v);
      }
    }
  }
  return [...new Set(urls)];
}

/**
 * Map LHR final URL + audit details to likely source paths (existence-checked).
 */
export async function mapAuditToPaths(
  projectRoot: string,
  lhr: LHR,
  details: unknown,
): Promise<string[]> {
  const found = new Set<string>();
  const urls = collectUrlsFromDetails(details);
  const finalBase = lhr.finalUrl ? tryParseUrl(lhr.finalUrl) : null;

  for (const u of urls) {
    const parsed = tryParseUrl(u);
    if (!parsed) continue;
    if (finalBase && parsed.origin !== finalBase.origin) continue;
    const candidates = pathnameToRouteCandidates(parsed.pathname);
    for (const rel of candidates) {
      const abs = path.join(projectRoot, rel);
      if (await fileExists(abs)) found.add(rel);
    }
    const lastSeg = path.basename(parsed.pathname);
    if (lastSeg && lastSeg.includes(".")) {
      const pub = await findPublicAsset(projectRoot, lastSeg);
      for (const rel of pub) found.add(rel);
    }
  }

  const scriptLike = urls.find((u) => u.includes(".js") || u.includes("_next"));
  if (scriptLike) {
    const base = path.basename(scriptLike.split("?")[0] ?? "");
    if (base && base.length > 3) {
      const hits = await searchStringInProject(projectRoot, base, 6);
      for (const h of hits) found.add(h);
    }
  }

  return [...found];
}
