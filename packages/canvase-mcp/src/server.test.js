import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

const CLI = fileURLToPath(new URL("./cli.js", import.meta.url));

let gateway;
let baseUrl;
const calls = [];

function readJsonLines(stream, onMessage) {
  let buffer = "";
  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    let index;
    while ((index = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line) {
        continue;
      }
      onMessage(JSON.parse(line));
    }
  });
}

async function startMcp(options = {}) {
  const { env = {}, clientCapabilities = {}, elicit } = options;
  const child = spawn(process.execPath, [CLI], {
    env: {
      ...process.env,
      CANVASE_BASE_URL: baseUrl,
      CANVASE_TOKEN: "cvs_test_token",
      CANVASE_CANVAS_ID: "canvas-test",
      ...env,
    },
    stdio: ["pipe", "pipe", "pipe"],
  });
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });

  const pending = new Map();
  let nextId = 1;
  readJsonLines(child.stdout, (message) => {
    // Requests initiated by the server (e.g. elicitation) need a client reply.
    if (message && typeof message.method === "string") {
      const reply = elicit
        ? elicit(message)
        : { action: "decline" };
      child.stdin.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: message.id, result: reply })}\n`,
      );
      return;
    }
    const resolve = pending.get(message.id);
    if (resolve) {
      pending.delete(message.id);
      resolve(message);
    }
  });

  const request = (method, params) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`MCP request timed out: ${method}`));
      }, 15_000);
      pending.set(id, (message) => {
        clearTimeout(timer);
        resolve(message);
      });
      child.stdin.write(
        `${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`,
      );
    });

  const notify = (method) =>
    child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method })}\n`);

  const init = await request("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: clientCapabilities,
    clientInfo: { name: "canvase-mcp-test", version: "1.0.0" },
  });
  assert.equal(init.result.serverInfo.name, "canvase-canvas");
  notify("notifications/initialized");

  const call = async (name, args) => {
    const response = await request("tools/call", { name, arguments: args });
    return response.result;
  };

  return {
    child,
    request,
    call,
    stop: () =>
      new Promise((resolve) => {
        child.once("exit", resolve);
        child.kill();
      }),
    stderr: () => stderr,
  };
}

before(async () => {
  gateway = http.createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk.toString();
    });
    request.on("end", () => {
      const tool = request.url?.split("/").pop() ?? "";
      calls.push({
        url: request.url,
        auth: request.headers.authorization,
        body: body ? JSON.parse(body) : null,
      });

      const send = (status, payload) => {
        response.writeHead(status, { "content-type": "application/json" });
        response.end(JSON.stringify(payload));
      };

      switch (tool) {
        case "canvas_get":
          send(200, { ok: true, data: { title: "Mock canvas", version: 7 } });
          return;
        case "canvas_add_node":
          send(409, { error: "Version conflict" });
          return;
        case "canvas_run":
          send(200, { ok: true, data: { runId: "run-test", mode: "node" } });
          return;
        case "canvas_run_status":
          setTimeout(() => send(200, { ok: true, data: { ok: true } }), 2500);
          return;
        default:
          send(404, { error: "Unknown tool" });
      }
    });
  });
  await new Promise((resolve) => gateway.listen(0, "127.0.0.1", resolve));
  const address = gateway.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise((resolve) => gateway.close(resolve));
});

test("lists every canvas and skill tool with annotations", async () => {
  const mcp = await startMcp();
  try {
    const response = await mcp.request("tools/list", {});
    const tools = response.result.tools;
    assert.equal(tools.length, 18);
    const names = tools.map((tool) => tool.name);
    for (const expected of [
      "canvas_get",
      "canvas_add_node",
      "canvas_delete_nodes",
      "canvas_preflight",
      "canvas_run",
      "skills_list",
    ]) {
      assert.ok(names.includes(expected), `missing tool ${expected}`);
    }
    assert.ok(tools.every((tool) => typeof tool.title === "string"));
    assert.equal(
      tools.find((tool) => tool.name === "canvas_get").annotations
        .readOnlyHint,
      true,
    );
    assert.equal(
      tools.find((tool) => tool.name === "canvas_delete_nodes").annotations
        .destructiveHint,
      true,
    );
    assert.equal(
      tools.find((tool) => tool.name === "canvas_run").annotations
        .openWorldHint,
      true,
    );
  } finally {
    await mcp.stop();
  }
});

