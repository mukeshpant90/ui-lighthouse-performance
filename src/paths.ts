import path from "node:path";
import { DEFAULT_OUTPUT_DIR } from "./constants.js";

export function resolveOutputDir(projectRoot: string, outputDir?: string): string {
  const rel = outputDir?.trim() || DEFAULT_OUTPUT_DIR;
  return path.isAbsolute(rel) ? rel : path.join(projectRoot, rel);
}

export function artifactPath(outputDir: string, name: string): string {
  return path.join(outputDir, name);
}
