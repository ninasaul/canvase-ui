"use client";

import {
  CheckCircle,
  CircleNotch,
  Sparkle,
  Subtitles,
  Trash,
} from "@phosphor-icons/react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { toast } from "@/components/ui/toast";
import {
  canvasMediaFileName,
  fetchCanvasNodeMedia,
  formatMediaTime,
} from "@/lib/canvas/canvas-node-media";
import { uploadPlaygroundAssetWithMeta } from "@/lib/playground-media";
import { useCanvasStore } from "@/lib/canvas/canvas-store";
import { messages } from "@/messages";

type Region = { id: string; x: number; y: number; width: number; height: number };
type DraftRegion = Omit<Region, "id">;

type MediaVideoTrack = {
  getDisplayWidth: () => Promise<number>;
  getDisplayHeight: () => Promise<number>;
  canDecode: () => Promise<boolean>;
};

type MediaInput = {
  getPrimaryVideoTrack: () => Promise<MediaVideoTrack | null>;
  getPrimaryAudioTrack: () => Promise<unknown>;
};

type MediaConversion = {
  isValid: boolean;
  discardedTracks: Array<{ track: { type: string }; reason: string }>;
  onProgress?: (progress: number, processedTime: number) => void;
  execute: () => Promise<void>;
  cancel: () => Promise<void>;
};

type VideoSample = {
  toCanvasImageSource: () => CanvasImageSource;
};

type MediaBunnyModule = {
  Input: new (options: { source: unknown; formats: unknown }) => MediaInput;
  Output: new (options: { format: unknown; target: unknown }) => {
    target: { buffer: ArrayBuffer | null };
  };
  BlobSource: new (file: Blob) => unknown;
  BufferTarget: new () => unknown;
  Conversion: { init: (options: unknown) => Promise<MediaConversion> };
  Quality: new (quality: string) => unknown;
  ALL_FORMATS: unknown;
  Mp4OutputFormat: new () => unknown;
  WebMOutputFormat: new () => unknown;
  getFirstEncodableVideoCodec: (
    codecs: string[],
    options: { width: number; height: number },
  ) => Promise<string | null>;
};

let mediaBunnyPromise: Promise<MediaBunnyModule> | null = null;

function loadMediaBunny(): Promise<MediaBunnyModule> {
  if (!mediaBunnyPromise) {
    const importer = new Function(
      "url",
      "return import(url)",
    ) as (url: string) => Promise<MediaBunnyModule>;
    mediaBunnyPromise = importer("/subtitle-remover/vendor/mediabunny.min.mjs");
  }
  return mediaBunnyPromise;
}

function normaliseRect(start: DraftRegion, end: DraftRegion): DraftRegion {
  const x = Math.min(start.x, end.x);
  const y = Math.min(start.y, end.y);
  return {
    x,
    y,
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  };
}

function regionLabel(index: number): string {
  return messages.canvas.subtitleRegion.replace("{index}", String(index + 1));
}

type Capability = {
  status: "checking" | "ready" | "slow" | "blocked";
  reasons: string[];
};

function hasWebGL2(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2"));
  } catch {
    return false;
  }
}

type GpuAdapter = {
  limits?: { maxBufferSize?: number; maxStorageBufferBindingSize?: number };
};

type NavigatorWithGpu = Navigator & {
  gpu?: { requestAdapter: () => Promise<GpuAdapter | null> };
  deviceMemory?: number;
};

