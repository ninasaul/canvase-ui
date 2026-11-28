"use client";

import { ArrowClockwise, ImageBroken } from "@phosphor-icons/react";
import {
  useEffect,
  useState,
  type ImgHTMLAttributes,
  type SyntheticEvent,
} from "react";

import { Icon } from "@/components/ui/icon";
import { messages } from "@/messages";

export type ImageLoadStatus = "loading" | "loaded" | "error";

export type ImageProps = Omit<
  ImgHTMLAttributes<HTMLImageElement>,
  "src" | "alt" | "className" | "onLoad" | "onError"
> & {
  src?: string | null;
  alt?: string;
  /**
   * Sizing / rounding of the image box. The wrapper owns the layout; it is the
   * element that keeps its size while the image loads or fails.
   */
  className?: string;
  /** Extra classes on the `<img>` itself (transitions, filters). */
  imageClassName?: string;
  fit?: "cover" | "contain";
  /** Tried when `src` fails — e.g. fall back from a thumbnail to the original. */
  fallbackSrc?: string | null;
  /** Offer a "reload" action in the failed state. Default `true`. */
  retryable?: boolean;
  /** Icon-only failed state, for thumbnails too small for text. */
  compact?: boolean;
  /** Override the default failed-state label. */
  errorLabel?: string;
  /**
   * Surface for the loading/failed states. Replaces the default
   * `bg-zinc-50 dark:bg-zinc-900` — useful inside dark viewers.
   */
  stateClassName?: string;
  onLoad?: (event: SyntheticEvent<HTMLImageElement>) => void;
  onError?: (event: SyntheticEvent<HTMLImageElement>) => void;
  onStatusChange?: (status: ImageLoadStatus) => void;
};

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/**
 * Cache-busting retry only makes sense for network URLs; blob:/data: URLs must
 * stay byte-for-byte identical or they stop resolving.
 */
function withRetry(url: string, attempt: number): string {
  if (attempt <= 0 || !/^https?:/i.test(url)) {
    return url;
  }
  return `${url}${url.includes("?") ? "&" : "?"}imageRetry=${attempt}`;
}

/**
 * Remote-image wrapper with explicit loading and failed states.
 *
 * A broken remote URL used to leave the browser's broken-image glyph behind.
 * This keeps the box's size, shows a neutral placeholder while loading, and
 * turns a failure into a readable state with an optional reload.
 */
export function Image({
  src,
  alt = "",
  className,
  imageClassName,
  fit = "cover",
  fallbackSrc,
  retryable = true,
  compact = false,
  errorLabel,
  stateClassName,
  onLoad,
  onError,
  onStatusChange,
  draggable = false,
  ...imgProps
}: ImageProps) {
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(src ?? null);
  const [status, setStatus] = useState<ImageLoadStatus>(
    src ? "loading" : "error",
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setResolvedSrc(src ?? null);
    setStatus(src ? "loading" : "error");
    setAttempt(0);
  }, [src]);

  function handleError(event: SyntheticEvent<HTMLImageElement>) {
    onError?.(event);
    if (fallbackSrc && resolvedSrc !== fallbackSrc) {
      setResolvedSrc(fallbackSrc);
      setStatus("loading");
      return;
    }
    setStatus("error");
    onStatusChange?.("error");
  }

  function handleLoad(event: SyntheticEvent<HTMLImageElement>) {
    // Some browsers fire `load` for an empty/broken payload (0×0).
    if (event.currentTarget.naturalWidth === 0) {
      handleError(event);
      return;
    }
    setStatus("loaded");
    onLoad?.(event);
    onStatusChange?.("loaded");
  }

  function retry() {
    setAttempt((value) => value + 1);
    setResolvedSrc(src ?? null);
    setStatus(src ? "loading" : "error");
  }

  const showImage = Boolean(resolvedSrc) && status !== "error";
  const label = errorLabel ?? messages.imageLoadFailed;

  return (
    <div className={cx("relative overflow-hidden", className)}>
      {showImage ? (
        <img
          key={`${resolvedSrc}-${attempt}`}
          src={withRetry(resolvedSrc ?? "", attempt)}
          alt={alt}
          draggable={draggable}
          className={cx(
            "block h-full w-full transition-opacity duration-200",
            fit === "contain" ? "object-contain" : "object-cover",
            status === "loading" ? "opacity-0" : "opacity-100",
            imageClassName,
          )}
          onLoad={handleLoad}
          onError={handleError}
          {...imgProps}
        />
      ) : null}

      {status === "loading" ? (
        <span
          aria-hidden
          className={cx(
            "pointer-events-none absolute inset-0 animate-pulse",
            stateClassName ?? "bg-zinc-100 dark:bg-zinc-800",
          )}
        />
      ) : null}

      {status === "error" ? (
        <span
          className={cx(
            "absolute inset-0 flex items-center justify-center",
            compact ? "px-1" : "flex-col gap-1 px-2 text-center",
            stateClassName ??
              "bg-zinc-50 text-zinc-400 dark:bg-zinc-900 dark:text-zinc-500",
          )}
        >
          {compact ? (
            <span role="img" aria-label={label}>
              <Icon
                icon={ImageBroken}
                size={14}
                className="text-amber-500/80 dark:text-amber-400/80"
              />
            </span>
          ) : (
            <>
              <Icon
                icon={ImageBroken}
                size={18}
                aria-hidden
                className="text-amber-500/80 dark:text-amber-400/80"
              />
              <span className="line-clamp-2 text-[10px] font-medium leading-tight">
                {label}
              </span>
              {retryable ? (
                <button
                  type="button"
                  onClick={(event) => {
                    // The failed state can sit inside a link or a clickable card.
                    event.preventDefault();
                    event.stopPropagation();
                    retry();
                  }}
                  onPointerDown={(event) => event.stopPropagation()}
                  className="mt-0.5 inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                  <Icon icon={ArrowClockwise} size={10} aria-hidden />
                  {messages.imageRetry}
                </button>
              ) : null}
            </>
          )}
        </span>
      ) : null}
    </div>
  );
}
