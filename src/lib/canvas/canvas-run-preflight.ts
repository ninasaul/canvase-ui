import type { CanvasGraph, CanvasGraphNode } from "./canvas-graph";
import {
  buildCanvasRunPlan,
  type CanvasRunMode,
} from "./canvas-run-plan";
import { messages } from "@/messages";

export type CanvasPreflightIssue = {
  code:
    | "no-targets"
    | "unknown-node"
    | "unsupported-node"
    | "no-model"
    | "no-prompt"
    | "node-busy"
    | "overwrite"
    | "run-already-running"
    | "generation-missing";
  nodeId?: string;
  message: string;
};

export type CanvasPreflightTarget = {
  id: string;
  label: string;
  type: string;
  model?: string;
  size?: string;
  /** The run replaces an existing result on this node. */
  overwrite: boolean;
};

export type CanvasRunPreflight = {
  mode: CanvasRunMode;
  targets: CanvasPreflightTarget[];
  blockers: CanvasPreflightIssue[];
  warnings: CanvasPreflightIssue[];
  canRun: boolean;
};

function nodeSize(node: CanvasGraphNode): string | undefined {
  const params = node.data.params ?? {};
  if (typeof params.size === "string" && params.size.trim()) {
    return params.size;
  }
  if (typeof params.aspectRatio === "string" && params.aspectRatio.trim()) {
    return params.aspectRatio;
  }
  if (typeof node.width === "number" && typeof node.height === "number") {
    return `${Math.round(node.width)}×${Math.round(node.height)}`;
  }
  return undefined;
}

function missingTargetMessage(mode: CanvasRunMode): string {
  if (mode === "retry-failed") {
    return messages.canvas.runNoFailed;
  }
  if (mode === "all") {
    return messages.canvas.runNoNodes;
  }
  return messages.canvas.runSelectNode;
}

/**
 * Pure, credit-free view of what `canvas_run` would target.
 *
 * It answers the question a creator actually asks before approving a paid run:
 * which nodes, with which model/size, which results get overwritten, and what
 * is structurally missing. Generation-connection checks that need the database
 * happen in the tool wrapper.
 */
export function preflightCanvasRun(input: {
  graph: CanvasGraph;
  mode: CanvasRunMode;
  nodeIds?: string[];
}): CanvasRunPreflight {
  const selected = input.nodeIds ?? [];
  const plan = buildCanvasRunPlan(input.graph, {
    mode: input.mode,
    selectedNodeIds: selected,
    fromNodeIds: selected,
  });

  const blockers: CanvasPreflightIssue[] = [];
  const warnings: CanvasPreflightIssue[] = [];

  const byId = new Map(input.graph.nodes.map((node) => [node.id, node]));
  for (const id of selected) {
    if (!byId.has(id)) {
      blockers.push({
        code: "unknown-node",
        nodeId: id,
        message: messages.canvas.nodeMissing,
      });
    }
  }

  if (!plan) {
    blockers.push({
      code: "no-targets",
      message: missingTargetMessage(input.mode),
    });
    return {
      mode: input.mode,
      targets: [],
      blockers,
      warnings,
      canRun: false,
    };
  }

  const targets: CanvasPreflightTarget[] = [];
  for (const id of plan.nodeIds) {
    const node = byId.get(id);
    if (!node) {
      blockers.push({
        code: "unknown-node",
        nodeId: id,
        message: messages.canvas.nodeMissing,
      });
      continue;
    }
    if (
      node.type !== "image" &&
      node.type !== "video" &&
      node.type !== "text"
    ) {
      blockers.push({
        code: "unsupported-node",
        nodeId: id,
        message: messages.canvas.runUnsupported,
      });
      continue;
    }

    const overwrite =
      Boolean(node.data.url?.trim()) || node.data.status === "succeeded";
    targets.push({
      id,
      label: node.data.label?.trim() || id,
      type: node.type,
      model: node.data.model?.trim() || undefined,
      size: nodeSize(node),
      overwrite,
    });

    if (node.type !== "text" && !node.data.model?.trim()) {
      warnings.push({
        code: "no-model",
        nodeId: id,
        message: messages.canvas.modelRequired,
      });
    }
    if (
      node.type !== "text" &&
      !node.data.prompt?.trim() &&
      !(node.data.references?.length ?? 0)
    ) {
      warnings.push({
        code: "no-prompt",
        nodeId: id,
        message: messages.canvas.promptRequired,
      });
    }
    if (node.data.status === "running" || node.data.status === "queued") {
      warnings.push({
        code: "node-busy",
        nodeId: id,
        message: messages.canvas.statusRunning,
      });
    }
    if (overwrite) {
      warnings.push({
        code: "overwrite",
        nodeId: id,
        message: messages.canvas.conflictOverwriteShort,
      });
    }
  }

  return {
    mode: input.mode,
    targets,
    blockers,
    warnings,
    canRun: blockers.length === 0,
  };
}