async function detectCapability(): Promise<Capability> {
  const nav = navigator as NavigatorWithGpu;
  const reasons: string[] = [];
  const hasWebCodecs =
    typeof window !== "undefined" &&
    "VideoEncoder" in window &&
    "VideoDecoder" in window;
  const hasCanvas =
    typeof window !== "undefined" &&
    "OffscreenCanvas" in window &&
    "createImageBitmap" in window;
  const hasWasm = typeof WebAssembly !== "undefined";
  if (!hasWebCodecs) {
    reasons.push(messages.canvas.subtitleCapabilityWebCodecs);
  }
  if (!hasCanvas) {
    reasons.push(messages.canvas.subtitleCapabilityCanvas);
  }
  if (!hasWasm) {
    reasons.push(messages.canvas.subtitleCapabilityWasm);
  }
  if (reasons.length > 0) {
    return { status: "blocked", reasons };
  }

  let adapter: GpuAdapter | null = null;
  try {
    adapter = nav.gpu ? await nav.gpu.requestAdapter() : null;
  } catch {
    adapter = null;
  }
  const slowReasons: string[] = [];
  if (!adapter) {
    slowReasons.push(messages.canvas.subtitleCapabilityNoWebgpu);
  } else {
    const limits = adapter.limits;
    if (
      (limits?.maxBufferSize ?? Number.POSITIVE_INFINITY) < 256 * 1024 * 1024 ||
      (limits?.maxStorageBufferBindingSize ?? Number.POSITIVE_INFINITY) <
        128 * 1024 * 1024
    ) {
      slowReasons.push(messages.canvas.subtitleCapabilityLowGpu);
    }
  }
  if (!hasWebGL2()) {
    slowReasons.push(messages.canvas.subtitleCapabilityNoWebgl);
  }
  if ((nav.deviceMemory ?? 8) < 4) {
    slowReasons.push(messages.canvas.subtitleCapabilityLowMemory);
  }
  if ((nav.hardwareConcurrency ?? 8) < 4) {
    slowReasons.push(messages.canvas.subtitleCapabilityLowCpu);
  }
  if (slowReasons.length > 0) {
    return { status: "slow", reasons: slowReasons };
  }
  return { status: "ready", reasons: [] };
}

/**
 * Local video subtitle / watermark removal.
 *
 * The user draws one or more regions over the video; every frame is repaired
 * in a Web Worker (ONNX inpainting model under `public/subtitle-remover`) and
 * re-encoded with mediabunny + WebCodecs. Only the finished file is uploaded
 * and used as the node's new media.
 */
