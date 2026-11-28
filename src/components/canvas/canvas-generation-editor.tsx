"use client";

import { ArrowsInSimple, ArrowsOutSimple } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { Tooltip } from "@/components/ui/tooltip";
import { messages } from "@/messages";

/**
 * Expands a canvas generation composer into a full dialog.
 *
 * The dock stays the quick path; the dialog is the same composer with more
 * room for prompt, references and settings. Both render the same component
 * state, so switching back and forth never loses an edit.
 */
export function CanvasGenerationExpandButton({
  onClick,
  className = "absolute right-3 top-3 z-20",
}: {
  onClick: () => void;
  className?: string;
}) {
  return (
    <Tooltip
      content={messages.canvas.openGenerationEditor}
      className={`nodrag nopan inline-flex ${className}`.trim()}
    >
      <button
        type="button"
        className="inline-flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-700 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
        aria-label={messages.canvas.openGenerationEditor}
        onClick={(event) => {
          event.stopPropagation();
          onClick();
        }}
      >
        <Icon icon={ArrowsOutSimple} size={14} />
      </button>
    </Tooltip>
  );
}

export function CanvasGenerationEditorModal({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={messages.canvas.generationEditorTitle}
      size="5xl"
      closeLabel={messages.canvas.collapseGenerationEditor}
      closeIcon={<Icon icon={ArrowsInSimple} size={16} />}
      contentClassName="p-4 sm:p-5"
    >
      <div className="generation-editor-dialog min-w-0">{children}</div>
    </Modal>
  );
}
