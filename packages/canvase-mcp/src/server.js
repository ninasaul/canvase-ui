import { readFileSync } from "node:fs";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const TOOLS = [
  {
    name: "canvas_get",
    description:
      "Get canvas summary: nodes, edges, selection, version. Image/video nodes include url, thumbnailUrl, and assetId when available (thumbnailUrl hydrated from MediaAsset).",
    schema: z.object({}),
  },
  {
    name: "canvas_get_node",
    description:
      "Get one node with incoming and outgoing edges. Missing thumbnailUrl is hydrated from MediaAsset via assetId/assetIds when possible.",
    schema: z.object({
      nodeId: z.string().min(1),
    }),
  },
  {
    name: "canvas_search_nodes",
    description:
      "Search nodes by type and/or label/text substring. Results include url/thumbnailUrl/assetId for media nodes when present.",
    schema: z.object({
      type: z
        .enum(["text", "image", "video", "audio", "group"])
        .optional(),
      labelIncludes: z.string().optional(),
    }),
  },
  {
    name: "canvas_add_node",
    description:
      "Add a node to the canvas. For image/video, data may include url (full media), thumbnailUrl (preview), and assetId/assetIds (MediaAsset ids). Pass parentId to place the node inside a group (group-relative position).",
    schema: z.object({
      expectedVersion: z.number().int().positive(),
      type: z.enum(["text", "image", "video", "audio", "group"]),
      position: z
        .object({
          x: z.number(),
          y: z.number(),
        })
        .optional(),
      data: z.record(z.string(), z.unknown()).optional(),
      width: z.number().optional(),
      height: z.number().optional(),
      id: z.string().optional(),
      parentId: z.string().min(1).nullable().optional(),
    }),
  },
  {
    name: "canvas_update_node",
    description:
      "Update node data, position, or size. For image/video, set data.url, data.thumbnailUrl, and/or data.assetId so the editor can show a preview thumbnail. Set parentId to move a node into a group (null to detach).",
    schema: z.object({
      expectedVersion: z.number().int().positive(),
      nodeId: z.string().min(1),
      data: z.record(z.string(), z.unknown()).optional(),
      position: z
        .object({
          x: z.number(),
          y: z.number(),
        })
        .optional(),
      width: z.number().optional(),
      height: z.number().optional(),
      parentId: z.string().min(1).nullable().optional(),
    }),
  },
  {
    name: "canvas_delete_nodes",
    description: "Delete nodes and their connected edges.",
    schema: z.object({
      expectedVersion: z.number().int().positive(),
      nodeIds: z.array(z.string().min(1)).min(1),
    }),
  },
  {
    name: "canvas_connect",
    description: "Connect two nodes with a typed edge role.",
    schema: z.object({
      expectedVersion: z.number().int().positive(),
      source: z.string().min(1),
      target: z.string().min(1),
      role: z
        .enum([
          "context",
          "prompt",
          "reference_image",
          "first_frame",
          "last_frame",
          "reference_video",
          "reference_audio",
        ])
        .optional(),
      id: z.string().optional(),
    }),
  },
  {
    name: "canvas_disconnect",
    description: "Remove an edge by id or by source/target(/role).",
    schema: z.object({
      expectedVersion: z.number().int().positive(),
      edgeId: z.string().optional(),
      source: z.string().optional(),
      target: z.string().optional(),
      role: z
        .enum([
          "context",
          "prompt",
          "reference_image",
          "first_frame",
          "last_frame",
          "reference_video",
          "reference_audio",
        ])
        .optional(),
    }),
  },
  {
    name: "canvas_set_selection",
    description: "Set logical node selection on the canvas.",
    schema: z.object({
      expectedVersion: z.number().int().positive(),
      nodeIds: z.array(z.string()),
    }),
  },
  {
    name: "canvas_run",
    description:
      "Start a server-side generation run (all / selected / node / from / retry-failed). `node` runs only the given nodes and skips upstream; a group id expands to its children. On success, writes thumbnailUrl when MediaAsset already has one; otherwise enqueues thumbnail generation.",
    schema: z.object({
      mode: z.enum(["all", "selected", "node", "from", "retry-failed"]),
      nodeIds: z.array(z.string().min(1)).optional(),
    }),
  },
  {
    name: "canvas_run_status",
    description: "Get status for a run (or the latest run on this canvas).",
    schema: z.object({
      runId: z.string().min(1).optional(),
    }),
  },
  {
    name: "canvas_run_cancel",
    description: "Cancel a queued or running agent generation run.",
    schema: z.object({
      runId: z.string().min(1),
    }),
  },
  {
    name: "canvas_group_nodes",
    description:
      "Wrap root-level nodes in a new group sized to their bounding box. Children keep on-screen position and become group-relative.",
    schema: z.object({
      expectedVersion: z.number().int().positive(),
      nodeIds: z.array(z.string().min(1)).min(1),
      label: z.string().optional(),
      id: z.string().optional(),
    }),
  },
  {
    name: "canvas_ungroup",
    description:
      "Dissolve a group: children are released back to absolute positions and the group node is removed.",
    schema: z.object({
      expectedVersion: z.number().int().positive(),
      groupId: z.string().min(1),
    }),
  },
  {
    name: "canvas_generation_options",
    description:
      "Read a media node's model, current params, defaults and allowed values (sizes / aspect ratios / quality, or ratios / resolutions / duration).",
    schema: z.object({
      nodeId: z.string().min(1),
    }),
  },
  {
    name: "canvas_preflight",
    description:
      "Check a run before spending credits: exact target nodes (type, model, size), overwrite warnings, missing generation config, and whether a run is already active. Call this before canvas_run and show the result to the creator.",
    schema: z.object({
      mode: z.enum(["all", "selected", "node", "from", "retry-failed"]),
      nodeIds: z.array(z.string().min(1)).optional(),
    }),
  },
  {
    name: "skills_list",
    description:
      "List available skills (id, name, description, tags). Check this before improvising a non-trivial canvas workflow.",
    schema: z.object({}),
  },
  {
    name: "skills_read",
    description:
      "Read one skill's full SKILL.md instructions (optionally a resource file inside that skill). Follow the returned instructions.",
    schema: z.object({
      name: z.string().min(1),
      file: z.string().min(1).optional(),
    }),
  },
];