test("forwards tool calls to the gateway and returns its data", async () => {
  const mcp = await startMcp();
  try {
    const result = await mcp.call("canvas_get", {});
    assert.equal(result.isError, undefined);
    assert.deepEqual(JSON.parse(result.content[0].text), {
      title: "Mock canvas",
      version: 7,
    });
    const lastCall = calls.at(-1);
    assert.equal(lastCall.url, "/api/agent/tools/canvas_get");
    assert.equal(lastCall.auth, "Bearer cvs_test_token");
    assert.deepEqual(lastCall.body, {});
  } finally {
    await mcp.stop();
  }
});

test("surfaces gateway errors as MCP tool errors", async () => {
  const mcp = await startMcp();
  try {
    const result = await mcp.call("canvas_add_node", {
      expectedVersion: 1,
      type: "text",
    });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /Version conflict/);
  } finally {
    await mcp.stop();
  }
});

test("respects CANVASE_MCP_TIMEOUT_MS", async () => {
  const mcp = await startMcp({ env: { CANVASE_MCP_TIMEOUT_MS: "1000" } });
  try {
    const result = await mcp.call("canvas_run_status", {});
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /did not respond within 1000ms/);
  } finally {
    await mcp.stop();
  }
});

test("exits with a clear message when env is missing", async () => {
  const child = spawn(process.execPath, [CLI], {
    env: {
      ...process.env,
      CANVASE_BASE_URL: "",
      CANVASE_TOKEN: "",
      CANVASE_CANVAS_ID: "",
    },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let stderr = "";
  child.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });
  const code = await new Promise((resolve) => child.once("exit", resolve));
  assert.equal(code, 1);
  assert.match(stderr, /CANVASE_BASE_URL, CANVASE_TOKEN, and CANVASE_CANVAS_ID/);
});

test("asks the MCP client to confirm paid runs", async () => {
  let elicitRequest = null;
  const mcp = await startMcp({
    clientCapabilities: { elicitation: {} },
    elicit: (message) => {
      elicitRequest = message;
      return { action: "accept", content: { confirm: true } };
    },
  });
  try {
    const before = calls.length;
    const result = await mcp.call("canvas_run", {
      mode: "node",
      nodeIds: ["node-a"],
    });
    assert.equal(result.isError, undefined);
    assert.equal(elicitRequest.method, "elicitation/create");
    assert.match(elicitRequest.params.message, /node-a/);
    const runCalls = calls
      .slice(before)
      .filter((call) => call.url?.endsWith("/canvas_run"));
    assert.equal(runCalls.length, 1);
  } finally {
    await mcp.stop();
  }
});

test("declining the confirmation skips the paid run", async () => {
  const mcp = await startMcp({
    clientCapabilities: { elicitation: {} },
    elicit: () => ({ action: "decline" }),
  });
  try {
    const before = calls.length;
    const result = await mcp.call("canvas_run", { mode: "all" });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /cancelled/i);
    assert.equal(
      calls.slice(before).filter((call) => call.url?.endsWith("/canvas_run"))
        .length,
      0,
    );
  } finally {
    await mcp.stop();
  }
});

test("refuses paid runs when the client cannot ask for confirmation", async () => {
  const mcp = await startMcp();
  try {
    const before = calls.length;
    const result = await mcp.call("canvas_run", { mode: "all" });
    assert.equal(result.isError, true);
    assert.match(result.content[0].text, /cannot ask for confirmation/i);
    assert.equal(
      calls.slice(before).filter((call) => call.url?.endsWith("/canvas_run"))
        .length,
      0,
    );
  } finally {
    await mcp.stop();
  }
});

test("allows an explicit opt-out for hosts without elicitation", async () => {
  const mcp = await startMcp({
    env: { CANVASE_MCP_ALLOW_UNCONFIRMED_RUN: "1" },
  });
  try {
    const result = await mcp.call("canvas_run", { mode: "all" });
    assert.equal(result.isError, undefined);
    assert.deepEqual(JSON.parse(result.content[0].text), {
      runId: "run-test",
      mode: "node",
    });
  } finally {
    await mcp.stop();
  }
});
