import { runScan } from "./scan-runner.js";
import { resolveOnlyCategories } from "./categories.js";

function printHelp(): void {
  console.log(`lighthouse-mcp scan — run Lighthouse against a local URL

Usage:
  lighthouse-mcp scan [options]

Options:
  --url <url>              Target URL (default: http://localhost:3000)
  --project-root <path>    Project root (default: cwd)
  --output-dir <path>      Artifact directory (default: .lighthouse-mcp)
  --mobile                 Mobile form factor (default: desktop)
  --include-pwa            Add Lighthouse PWA category
  --performance-only       Only run performance category
  --categories <list>      Comma-separated categories (overrides default set)
  --fixture <path>         Load LHR JSON instead of running Chrome (tests)
  -h, --help               Show help
`);
}

export type ParsedScanArgs = {
  url: string;
  projectRoot: string;
  outputDir?: string;
  mobile: boolean;
  includePwa: boolean;
  performanceOnly: boolean;
  categories?: string;
  fixture?: string;
};

export function parseScanArgv(argv: string[]): ParsedScanArgs | "help" | null {
  const args = argv.slice(2);
  if (args.length === 0 || args[0] !== "scan") return null;
  if (args.includes("-h") || args.includes("--help")) return "help";

  const out: ParsedScanArgs = {
    url: "http://localhost:3000",
    projectRoot: process.cwd(),
    mobile: false,
    includePwa: false,
    performanceOnly: false,
  };

  for (let i = 1; i < args.length; i++) {
    const a = args[i];
    if (a === "--url" && args[i + 1]) {
      out.url = args[++i];
    } else if (a === "--project-root" && args[i + 1]) {
      out.projectRoot = args[++i];
    } else if (a === "--output-dir" && args[i + 1]) {
      out.outputDir = args[++i];
    } else if (a === "--categories" && args[i + 1]) {
      out.categories = args[++i];
    } else if (a === "--fixture" && args[i + 1]) {
      out.fixture = args[++i];
    } else if (a === "--mobile") {
      out.mobile = true;
    } else if (a === "--include-pwa") {
      out.includePwa = true;
    } else if (a === "--performance-only") {
      out.performanceOnly = true;
    } else {
      console.error(`Unknown argument: ${a}`);
      return "help";
    }
  }
  return out;
}

export async function runCli(argv: string[]): Promise<void> {
  const parsed = parseScanArgv(argv);
  if (parsed === null) {
    console.error('Expected subcommand "scan". Use --help for usage.');
    process.exitCode = 1;
    return;
  }
  if (parsed === "help") {
    printHelp();
    return;
  }

  const onlyCategories = resolveOnlyCategories({
    performanceOnly: parsed.performanceOnly,
    includePwa: parsed.includePwa,
    categories: parsed.categories,
  });

  try {
    const result = await runScan({
      url: parsed.url,
      projectRoot: parsed.projectRoot,
      outputDir: parsed.outputDir,
      mobile: parsed.mobile,
      onlyCategories,
      fixtureReportPath: parsed.fixture,
    });
    console.log(JSON.stringify(result.meta, null, 2));
    console.error("\nArtifacts:");
    console.error(`  ${result.reportPath}`);
    console.error(`  ${result.issuesPath}`);
    console.error(`  ${result.promptsPath}`);
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  }
}
