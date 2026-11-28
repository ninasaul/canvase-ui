import { jsonError } from "@/lib/api";
import { getOwnedActiveCanvas } from "@/lib/canvas/apply-canvas-graph-update";
import { parseCanvasGraph } from "@/lib/canvas/canvas-graph";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { getObjectBytes } from "@/lib/storage/s3-client";
import { resolveStorageConfig } from "@/lib/storage/s3-config";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string; nodeId: string }>;
};

const MAX_MEDIA_BYTES = 512 * 1024 * 1024;

function contentDisposition(filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "'");
  const encoded = encodeURIComponent(filename);
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

function safeFilename(value: string, fallback: string): string {
  const cleaned = value
    .replace(/[\\/:*?"<>|]+/g, "-")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || fallback;
}

/**
 * Streams a canvas node's stored media back to the browser.
 *
 * The local editing tools (face blur, subtitle removal) need the original bytes
 * as a `Blob`. The public storage URL is not always readable from the page (CORS
 * / private buckets), so the server proxies the object it already knows about.
 * Nodes pointing at external URLs 404 here; the client falls back to fetching
 * that URL directly.
 */
export async function GET(_request: Request, context: RouteContext) {
  const user = await requireUser();
  if (!user) {
    return jsonError("Unauthorized", 401);
  }

  const { id, nodeId } = await context.params;
  const canvas = await getOwnedActiveCanvas(id, user.id);
  if (!canvas) {
    return jsonError("Canvas not found", 404);
  }

  let graph: ReturnType<typeof parseCanvasGraph>;
  try {
    graph = parseCanvasGraph(canvas.graph);
  } catch {
    return jsonError("Canvas graph is invalid", 422);
  }

  const node = graph.nodes.find((item) => item.id === nodeId);
  if (!node) {
    return jsonError("Node not found", 404);
  }

  const assetId = node.data.assetId ?? node.data.assetIds?.[0];
  if (!assetId) {
    return jsonError("Media not available", 404);
  }

  const asset = await prisma.mediaAsset.findFirst({
    where: { id: assetId, ownerId: user.id, status: "ready" },
  });
  if (!asset) {
    return jsonError("Media not available", 404);
  }

  const storage = await resolveStorageConfig(user.id);
  if (!storage) {
    return jsonError("Object storage is not configured", 503);
  }

  const object = await getObjectBytes({
    config: storage,
    objectKey: asset.objectKey,
    maxBytes: MAX_MEDIA_BYTES,
    timeoutMs: 60_000,
  });
  if (!object) {
    return jsonError("Media not available", 404);
  }

  const filename = safeFilename(
    node.data.label ?? asset.displayName,
    node.type ?? "asset",
  );
  const extension = /\.([a-z0-9]{2,5})$/i.exec(filename)?.[1]?.toLowerCase();
  const mimeType = (asset.mimeType || "application/octet-stream").split(";")[0];
  const mimeExtension =
    mimeType === "image/png"
      ? "png"
      : mimeType === "image/jpeg"
        ? "jpg"
        : mimeType === "image/webp"
          ? "webp"
          : mimeType === "video/webm"
            ? "webm"
            : mimeType === "video/quicktime"
              ? "mov"
              : mimeType === "video/mp4"
                ? "mp4"
                : undefined;
  const downloadName = extension
    ? filename
    : `${filename}.${mimeExtension ?? "bin"}`;

  return new Response(new Uint8Array(object.bytes), {
    headers: {
      "Content-Type": object.contentType ?? mimeType,
      "Content-Length": String(object.bytes.byteLength),
      "Content-Disposition": contentDisposition(downloadName),
      "Cache-Control": "private, max-age=0, must-revalidate",
    },
  });
}