const READ_ONLY = {
  readOnlyHint: true,
  destructiveHint: false,
  openWorldHint: false,
};
const WRITE = {
  readOnlyHint: false,
  destructiveHint: false,
  openWorldHint: false,
};
const DESTRUCTIVE = {
  readOnlyHint: false,
  destructiveHint: true,
  openWorldHint: false,
};
const RUN = {
  readOnlyHint: false,
  destructiveHint: false,
  openWorldHint: true,
};

/** Human titles + MCP behaviour hints. Keep in sync with the tools above. */
const TOOL_META = {
  canvas_get: { title: "Get canvas", annotations: READ_ONLY },
  canvas_get_node: { title: "Get node", annotations: READ_ONLY },
  canvas_search_nodes: { title: "Search nodes", annotations: READ_ONLY },
  canvas_add_node: { title: "Add node", annotations: WRITE },
  canvas_update_node: { title: "Update node", annotations: WRITE },
  canvas_delete_nodes: { title: "Delete nodes", annotations: DESTRUCTIVE },
  canvas_connect: { title: "Connect nodes", annotations: WRITE },
  canvas_disconnect: { title: "Disconnect nodes", annotations: WRITE },
  canvas_set_selection: { title: "Set selection", annotations: WRITE },
  canvas_run: { title: "Run canvas", annotations: RUN },
  canvas_run_status: { title: "Get run status", annotations: READ_ONLY },
  canvas_run_cancel: { title: "Cancel run", annotations: WRITE },
  canvas_group_nodes: { title: "Group nodes", annotations: WRITE },
  canvas_ungroup: { title: "Ungroup nodes", annotations: WRITE },
  canvas_generation_options: {
    title: "Get generation options",
    annotations: READ_ONLY,
  },
  canvas_preflight: {
    title: "Check a run before spending credits",
    annotations: READ_ONLY,
  },
  skills_list: { title: "List skills", annotations: READ_ONLY },
  skills_read: { title: "Read skill", annotations: READ_ONLY },
};

const INSTRUCTIONS =
  "Canvase canvas tools. Start with canvas_get to read the current graph and version, then pass that version as expectedVersion to edit tools; on a version conflict, re-read and retry. Read tools need canvas:read, edits need canvas:edit, runs need canvas:run. Use canvas_generation_options to inspect a media node's allowed params, and canvas_preflight to review the exact targets and blockers before canvas_run. canvas_run asks the user to confirm the paid run through MCP elicitation; if that is declined or unavailable, do not retry without an explicit user request.";

const DEFAULT_TIMEOUT_MS = 60_000;

const PACKAGE = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
);

function readTimeoutMs() {
  const value = Number(process.env.CANVASE_MCP_TIMEOUT_MS ?? "");
  if (Number.isFinite(value) && value >= 1_000) {
    return Math.min(Math.round(value), 600_000);
  }
  return DEFAULT_TIMEOUT_MS;
}

