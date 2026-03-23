#!/usr/bin/env node
import { runCli } from "./cli.js";
import { startMcpServer } from "./mcp-server.js";

const argv = process.argv;
if (argv[2] === "scan") {
  await runCli(argv);
} else {
  await startMcpServer();
}
