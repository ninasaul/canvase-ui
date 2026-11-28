"use client";

import {
  CheckCircle,
  CircleNotch,
  DownloadSimple,
  Sparkle,
  UserCircle,
} from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Slider } from "@/components/ui/slider";
import { toast } from "@/components/ui/toast";
import {
  canvasMediaFileName,
  fetchCanvasNodeMedia,
  formatMediaTime,
} from "@/lib/canvas/canvas-node-media";
import { uploadPlaygroundAssetWithMeta } from "@/lib/playground-media";
import { useCanvasStore } from "@/lib/canvas/canvas-store";
import { messages } from "@/messages";

type BlurArea = "face" | "eyes";
type BlurMode = "mosaic" | "blur" | "black";
type DetectSize = "640" | "960" | "1280";

type FaceBlurMessage = {
  type?: string;
  duration?: number;
  value?: number;
  blob?: Blob;
};

function FaceBlurSetting({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h3 className="text-[11px] font-medium uppercase tracking-[0.08em] text-zinc-400">
        {label}
      </h3>
      {children}
    </section>
  );
}

/**
 * Local face blur / mosaic for image and video nodes.
 *
 * The detection + render engine is a standalone page in
 * `public/face-blur/index.html` running in a hidden same-origin iframe; this
 * component is the product UI and talks to it over `postMessage`. Nothing is
 * uploaded except the final result, which replaces the node's media.
 */