function readEnvConfig() {
  const rawBaseUrl = (process.env.CANVASE_BASE_URL ?? "").trim();
  const token = (process.env.CANVASE_TOKEN ?? "").trim();
  const canvasId = (process.env.CANVASE_CANVAS_ID ?? "").trim();
  if (!rawBaseUrl || !token || !canvasId) {
    throw new Error(
      "CANVASE_BASE_URL, CANVASE_TOKEN, and CANVASE_CANVAS_ID are required",
    );
  }
  let parsed;
  try {
    parsed = new URL(rawBaseUrl);
  } catch {
    throw new Error(
      "CANVASE_BASE_URL must be an absolute URL, e.g. http://localhost:3917",
    );
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("CANVASE_BASE_URL must use http or https");
  }
  return {
    baseUrl: rawBaseUrl.replace(/\/+$/, ""),
    token,
    canvasId,
  };
}

async function callTool(toolName, args) {
  const { baseUrl, token } = readEnvConfig();
  const timeoutMs = readTimeoutMs();
  let response;
  try {
    response = await fetch(`${baseUrl}/api/agent/tools/${toolName}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(args ?? {}),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      throw new Error(
        `Canvase did not respond within ${timeoutMs}ms (CANVASE_MCP_TIMEOUT_MS)`,
      );
    }
    throw error;
  }

  const text = await response.text();
  let payload = null;
  if (text.trim()) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const message =
      (payload && typeof payload.error === "string" && payload.error) ||
      (payload && typeof payload.message === "string" && payload.message) ||
      `HTTP ${response.status} ${response.statusText}`.trim();
    throw new Error(message);
  }
  if (payload == null) {
    throw new Error("Canvase returned a non-JSON response");
  }
  return payload.data ?? payload;
}

const CONFIRMATION_TOOLS = new Set(["canvas_run"]);

function unconfirmedRunAllowed() {
  return process.env.CANVASE_MCP_ALLOW_UNCONFIRMED_RUN === "1";
}

/**
 * Paid runs need a human yes in the MCP client itself. Elicitation is the
 * protocol-native way to ask; clients without it fail closed instead of
 * quietly spending credits.
 */
async function confirmToolCall(server, toolName, args) {
  if (!CONFIRMATION_TOOLS.has(toolName) || unconfirmedRunAllowed()) {
    return;
  }
  const capabilities = server.server.getClientCapabilities?.();
  if (!capabilities?.elicitation) {
    throw new Error(
      "This MCP client cannot ask for confirmation, so the paid run was not started. Confirm the run in the Canvase canvas, or set CANVASE_MCP_ALLOW_UNCONFIRMED_RUN=1 if you accept the spend.",
    );
  }
  const mode = typeof args?.mode === "string" ? args.mode : "selected";
  const nodeIds = Array.isArray(args?.nodeIds)
    ? args.nodeIds.filter((id) => typeof id === "string").slice(0, 20)
    : [];
  let result;
  try {
    result = await server.server.elicitInput({
      message: `Start a Canvase generation run? Mode: ${mode}${
        nodeIds.length > 0 ? `; nodes: ${nodeIds.join(", ")}` : ""
      }. This may consume credits and overwrite existing media.`,
      requestedSchema: {
        type: "object",
        properties: {
          confirm: {
            type: "boolean",
            title: "Start run",
            description: "I understand this may consume credits.",
            default: false,
          },
        },
        required: ["confirm"],
      },
    });
  } catch (error) {
    throw new Error(
      `Run confirmation failed (${
        error instanceof Error ? error.message : String(error)
      }); nothing was started.`,
    );
  }
  if (result?.action !== "accept" || result?.content?.confirm !== true) {
    throw new Error(
      "Run cancelled: confirmation was not given, so no credits were spent.",
    );
  }
}

function asTextResult(data) {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(data, null, 2),
      },
    ],
  };
}

export async function startCanvaseMcpServer() {
  readEnvConfig();

  const server = new McpServer({
    name: "canvase-canvas",
    version: PACKAGE.version ?? "0.0.0",
    instructions: INSTRUCTIONS,
  });

  for (const tool of TOOLS) {
    const meta = TOOL_META[tool.name] ?? {};
    server.registerTool(
      tool.name,
      {
        title: meta.title,
        description: tool.description,
        inputSchema: tool.schema.shape,
        annotations: meta.annotations,
      },
      async (args) => {
        try {
          await confirmToolCall(server, tool.name, args);
          const data = await callTool(tool.name, args);
          return asTextResult(data);
        } catch (error) {
          const message =
            error instanceof Error ? error.message : String(error);
          return {
            content: [{ type: "text", text: message }],
            isError: true,
          };
        }
      },
    );
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
}
