# lighthouse-mcp

Local [Model Context Protocol](https://modelcontextprotocol.io) server that runs the official [Lighthouse](https://github.com/GoogleChrome/lighthouse) npm package against your app (typically `http://localhost:3000`), writes the **full LHR** to disk, and exposes tools to list audits, fetch audit JSON, and generate **Cursor-ready fix prompts** with lightweight Next.js file hints.

## Requirements

- Node.js 20+
- Chrome/Chromium (for real audits; tests use a JSON fixture only)

## Install & build

```bash
npm install
npm run build
```

## CLI

```bash
# Default URL http://localhost:3000 — ensure your dev server is running
./build/index.js scan

# Options
./build/index.js scan --url http://localhost:3000/dashboard --mobile
./build/index.js scan --performance-only
./build/index.js scan --include-pwa
./build/index.js scan --categories performance,seo
./build/index.js scan --output-dir .lighthouse-mcp --project-root /path/to/next-app

# Offline / CI (no Chrome): load an existing LHR JSON
./build/index.js scan --fixture ./my-report.json --project-root /path/to/next-app
```

Artifacts (default directory `.lighthouse-mcp/`):

- `report.json` — full Lighthouse result (LHR)
- `issues.json` — normalized issues + mapped paths
- `cursor-prompts.md` — paste-friendly blocks for Cursor
- `meta.json` — run metadata and category scores

## Cursor MCP configuration

Point Cursor at the **built** entry (after `npm run build`):

```json
{
  "mcpServers": {
    "lighthouse-mcp": {
      "command": "node",
      "args": ["/absolute/path/to/ui-lighthouse-performance/build/index.js"],
      "cwd": "/absolute/path/to/your-next-app"
    }
  }
}
```

- With a global or `npx` install, you can use `"command": "lighthouse-mcp"` and `"args": []` instead.
- `cwd` should be your Next.js project root so file mapping searches the right tree.

### Tools

| Tool | Purpose |
|------|---------|
| `lighthouse_run` | Run Lighthouse; write `report.json`, `issues.json`, `cursor-prompts.md` |
| `lighthouse_get_category_scores` | Category scores from last run |
| `lighthouse_list_audits` | List audits (`failingOnly`, optional `category`, `limit`) |
| `lighthouse_get_audit` | Full audit object by `auditId` |
| `lighthouse_build_fix_prompts` | Markdown prompts (`auditIds`, `maxAudits`, `failingOnly`) |
| `lighthouse_get_artifacts` | Paths to artifact files |
| `lighthouse_get_report_json` | Inline LHR if small enough; else path only |

## Default Lighthouse categories

By default: `performance`, `accessibility`, `best-practices`, `seo`. Add PWA with `--include-pwa` or MCP `includePwa: true`.

## Tests

```bash
npm test
```

Uses `test/fixtures/minimal-lhr.json` (no Chrome).

## License

MIT