export function CanvasSubtitleRemovalModal({
  open,
  onClose,
  canvasId,
  nodeId,
  label,
  mediaUrl,
  assetId,
}: {
  open: boolean;
  onClose: () => void;
  canvasId: string;
  nodeId: string;
  label?: string;
  mediaUrl?: string;
  assetId?: string;
}) {
  const updateNodeData = useCanvasStore((state) => state.updateNodeData);
  const workerRef = useRef<Worker | null>(null);
  const pendingRef = useRef(
    new Map<
      number,
      {
        resolve: (image: ImageBitmap) => void;
        reject: (error: Error) => void;
      }
    >(),
  );
  const requestIdRef = useRef(0);
  const conversionRef = useRef<MediaConversion | null>(null);
  const cancelledRef = useRef(false);
  const draftStartRef = useRef<DraftRegion | null>(null);

  const [capability, setCapability] = useState<Capability>({
    status: "checking",
    reasons: [],
  });
  const [sourceReady, setSourceReady] = useState(false);
  const [duration, setDuration] = useState(0);
  const [videoWidth, setVideoWidth] = useState(16);
  const [videoHeight, setVideoHeight] = useState(9);
  const [regions, setRegions] = useState<Region[]>([]);
  const [draft, setDraft] = useState<DraftRegion | null>(null);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [uploading, setUploading] = useState(false);
  const [videoTime, setVideoTime] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const preview = resultUrl ?? mediaUrl;

  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;
    void detectCapability().then((next) => {
      if (!cancelled) {
        setCapability(next);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const worker = new Worker("/subtitle-remover/migan-worker.js");
    const pending = pendingRef.current;
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        id?: number;
        image?: ImageBitmap;
        value?: number;
        message?: string;
      };
      if (data.type === "progress") {
        setProgress((current) =>
          Math.max(current, Math.round((data.value ?? 0) * 100)),
        );
        return;
      }
      if (data.type === "done" && data.id !== undefined && data.image) {
        const item = pendingRef.current.get(data.id);
        pendingRef.current.delete(data.id);
        item?.resolve(data.image);
        return;
      }
      if (data.type === "error") {
        const item =
          data.id !== undefined ? pendingRef.current.get(data.id) : undefined;
        if (item && data.id !== undefined) {
          pendingRef.current.delete(data.id);
          item.reject(
            new Error(data.message ?? messages.canvas.subtitleFailed),
          );
        }
      }
    };
    worker.onerror = (event) => {
      for (const item of pending.values()) {
        item.reject(new Error(event.message || messages.canvas.subtitleFailed));
      }
      pending.clear();
    };
    return () => {
      worker.terminate();
      workerRef.current = null;
      for (const item of pending.values()) {
        item.reject(new Error(messages.canvas.subtitleFailed));
      }
      pending.clear();
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (resultUrl) {
        URL.revokeObjectURL(resultUrl);
      }
    };
  }, [resultUrl]);

  const inpaintFrame = useCallback(
    (image: ImageBitmap, selected: Region[]): Promise<ImageBitmap> =>
      new Promise((resolve, reject) => {
        const worker = workerRef.current;
        if (!worker) {
          image.close();
          reject(new Error(messages.canvas.subtitleFailed));
          return;
        }
        const id = ++requestIdRef.current;
        pendingRef.current.set(id, { resolve, reject });
        worker.postMessage(
          {
            type: "inpaint",
            id,
            image,
            regions: selected.map((region) => ({
              x: region.x,
              y: region.y,
              width: region.width,
              height: region.height,
            })),
          },
          [image],
        );
      }),
    [],
  );

  const getSourceBlob = useCallback(async (): Promise<Blob> => {
    const media = await fetchCanvasNodeMedia({
      canvasId,
      nodeId,
      kind: "video",
      label,
      mediaUrl,
      assetId,
    });
    setSourceReady(true);
    return media.blob;
  }, [assetId, canvasId, label, mediaUrl, nodeId]);

  const cancelProcessing = useCallback(() => {
    cancelledRef.current = true;
    void conversionRef.current?.cancel().catch(() => undefined);
    conversionRef.current = null;
    for (const pending of pendingRef.current.values()) {
      pending.reject(new Error(messages.canvas.subtitleFailed));
    }
    pendingRef.current.clear();
    setProcessing(false);
    setProgress(0);
  }, []);

  const processVideo = useCallback(async () => {
    if (processing) {
      return;
    }
    if (regions.length === 0) {
      toast.danger(messages.canvas.subtitleRegionRequired);
      return;
    }
    cancelledRef.current = false;
    setProcessing(true);
    setProgress(0);
    setResultBlob(null);
    setResultUrl((previous) => {
      if (previous) {
        URL.revokeObjectURL(previous);
      }
      return null;
    });
    try {
      const blob = await getSourceBlob();
      if (cancelledRef.current) {
        return;
      }
      const mb = await loadMediaBunny();
      if (cancelledRef.current) {
        return;
      }
      const input = new mb.Input({
        source: new mb.BlobSource(blob),
        formats: mb.ALL_FORMATS,
      });
      const track = await input.getPrimaryVideoTrack();
      if (!track) {
        throw new Error(messages.canvas.subtitleNoVideo);
      }
      const width = await track.getDisplayWidth();
      const height = await track.getDisplayHeight();
      const even = (value: number) => (value % 2 ? value - 1 : value);
      const codec = await mb.getFirstEncodableVideoCodec(
        ["avc", "hevc", "av1", "vp9", "vp8"],
        { width, height },
      );
      if (!codec) {
        throw new Error(messages.canvas.subtitleNoCodec);
      }
      const isAvcLike = codec === "avc" || codec === "hevc" || codec === "av1";
      const outWidth = isAvcLike ? even(width) : width;
      const outHeight = isAvcLike ? even(height) : height;
      const isWebm = !isAvcLike;
      const output = new mb.Output({
        format: isWebm ? new mb.WebMOutputFormat() : new mb.Mp4OutputFormat(),
        target: new mb.BufferTarget(),
      });
      const outCanvas = document.createElement("canvas");
      outCanvas.width = outWidth;
      outCanvas.height = outHeight;
      const outContext = outCanvas.getContext("2d");
      if (!outContext) {
        throw new Error(messages.canvas.subtitleFailed);
      }
      const process = async (sample: VideoSample) => {
        const frame = sample.toCanvasImageSource();
        const sourceCanvas = new OffscreenCanvas(outWidth, outHeight);
        const sourceContext = sourceCanvas.getContext("2d");
        if (!sourceContext) {
          throw new Error(messages.canvas.subtitleFailed);
        }
        sourceContext.drawImage(frame, 0, 0, outWidth, outHeight);
        const resultImage = await inpaintFrame(
          sourceCanvas.transferToImageBitmap(),
          regions,
        );
        outContext.drawImage(resultImage, 0, 0, outWidth, outHeight);
        resultImage.close();
        return outCanvas;
      };
      if (cancelledRef.current) {
        return;
      }
      const conversion = await mb.Conversion.init({
        input,
        output,
        video: {
          codec,
          quality: new mb.Quality("high"),
          ...(isAvcLike
            ? { width: outWidth, height: outHeight, fit: "fill" }
            : {}),
          processedWidth: outWidth,
          processedHeight: outHeight,
          process,
        },
        audio: {},
        showWarnings: false,
      });
      conversionRef.current = conversion;
      if (cancelledRef.current) {
        await conversion.cancel().catch(() => undefined);
        return;
      }
      if (!conversion.isValid) {
        throw new Error(
          conversion.discardedTracks
            .map((trackInfo) => `${trackInfo.track.type}: ${trackInfo.reason}`)
            .join("；") || messages.canvas.subtitleFailed,
        );
      }
      conversion.onProgress = (value) => {
        setProgress(Math.min(99, Math.round(value * 100)));
      };
      await conversion.execute();
      if (cancelledRef.current) {
        return;
      }
      const buffer = output.target.buffer;
      if (!buffer) {
        throw new Error(messages.canvas.subtitleFailed);
      }
      const outputBlob = new Blob([buffer], {
        type: isWebm ? "video/webm" : "video/mp4",
      });
      setResultBlob(outputBlob);
      setResultUrl(URL.createObjectURL(outputBlob));
      setProgress(100);
    } catch (error) {
      if (!cancelledRef.current) {
        toast.danger(
          error instanceof Error
            ? error.message
            : messages.canvas.subtitleFailed,
        );
      }
    } finally {
      conversionRef.current = null;
      setProcessing(false);
    }
  }, [getSourceBlob, inpaintFrame, processing, regions]);

  function applyResult() {
    if (!resultBlob || uploading) {
      return;
    }
    setUploading(true);
    const outputName = canvasMediaFileName(
      label,
      "video",
      resultBlob.type,
      "-no-subtitle",
    );
    void uploadPlaygroundAssetWithMeta(
      new File([resultBlob], outputName, { type: resultBlob.type }),
      { allowedKinds: ["video"], filename: outputName },
    )
      .then((uploaded) => {
        const now = Date.now();
        updateNodeData(nodeId, {
          source: "upload",
          label: outputName,
          url: uploaded.url,
          urls: [uploaded.url],
          ...(uploaded.assetId
            ? { assetId: uploaded.assetId, assetIds: [uploaded.assetId] }
            : {}),
          thumbnailUrl: undefined,
          status: "succeeded",
          error: undefined,
          startedAt: now,
          finishedAt: now,
        });
        toast.success(messages.canvas.subtitleDone);
        onClose();
      })
      .catch((error) => {
        toast.danger(
          error instanceof Error
            ? error.message
            : messages.canvas.subtitleFailed,
        );
      })
      .finally(() => setUploading(false));
  }

  function pointFromEvent(
    event: ReactPointerEvent<HTMLDivElement>,
  ): DraftRegion {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
      width: 0,
      height: 0,
    };
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (processing) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = pointFromEvent(event);
    draftStartRef.current = point;
    setDraft(point);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!draftStartRef.current || processing) {
      return;
    }
    setDraft(normaliseRect(draftStartRef.current, pointFromEvent(event)));
  }

  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>) {
    if (!draftStartRef.current) {
      return;
    }
    const next = normaliseRect(draftStartRef.current, pointFromEvent(event));
    draftStartRef.current = null;
    setDraft(null);
    if (next.width < 0.01 || next.height < 0.01) {
      return;
    }
    setRegions((current) => [
      ...current,
      { ...next, id: `${Date.now()}-${current.length}` },
    ]);
    setResultBlob(null);
    setResultUrl((previous) => {
      if (previous) {
        URL.revokeObjectURL(previous);
      }
      return null;
    });
  }

  function removeRegion(id: string) {
    setRegions((current) => current.filter((region) => region.id !== id));
    setResultBlob(null);
    setResultUrl((previous) => {
      if (previous) {
        URL.revokeObjectURL(previous);
      }
      return null;
    });
  }

  function handleClose() {
    if (processing) {
      cancelProcessing();
    }
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={messages.canvas.subtitleTitle}
      description={messages.canvas.subtitleHint}
      size="5xl"
      closeLabel={messages.close}
      contentScrollable={false}
      footer={
        <div className="flex w-full items-center justify-between gap-4">
          <div className="min-w-0 text-xs text-zinc-500 dark:text-zinc-400">
            {processing
              ? messages.canvas.subtitleProcessing.replace(
                  "{value}",
                  String(progress),
                )
              : resultBlob
                ? messages.canvas.subtitlePreviewReady
                : !sourceReady
                  ? messages.canvas.subtitleSourceLoading
                  : messages.canvas.subtitleIdle}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={processing ? cancelProcessing : handleClose}
              disabled={uploading}
            >
              {processing ? messages.canvas.subtitleCancel : messages.cancel}
            </Button>
            {resultBlob ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={applyResult}
                disabled={uploading}
              >
                {uploading ? (
                  <Icon icon={CircleNotch} size={13} className="animate-spin" />
                ) : (
                  <Icon icon={CheckCircle} size={13} />
                )}
                {messages.canvas.subtitleApply}
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => void processVideo()}
                disabled={
                  processing ||
                  regions.length === 0 ||
                  capability.status === "checking" ||
                  capability.status === "blocked"
                }
              >
                {processing ? (
                  <Icon icon={CircleNotch} size={13} className="animate-spin" />
                ) : (
                  <Icon icon={Sparkle} size={13} />
                )}
                {processing
                  ? messages.canvas.subtitleProcessingShort
                  : messages.canvas.subtitleStart}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="mt-4 min-h-0 flex-1 overflow-y-auto border-t border-zinc-200/80 dark:border-zinc-800">
        <div className="grid min-h-[520px] gap-0 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex min-h-[420px] flex-col overflow-hidden bg-zinc-100 dark:bg-zinc-900">
            <div className="relative flex flex-1 items-center justify-center p-4">
              <div
                className="relative max-h-[min(62dvh,600px)] w-full overflow-hidden rounded-xl border border-zinc-200/80 bg-zinc-950 shadow-sm dark:border-zinc-700"
                style={{ aspectRatio: `${videoWidth} / ${videoHeight}` }}
              >
                {preview ? (
                  <video
                    ref={videoRef}
                    src={preview}
                    controls={Boolean(resultUrl)}
                    muted={!resultUrl}
                    playsInline
                    className="h-full w-full object-contain"
                    onLoadedMetadata={(event) => {
                      const element = event.currentTarget;
                      setDuration(element.duration || 0);
                      setVideoWidth(element.videoWidth || 16);
                      setVideoHeight(element.videoHeight || 9);
                      setSourceReady(true);
                    }}
                    onTimeUpdate={(event) => {
                      setVideoTime(event.currentTarget.currentTime);
                    }}
                  />
                ) : null}
                {!resultUrl ? (
                  <div
                    className={`absolute inset-0 ${
                      processing ? "pointer-events-none" : "cursor-crosshair"
                    }`}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                  >
                    {regions.map((region, index) => (
                      <div
                        key={region.id}
                        className="absolute border-2 border-sky-400 bg-sky-400/15"
                        style={{
                          left: `${region.x * 100}%`,
                          top: `${region.y * 100}%`,
                          width: `${region.width * 100}%`,
                          height: `${region.height * 100}%`,
                        }}
                      >
                        <span className="absolute -top-5 left-0 rounded bg-sky-500 px-1 py-0.5 text-[10px] font-medium text-white">
                          {regionLabel(index)}
                        </span>
                        <button
                          type="button"
                          className="absolute -right-2 -top-2 flex h-4 w-4 items-center justify-center rounded-full bg-white text-zinc-500 shadow"
                          aria-label={messages.canvas.subtitleRemoveRegion}
                          onPointerDown={(event) => event.stopPropagation()}
                          onClick={(event) => {
                            event.stopPropagation();
                            removeRegion(region.id);
                          }}
                        >
                          <Icon icon={Trash} size={9} />
                        </button>
                      </div>
                    ))}
                    {draft ? (
                      <div
                        className="absolute border border-dashed border-sky-400 bg-sky-400/10"
                        style={{
                          left: `${draft.x * 100}%`,
                          top: `${draft.y * 100}%`,
                          width: `${draft.width * 100}%`,
                          height: `${draft.height * 100}%`,
                        }}
                      />
                    ) : null}
                  </div>
                ) : null}
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-zinc-200/80 px-4 py-3 text-[11px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              <span>{messages.canvas.subtitleDrawHint}</span>
              {regions.length > 0 ? (
                <button
                  type="button"
                  className="text-zinc-500 underline-offset-2 hover:text-zinc-800 hover:underline dark:hover:text-zinc-200"
                  onClick={() => {
                    setRegions([]);
                    setResultBlob(null);
                    setResultUrl((previous) => {
                      if (previous) {
                        URL.revokeObjectURL(previous);
                      }
                      return null;
                    });
                  }}
                >
                  {messages.canvas.subtitleClearRegions}
                </button>
              ) : null}
            </div>
          </div>

          <div className="space-y-5 border-t border-zinc-200 p-5 lg:border-l lg:border-t-0 dark:border-zinc-800">
            {capability.status === "checking" ? (
              <Alert
                status="info"
                title={messages.canvas.subtitleCapabilityChecking}
              >
                {messages.canvas.subtitleCapabilityCheckingHint}
              </Alert>
            ) : null}
            {capability.status === "blocked" ? (
              <Alert
                status="danger"
                title={messages.canvas.subtitleCapabilityBlocked}
              >
                <ul className="mt-1 space-y-1">
                  {capability.reasons.map((reason) => (
                    <li key={reason}>• {reason}</li>
                  ))}
                </ul>
              </Alert>
            ) : null}
            {capability.status === "slow" ? (
              <Alert
                status="warning"
                title={messages.canvas.subtitleCapabilitySlow}
              >
                <ul className="mt-1 space-y-1">
                  {capability.reasons.map((reason) => (
                    <li key={reason}>• {reason}</li>
                  ))}
                </ul>
                <p className="mt-1">
                  {messages.canvas.subtitleCapabilitySlowHint}
                </p>
              </Alert>
            ) : null}
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-400">
                {messages.canvas.subtitleRegionsTitle}
              </p>
              <div className="mt-2 space-y-2">
                {regions.length === 0 ? (
                  <p className="rounded-lg bg-zinc-50 p-3 text-xs leading-5 text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
                    {messages.canvas.subtitleEmptyRegions}
                  </p>
                ) : (
                  regions.map((region, index) => (
                    <div
                      key={region.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-zinc-200 px-2.5 py-2 text-xs dark:border-zinc-800"
                    >
                      <span className="inline-flex items-center gap-1.5 text-zinc-600 dark:text-zinc-300">
                        <Icon icon={Subtitles} size={12} />
                        {regionLabel(index)}
                      </span>
                      <button
                        type="button"
                        className="text-zinc-400 transition-colors hover:text-red-500"
                        aria-label={messages.canvas.subtitleRemoveRegion}
                        onClick={() => removeRegion(region.id)}
                      >
                        <Icon icon={Trash} size={12} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {resultBlob ? (
              <Badge tone="success" size="sm" className="gap-1">
                <Icon icon={CheckCircle} size={10} />
                {messages.canvas.subtitlePreviewBadge}
              </Badge>
            ) : null}

            {duration > 0 ? (
              <p className="text-[11px] tabular-nums text-zinc-400">
                {formatMediaTime(Math.min(videoTime, duration))} /{" "}
                {formatMediaTime(duration)}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </Modal>
  );
}
