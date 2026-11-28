import { getAdminApiBaseUrl } from "@/lib/api";

export type CanvasNodeMedia = {
  blob: Blob;
  /** Filename derived from the node label + blob MIME, used for re-upload. */
  name: string;
};

const CACHE_LIMIT = 4;
const CACHE_BYTES_LIMIT = 256 * 1024 * 1024;

const cache = new Map<string, CanvasNodeMedia>();
let cachedBytes = 0;

function cacheKey(
  canvasId: string,
  nodeId: string,
  mediaUrl: string | undefined,
): string {
  return `${canvasId}:${nodeId}:${mediaUrl ?? ""}`;
}

function readCache(key: string): CanvasNodeMedia | null {
  const cached = cache.get(key);
  if (!cached) {
    return null;
  }
  // Refresh LRU order.
  cache.delete(key);
  cache.set(key, cached);
  return cached;
}

function writeCache(key: string, value: CanvasNodeMedia): void {
  const previous = cache.get(key);
  if (previous) {
    cachedBytes -= previous.blob.size;
  }
  cache.delete(key);
  cache.set(key, value);
  cachedBytes += value.blob.size;
  while (cache.size > CACHE_LIMIT || cachedBytes > CACHE_BYTES_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) {
      break;
    }
    const removed = cache.get(oldest);
    if (removed) {
      cachedBytes -= removed.blob.size;
    }
    cache.delete(oldest);
  }
}

const MIME_EXTENSION: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

/** Filename for a processed result, preserving the node label's base name. */
export function canvasMediaFileName(
  label: string | undefined,
  kind: "image" | "video",
  mime: string,
  suffix?: string,
): string {
  const extension = MIME_EXTENSION[mime] ?? (kind === "image" ? "png" : "mp4");
  const base = (label?.trim() || `canvas-${kind}`)
    .replace(/\.[^.]+$/, "")
    .replace(/(?:-blurred|-no-subtitle)+$/i, "");
  return `${base}${suffix ?? ""}.${extension}`;
}

/**
 * Loads the original bytes of a canvas node's media.
 *
 * Prefers the authenticated server proxy (works for private buckets and
 * CORS-less storage), then falls back to fetching the node's public URL — nodes
 * pointing at external references have no stored object behind them.
 */
export async function fetchCanvasNodeMedia(input: {
  canvasId: string;
  nodeId: string;
  kind: "image" | "video";
  label?: string;
  mediaUrl?: string;
  /** Stored asset behind the node; without one the server has nothing to proxy. */
  assetId?: string;
  signal?: AbortSignal;
}): Promise<CanvasNodeMedia> {
  const key = cacheKey(input.canvasId, input.nodeId, input.mediaUrl);
  const cached = readCache(key);
  if (cached) {
    return cached;
  }

  let blob: Blob | null = null;
  if (input.assetId) {
    try {
      const response = await fetch(
        `${getAdminApiBaseUrl()}/api/canvases/${input.canvasId}/nodes/${input.nodeId}/download`,
        { credentials: "include", signal: input.signal },
      );
      if (response.ok) {
        blob = await response.blob();
      }
    } catch (error) {
      if (input.signal?.aborted) {
        throw error;
      }
      // Fall through to the public URL.
    }
  }

  if (!blob || blob.size === 0) {
    const url = input.mediaUrl?.trim();
    if (!url) {
      throw new Error("NODE_MEDIA_UNAVAILABLE");
    }
    const response = await fetch(url, { signal: input.signal });
    if (!response.ok) {
      throw new Error(`NODE_MEDIA_HTTP_${response.status}`);
    }
    blob = await response.blob();
  }

  const value: CanvasNodeMedia = {
    blob,
    name: canvasMediaFileName(input.label, input.kind, blob.type),
  };
  writeCache(key, value);
  return value;
}

/** `m:ss` clock used by the local editing tools. */
export function formatMediaTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}
