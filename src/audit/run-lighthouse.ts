import lighthouse from "lighthouse";
import chromeLauncher from "chrome-launcher";
import type { LHR } from "../types.js";

export type RunLighthouseOptions = {
  url: string;
  onlyCategories: string[];
  mobile: boolean;
};

export async function runLighthouseAudit(
  options: RunLighthouseOptions,
): Promise<LHR> {
  const chrome = await chromeLauncher.launch({
    chromeFlags: ["--headless", "--no-sandbox", "--disable-gpu"],
  });
  try {
    const flags = {
      logLevel: "error" as const,
      port: chrome.port,
      onlyCategories: options.onlyCategories,
      output: "json" as const,
      ...(options.mobile
        ? { formFactor: "mobile" as const }
        : {
            formFactor: "desktop" as const,
            screenEmulation: { disabled: true as const },
          }),
    };
    const runnerResult = await lighthouse(options.url, flags);
    if (!runnerResult?.lhr) {
      throw new Error("Lighthouse returned no LHR");
    }
    return runnerResult.lhr as LHR;
  } finally {
    await chrome.kill();
  }
}

export async function loadLhrFromFixture(path: string): Promise<LHR> {
  const { readFile } = await import("node:fs/promises");
  const raw = await readFile(path, "utf8");
  return JSON.parse(raw) as LHR;
}
