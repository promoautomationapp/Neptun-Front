import React, { useEffect } from "react";
import { t } from "./i18n";
import { RotateIcon } from "./BrochureRotateTool";
import { ToolbarTooltip } from "./ToolbarTooltip";
import "../../styles/canvas-tools.css";

export type CanvasTool = "pointer" | "text" | "comment" | "rotate" | "products";
export interface CanvasToolsProps {
  activeTool: CanvasTool;
  onSelect: (tool: CanvasTool) => void;
  disabled?: boolean;
  readOnly?: boolean;
  commentCount?: number;
  enableRotation?: boolean;
  enableProductLayout?: boolean;
  iconOnly?: boolean;
}
const tools = [
  { id: "pointer", label: "Pointer", caption: "Pointer", shortcut: "V" },
  { id: "text", label: "Add text anywhere", caption: "Text", shortcut: "T" },
  { id: "rotate", label: "Rotate elements", caption: "Rotate", shortcut: "R" },
  { id: "products", label: "Move and resize products", caption: "Product layout", shortcut: "G" },
  {
    id: "comment",
    label: "Comment anywhere",
    caption: "Comment",
    shortcut: "C",
  },
] as const;

export function CanvasTools({
  activeTool,
  onSelect,
  disabled,
  readOnly = false,
  commentCount = 0,
  enableRotation = false,
  enableProductLayout = false,
  iconOnly = false,
}: CanvasToolsProps) {
  const available = tools.filter((tool) =>
    (!readOnly || tool.id === "pointer" || tool.id === "comment") &&
    (tool.id !== "rotate" || enableRotation) &&
    (tool.id !== "products" || enableProductLayout),
  );
  useEffect(() => {
    if (disabled) return;
    const shortcut = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat)
        return;
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest(
          "input, textarea, select, [contenteditable='true'], [role='textbox']",
        )
      )
        return;
      const tool = available.find(
        (item) => item.shortcut.toLowerCase() === event.key.toLowerCase(),
      );
      if (!tool) return;
      event.preventDefault();
      onSelect(tool.id);
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [disabled, available, onSelect]);
  return (
    <div
      className="cs-canvas-tools"
      role="toolbar"
      aria-label={t("Canvas tools")}
    >
      {available.map((tool) => (
          <button
            key={tool.id}
            type="button"
            disabled={disabled}
            aria-label={
              tool.id === "comment"
                ? `${t(tool.label)}${commentCount ? ` · ${commentCount}` : ""}`
                : t(tool.label)
            }
            aria-pressed={activeTool === tool.id}
            aria-keyshortcuts={tool.shortcut}
            title={iconOnly && tool.id !== "pointer" ? undefined : `${t(tool.label)} · ${tool.shortcut}`}
            onClick={() => onSelect(tool.id)}
          >
            {tool.id === "rotate" ? (
              <RotateIcon />
            ) : (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {tool.id === "pointer" ? (
                  <path d="m5 3 14 10-7 1-3 7Z" />
                ) : tool.id === "text" ? (
                  <path d="M4 6V3h16v3M12 3v18M8 21h8" />
                ) : tool.id === "products" ? (
                  <path d="M4 4h16v16H4zM4 12h16M12 4v8" />
                ) : (
                  <path d="M20 11a8 8 0 0 1-8 8H7l-4 3V11a8 8 0 1 1 17 0ZM8 9h8M8 13h5" />
                )}
              </svg>
            )}
            {iconOnly && tool.id !== "pointer"
              ? <ToolbarTooltip label={`${t(tool.label)} · ${tool.shortcut}`} />
              : <span>{t(tool.caption)}</span>}
            {tool.id === "comment" && commentCount > 0 && (
              <span className="cs-canvas-comment-count">{commentCount}</span>
            )}
            <kbd aria-hidden="true">{tool.shortcut}</kbd>
          </button>
        ))}
    </div>
  );
}
