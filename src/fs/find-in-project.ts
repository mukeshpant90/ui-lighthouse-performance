import path from "node:path";
import fs from "node:fs/promises";
import fg from "fast-glob";

const CODE_GLOB = "**/*.{tsx,ts,jsx,js,mjs,cjs}";

function ignoreDir(segment: string): boolean {
  return (
    segment === "node_modules" ||
    segment === "build" ||
    segment === ".next" ||
    segment === "dist" ||
    segment === ".git"
  );
}

export async function fileExists(abs: string): Promise<boolean> {
  try {
    const st = await fs.stat(abs);
    return st.isFile();
  } catch {
    return false;
  }
}

/** Return project-relative paths that contain `needle` (substring). */
export async function searchStringInProject(
  projectRoot: string,
  needle: string,
  maxResults = 12,
): Promise<string[]> {
  if (!needle || needle.length < 2) return [];
  const files = await fg(CODE_GLOB, {
    cwd: projectRoot,
    ignore: ["**/node_modules/**", "**/.next/**", "**/build/**", "**/dist/**"],
    absolute: false,
    stats: false,
  });
  const hits: string[] = [];
  for (const rel of files) {
    const first = rel.split(path.sep)[0];
    if (first && ignoreDir(first)) continue;
    try {
      const content = await fs.readFile(path.join(projectRoot, rel), "utf8");
      if (content.includes(needle)) hits.push(rel);
    } catch {
      continue;
    }
    if (hits.length >= maxResults) break;
  }
  return hits;
}

/** Find files under `public/` matching basename. */
export async function findPublicAsset(
  projectRoot: string,
  basename: string,
): Promise<string[]> {
  if (!basename) return [];
  const matches = await fg(`**/public/**/${basename}`, {
    cwd: projectRoot,
    ignore: ["**/node_modules/**"],
    absolute: false,
  });
  return matches.slice(0, 8);
}
