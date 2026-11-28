"use client";

import { useReactFlowStoreApi } from "@xyflow/react";
import { useEffect, useRef } from "react";

/**
 * Zoom percentage. Written straight into the DOM from a store subscription:
 * `useViewport()` re-rendered this label on every pan/zoom frame.
 */
export function CanvasZoomLabel() {
  const { viewportStore } = useReactFlowStoreApi();
  const ref = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const apply = (zoom: number) => {
      element.textContent = `${Math.round(zoom * 100)}%`;
    };
    apply(viewportStore.getState().transform[2]);
    return viewportStore.subscribe((state, previous) => {
      if (state.transform[2] !== previous.transform[2]) {
        apply(state.transform[2]);
      }
    });
  }, [viewportStore]);

  return (
    <span
      ref={ref}
      className="min-w-9 text-center text-[10px] tabular-nums text-zinc-500"
    />
  );
}