export function CanvasFaceBlurModal({
  open,
  onClose,
  canvasId,
  nodeId,
  nodeType,
  label,
  mediaUrl,
  assetId,
}: {
  open: boolean;
  onClose: () => void;
  canvasId: string;
  nodeId: string;
  nodeType: "image" | "video";
  label?: string;
  mediaUrl?: string;
  assetId?: string;
}) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const sourceRef = useRef<{ blob: Blob; name: string } | null>(null);
  const [iframeReady, setIframeReady] = useState(false);
  const [sourceLoaded, setSourceLoaded] = useState(false);
  const [engineReady, setEngineReady] = useState(false);
  const [sourceUrl, setSourceUrl] = useState<string | null>(mediaUrl ?? null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [area, setArea] = useState<BlurArea>("face");
  const [mode, setMode] = useState<BlurMode>("mosaic");
  const [strength, setStrength] = useState(5);
  const [pad, setPad] = useState(20);
  const [detect, setDetect] = useState<DetectSize>("960");
  const [duration, setDuration] = useState(0);
  const [videoTime, setVideoTime] = useState(0);
  const [progress, setProgress] = useState(0);
  const [processing, setProcessing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const updateNodeData = useCanvasStore((state) => state.updateNodeData);

  useEffect(() => {
    if (!open) {
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    void (async () => {
      try {
        const media = await fetchCanvasNodeMedia({
          canvasId,
          nodeId,
          kind: nodeType,
          label,
          mediaUrl,
          assetId,
          signal: controller.signal,
        });
        if (cancelled) {
          return;
        }
        sourceRef.current = media;
        setSourceUrl((previous) => {
          if (previous?.startsWith("blob:")) {
            URL.revokeObjectURL(previous);
          }
          return URL.createObjectURL(media.blob);
        });
      } catch (error) {
        if (!cancelled && !controller.signal.aborted) {
          toast.danger(
            error instanceof Error
              ? error.message
              : messages.canvas.faceBlurLoadFailed,
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [assetId, canvasId, label, mediaUrl, nodeId, nodeType, open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    function onMessage(event: MessageEvent) {
      if (event.origin !== window.location.origin || !event.data) {
        return;
      }
      const data = event.data as FaceBlurMessage;
      if (data.type === "momo-face-blur-loaded") {
        setSourceLoaded(true);
        if (typeof data.duration === "number") {
          setDuration(data.duration);
        }
        return;
      }
      if (data.type === "momo-face-blur-meta") {
        if (typeof data.duration === "number") {
          setDuration(data.duration);
        }
        return;
      }
      if (data.type === "momo-face-blur-preview") {
        const blob = data.blob;
        if (!(blob instanceof Blob)) {
          return;
        }
        setPreviewUrl((previous) => {
          if (previous) {
            URL.revokeObjectURL(previous);
          }
          return URL.createObjectURL(blob);
        });
        return;
      }
      if (data.type === "momo-face-blur-engine-ready") {
        setEngineReady(true);
        return;
      }
      if (data.type === "momo-face-blur-progress") {
        if (typeof data.value === "number") {
          setProgress(data.value);
        }
        return;
      }
      if (data.type !== "momo-face-blur-result") {
        return;
      }
      const blob = data.blob;
      if (!(blob instanceof Blob)) {
        return;
      }
      setResultBlob(blob);
      setResultUrl((previous) => {
        if (previous) {
          URL.revokeObjectURL(previous);
        }
        return URL.createObjectURL(blob);
      });
      setProcessing(false);
      setProgress(100);
    }

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [open]);

  useEffect(() => {
    if (!open || !sourceLoaded || !engineReady) {
      return;
    }
    const timer = window.setTimeout(() => {
      iframeRef.current?.contentWindow?.postMessage(
        {
          type: "momo-face-blur-config",
          area,
          mode,
          strength,
          pad,
          detect,
          time: videoTime,
        },
        window.location.origin,
      );
    }, 120);
    return () => window.clearTimeout(timer);
  }, [
    area,
    detect,
    engineReady,
    mode,
    open,
    pad,
    sourceLoaded,
    strength,
    videoTime,
  ]);

  useEffect(() => {
    if (!open || !iframeReady) {
      return;
    }
    const source = sourceRef.current;
    if (!source) {
      return;
    }
    iframeRef.current?.contentWindow?.postMessage(
      {
        type: "momo-face-blur-file",
        blob: source.blob,
        name: source.name,
      },
      window.location.origin,
    );
  }, [iframeReady, open, sourceUrl]);

  // Revoke only on unmount: the latest URLs live in a ref so replacing one
  // (e.g. showing a result) never revokes a blob that is still on screen.
  const objectUrlsRef = useRef<string[]>([]);
  objectUrlsRef.current = [sourceUrl, previewUrl, resultUrl].filter(
    (url): url is string => Boolean(url?.startsWith("blob:")),
  );

  useEffect(() => {
    return () => {
      for (const url of objectUrlsRef.current) {
        URL.revokeObjectURL(url);
      }
    };
  }, []);

  function clearResult() {
    setResultBlob(null);
    setResultUrl((previous) => {
      if (previous) {
        URL.revokeObjectURL(previous);
      }
      return null;
    });
    setProgress(0);
  }

  function startProcessing() {
    if (!sourceLoaded || !engineReady || processing) {
      return;
    }
    setProcessing(true);
    setProgress(0);
    iframeRef.current?.contentWindow?.postMessage(
      {
        type: "momo-face-blur-config",
        area,
        mode,
        strength,
        pad,
        detect,
      },
      window.location.origin,
    );
    iframeRef.current?.contentWindow?.postMessage(
      { type: "momo-face-blur-export" },
      window.location.origin,
    );
  }

  function applyResult() {
    if (!resultBlob || uploading) {
      return;
    }
    setUploading(true);
    const outputName = canvasMediaFileName(
      label,
      nodeType,
      resultBlob.type,
      "-blurred",
    );
    void uploadPlaygroundAssetWithMeta(
      new File([resultBlob], outputName, {
        type:
          resultBlob.type ||
          (nodeType === "image" ? "image/png" : "video/mp4"),
      }),
      { allowedKinds: [nodeType], filename: outputName },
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
        toast.success(messages.canvas.faceBlurDone);
        onClose();
      })
      .catch((error) => {
        toast.danger(
          error instanceof Error
            ? error.message
            : messages.canvas.faceBlurFailed,
        );
      })
      .finally(() => setUploading(false));
  }

  const preview = resultUrl ?? previewUrl ?? sourceUrl;
  const canStart = sourceLoaded && engineReady && !processing && !resultBlob;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={messages.canvas.faceBlurTitle}
      description={messages.canvas.faceBlurHint}
      size="5xl"
      closeLabel={messages.close}
      contentScrollable={false}
      footer={
        <div className="flex w-full items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
            {processing || uploading ? (
              <Icon icon={CircleNotch} size={12} className="animate-spin" />
            ) : null}
            <span className="truncate">
              {uploading
                ? messages.canvas.faceBlurUploading
                : processing
                  ? messages.canvas.faceBlurProcessing
                  : resultBlob
                    ? messages.canvas.faceBlurPreviewReady
                    : !sourceLoaded
                      ? messages.canvas.faceBlurLoading
                      : !engineReady
                        ? messages.canvas.faceBlurEngineLoading
                        : messages.canvas.faceBlurIdle}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={onClose}
              disabled={uploading}
            >
              {messages.cancel}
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
                {messages.canvas.faceBlurApply}
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={startProcessing}
                disabled={!canStart}
              >
                {processing ? (
                  <Icon icon={CircleNotch} size={13} className="animate-spin" />
                ) : (
                  <Icon icon={Sparkle} size={13} />
                )}
                {processing
                  ? messages.canvas.faceBlurProcessing
                  : messages.canvas.faceBlurStart}
              </Button>
            )}
          </div>
        </div>
      }
    >
      <div className="mt-4 min-h-0 flex-1 overflow-y-auto border-t border-zinc-200/80 dark:border-zinc-800">
        <div className="grid min-h-[520px] gap-0 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-h-[420px] flex-col overflow-hidden bg-zinc-100 lg:min-h-[620px] dark:bg-zinc-900">
            <div className="relative flex min-h-0 flex-1 items-center justify-center p-4">
              {preview ? (
                nodeType === "image" || (!resultBlob && previewUrl) ? (
                  // eslint-disable-next-line @next/next/no-img-element -- live preview is a local blob URL
                  <img
                    src={preview}
                    alt=""
                    className="max-h-[min(58dvh,560px)] max-w-full rounded-xl border border-zinc-200/80 bg-white object-contain shadow-sm dark:border-zinc-700 dark:bg-zinc-950"
                  />
                ) : (
                  <video
                    src={preview}
                    controls
                    autoPlay
                    playsInline
                    className="max-h-[min(58dvh,560px)] max-w-full rounded-xl border border-zinc-200/80 bg-zinc-950 shadow-sm dark:border-zinc-700"
                  />
                )
              ) : (
                <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <Icon icon={CircleNotch} size={14} className="animate-spin" />
                  {messages.canvas.faceBlurLoading}
                </div>
              )}
              {progress > 0 && progress < 100 ? (
                <div className="absolute inset-x-4 bottom-4 overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-1 rounded-full bg-white/80 transition-[width] duration-200"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              ) : null}
              {resultBlob ? (
                <Badge
                  tone="success"
                  size="sm"
                  className="absolute left-4 top-4 gap-1"
                >
                  <Icon icon={CheckCircle} size={10} />
                  {messages.canvas.faceBlurPreviewBadge}
                </Badge>
              ) : null}
            </div>
            {!resultBlob && nodeType === "video" && duration > 0 ? (
              <div className="border-t border-zinc-200/80 bg-white/70 px-4 py-3 backdrop-blur-sm dark:border-zinc-800 dark:bg-zinc-950/60">
                <Slider
                  value={Math.min(videoTime, duration)}
                  min={0}
                  max={duration}
                  step={0.1}
                  showValue={false}
                  onChange={(next) => {
                    clearResult();
                    setVideoTime(next);
                  }}
                />
                <div className="mt-1 flex items-center justify-between text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                  <span>{formatMediaTime(videoTime)}</span>
                  <span>{messages.canvas.faceBlurFramePreview}</span>
                  <span>{formatMediaTime(duration)}</span>
                </div>
              </div>
            ) : null}
          </div>

          <div className="space-y-6 border-t border-zinc-200 p-5 lg:border-l lg:border-t-0 dark:border-zinc-800">
            <FaceBlurSetting label={messages.canvas.faceBlurArea}>
              <SegmentedTabs<BlurArea>
                value={area}
                onChange={(next) => {
                  clearResult();
                  setArea(next);
                }}
                fullWidth
                options={[
                  {
                    value: "face",
                    label: messages.canvas.faceBlurAreaFace,
                    icon: <Icon icon={UserCircle} size={13} />,
                  },
                  {
                    value: "eyes",
                    label: messages.canvas.faceBlurAreaEyes,
                  },
                ]}
              />
            </FaceBlurSetting>

            <FaceBlurSetting label={messages.canvas.faceBlurMode}>
              <SegmentedTabs<BlurMode>
                value={mode}
                onChange={(next) => {
                  clearResult();
                  setMode(next);
                }}
                fullWidth
                size="xs"
                options={[
                  { value: "mosaic", label: messages.canvas.faceBlurModeMosaic },
                  { value: "blur", label: messages.canvas.faceBlurModeBlur },
                  { value: "black", label: messages.canvas.faceBlurModeBlack },
                ]}
              />
            </FaceBlurSetting>

            <FaceBlurSetting
              label={messages.canvas.faceBlurStrength.replace(
                "{value}",
                String(strength),
              )}
            >
              <Slider
                value={strength}
                min={1}
                max={10}
                onChange={(next) => {
                  clearResult();
                  setStrength(next);
                }}
                formatValue={(value) => String(value)}
              />
            </FaceBlurSetting>

            <FaceBlurSetting label={messages.canvas.faceBlurPad}>
              <Slider
                value={pad}
                min={0}
                max={60}
                step={5}
                onChange={(next) => {
                  clearResult();
                  setPad(next);
                }}
                formatValue={(value) => `${value}%`}
              />
            </FaceBlurSetting>

            <FaceBlurSetting label={messages.canvas.faceBlurDetect}>
              <SegmentedTabs<DetectSize>
                value={detect}
                onChange={(next) => {
                  clearResult();
                  setDetect(next);
                }}
                fullWidth
                size="xs"
                options={[
                  { value: "640", label: messages.canvas.faceBlurDetectFast },
                  { value: "960", label: messages.canvas.faceBlurDetectStandard },
                  { value: "1280", label: messages.canvas.faceBlurDetectPrecise },
                ]}
              />
            </FaceBlurSetting>

            <div className="flex items-start gap-2 rounded-lg bg-zinc-50 p-3 text-[11px] leading-5 text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
              <Icon
                icon={DownloadSimple}
                size={13}
                className="mt-0.5 shrink-0"
              />
              <span>{messages.canvas.faceBlurLocalHint}</span>
            </div>
          </div>
        </div>
      </div>

      {/* The processing engine runs in a hidden same-origin frame; the visible
          controls and preview above are the product UI. */}
      <iframe
        ref={iframeRef}
        title={messages.canvas.faceBlurTitle}
        src="/face-blur/index.html?embed=1"
        className="hidden"
        sandbox="allow-scripts allow-same-origin allow-downloads"
        onLoad={() => setIframeReady(true)}
      />
    </Modal>
  );
}
