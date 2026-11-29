#!/usr/bin/env node
import { startCanvaseMcpServer } from "./server.js";

try {
  await startCanvaseMcpServer();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`[canvase-mcp] ${message}\n`);
  process.exit(1);
}
