import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject } from "react";
import { createPortal } from "react-dom";
import {
  ROTATION_TARGET,
  brochureOffsetTranslation,
  commitRotation,
  normalizeRotation,
  type BrochureElementOffset,
} from "./brochureRotation";
import { t } from "./i18n";
import "../../styles/brochure-rotation.css";

type RotationGesture = {
  element: HTMLElement;
  pointerId: number;
  centerX: number;
  centerY: number;
  start: number;
  angle: number;
  next: number;
  transform: string;
  inlineTransform: string;
};

type MoveGesture = {
  element: HTMLElement;
  pointerId: number;
  x: number;
  y: number;
  inlineTranslate: string;
  offsetAt: (x: number, y: number) => BrochureElementOffset;
  next?: BrochureElementOffset;
};

const pointerAngle = (x: number, y: number, centerX: number, centerY: number) =>
  (Math.atan2(y - centerY, x - centerX) * 180) / Math.PI;
const savedAngle = (element: HTMLElement) =>
  Number(element.dataset.rotationAngle) || 0;
const rotationFrame = (element: HTMLElement) =>
  element.querySelector(":scope > [data-rotation-bounds]") || element;

// Measure the translation axes with the editor's actual zoom and every parent
// transform applied. The saved offset uses the same responsive unit as the page.
function elementOffsetAt(element: HTMLElement) {
  const visible = element.getBoundingClientRect();
  const original = element.style.translate;
  element.style.translate = "0 0";
  const origin = element.getBoundingClientRect();
  element.style.translate = "1cqw 0";
  const right = element.getBoundingClientRect();
  element.style.translate = "0 1cqw";
  const down = element.getBoundingClientRect();
  element.style.translate = original;
  const a = right.left - origin.left;
  const b = right.top - origin.top;
  const c = down.left - origin.left;
  const d = down.top - origin.top;
  const determinant = a * d - b * c;
  if (!determinant || !Number.isFinite(determinant)) return;
  return (dx: number, dy: number) => {
    const x = visible.left - origin.left + dx;
    const y = visible.top - origin.top + dy;
    return { x: (x * d - y * c) / determinant, y: (y * a - x * b) / determinant };
  };
}

export function RotateIcon() {
  return (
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
      <path d="M20 9a8 8 0 1 0 .4 5M20 4v5h-5" />
    </svg>
  );
}

export function BrochureRotateTool({
  canvasRef,
  onChange,
  onClose,
  onMoveElement,
}: {
  canvasRef: RefObject<HTMLDivElement | null>;
  onChange: (key: string, angle: number) => void;
  onClose: () => void;
  onMoveElement?: (key: string, offset: BrochureElementOffset | null) => void;
}) {
  const [targets, setTargets] = useState<HTMLElement[]>([]);
  const [selected, setSelected] = useState<HTMLElement | null>(null);
  const [bounds, setBounds] = useState<DOMRect | null>(null);
  const [angle, setAngle] = useState("");
  const gesture = useRef<RotationGesture | null>(null);
  const moving = useRef<MoveGesture | null>(null);
  const numberField = useRef<HTMLInputElement>(null);

  function select(element: HTMLElement | null) {
    setSelected(element);
    setAngle(element ? String(savedAngle(element)) : "");
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const collect = () => {
      setTargets(
        [...canvas.querySelectorAll<HTMLElement>(ROTATION_TARGET)].filter(
          (element) =>
            rotationFrame(element).getClientRects().length &&
            getComputedStyle(element).visibility === "visible",
        ),
      );
    };
    const editorControl = (target: Element) =>
      target.closest("button, input, textarea, select, [data-export-hide='true']");
    const choose = (event: PointerEvent) => {
      if (event.button !== 0 || !(event.target instanceof Element)) return;
      if (!editorControl(event.target))
        select(event.target.closest<HTMLElement>(ROTATION_TARGET));
    };
    const stopClick = (event: MouseEvent) => {
      if (!(event.target instanceof Element) || editorControl(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    const observer = new MutationObserver(collect);
    observer.observe(canvas, {
      childList: true,
      subtree: true,
      attributeFilter: [
        "data-brochure-rotation",
        "data-rotation-label",
        "data-rotation-angle",
      ],
    });
    canvas.addEventListener("pointerdown", choose, true);
    canvas.addEventListener("click", stopClick, true);
    canvas.addEventListener("dblclick", stopClick, true);
    collect();
    return () => {
      observer.disconnect();
      canvas.removeEventListener("pointerdown", choose, true);
      canvas.removeEventListener("click", stopClick, true);
      canvas.removeEventListener("dblclick", stopClick, true);
      if (gesture.current) {
        gesture.current.element.style.transform =
          gesture.current.inlineTransform;
        delete gesture.current.element.dataset.rotationPreview;
      }
      if (moving.current) {
        moving.current.element.style.translate = moving.current.inlineTranslate;
        delete moving.current.element.dataset.brochureMovePreview;
      }
    };
  }, [canvasRef]);

  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector('[role="dialog"]'))
        onClose();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [onClose]);

  const element = selected?.isConnected ? selected : null;
  const currentAngle = element ? savedAngle(element) : 0;
  const moveKey = element?.dataset.brochureRotation;
  const canFreeMove = onMoveElement && moveKey && !moveKey.startsWith('["artwork",');
  function measure(node: HTMLElement) {
    const rect = rotationFrame(node).getBoundingClientRect();
    const viewport = canvasRef.current
      ?.closest(".cs-preview-viewport")
      ?.getBoundingClientRect();
    setBounds((previous) =>
      rect.width &&
        rect.height &&
        (moving.current || gesture.current || !viewport ||
          (rect.bottom > viewport.top &&
            rect.top < viewport.bottom &&
            rect.right > viewport.left &&
            rect.left < viewport.right))
        ? previous && (["left", "top", "width", "height"] as const)
            .every((property) => previous[property] === rect[property])
          ? previous
          : rect
        : null,
    );
  }

  useLayoutEffect(() => {
    if (!element) {
      setBounds(null);
      return;
    }
    const refresh = () => measure(element);
    refresh();
    const observer =
      typeof ResizeObserver === "function" ? new ResizeObserver(refresh) : null;
    observer?.observe(rotationFrame(element));
    const canvas = canvasRef.current;
    if (canvas) observer?.observe(canvas);
    const edits = new MutationObserver(refresh);
    if (canvas)
      edits.observe(canvas, { subtree: true, attributes: true, attributeFilter: ["style", "class"] });
    window.addEventListener("scroll", refresh, true);
    window.addEventListener("resize", refresh);
    return () => {
      observer?.disconnect();
      edits.disconnect();
      window.removeEventListener("scroll", refresh, true);
      window.removeEventListener("resize", refresh);
    };
  }, [element, currentAngle, canvasRef]);

  function setRotation(value: number) {
    if (!element) return;
    const degrees = normalizeRotation(value);
    setAngle(String(degrees));
    if (degrees !== savedAngle(element))
      commitRotation(element, degrees, onChange);
  }

  function start(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!element || event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const rect = rotationFrame(element).getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const initialAngle = savedAngle(element);
    const transform = getComputedStyle(element).transform;
    gesture.current = {
      element,
      pointerId: event.pointerId,
      centerX,
      centerY,
      start: pointerAngle(event.clientX, event.clientY, centerX, centerY),
      angle: initialAngle,
      next: initialAngle,
      transform: transform === "none" ? "" : transform,
      inlineTransform: element.style.transform,
    };
  }

  function move(event: ReactPointerEvent<HTMLButtonElement>) {
    const action = gesture.current;
    if (!action || action.pointerId !== event.pointerId) return;
    const degrees =
      action.angle +
      pointerAngle(
        event.clientX,
        event.clientY,
        action.centerX,
        action.centerY,
      ) -
      action.start;
    action.next = normalizeRotation(
      event.shiftKey ? Math.round(degrees / 15) * 15 : degrees,
    );
    action.element.dataset.rotationPreview = "true";
    action.element.style.transform =
      `${action.transform} rotate(${action.next - action.angle}deg)`.trim();
    setAngle(String(action.next));
    measure(action.element);
  }

  function end(event: ReactPointerEvent<HTMLButtonElement>, cancelled = false) {
    const action = gesture.current;
    if (!action || action.pointerId !== event.pointerId) return;
    gesture.current = null;
    action.element.style.transform = action.inlineTransform;
    delete action.element.dataset.rotationPreview;
    measure(action.element);
    if (cancelled) setAngle(String(action.angle));
    else setRotation(action.next);
  }

  function startMove(event: ReactPointerEvent<HTMLButtonElement>) {
    if (!element || !canFreeMove || event.button !== 0) return;
    const offsetAt = elementOffsetAt(element);
    if (!offsetAt) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    moving.current = {
      element,
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      inlineTranslate: element.style.translate,
      offsetAt,
    };
    element.dataset.brochureMovePreview = "true";
  }

  function moveElement(event: ReactPointerEvent<HTMLButtonElement>) {
    const action = moving.current;
    if (!action || action.pointerId !== event.pointerId) return;
    const dx = event.clientX - action.x;
    const dy = event.clientY - action.y;
    if (!action.next && Math.hypot(dx, dy) < 3) return;
    action.next = action.offsetAt(dx, dy);
    action.element.style.translate = brochureOffsetTranslation(action.next);
    measure(action.element);
  }

  function endMove(event: ReactPointerEvent<HTMLButtonElement>, cancelled = false) {
    const action = moving.current;
    if (!action || action.pointerId !== event.pointerId) return;
    moving.current = null;
    action.element.style.translate = action.inlineTranslate;
    delete action.element.dataset.brochureMovePreview;
    const key = action.element.dataset.brochureRotation;
    if (!cancelled && key && action.next) onMoveElement?.(key, action.next);
    measure(action.element);
  }

  return (
    <div className="cs-rotate-options" data-export-hide="true">
      <select
        aria-label={t("Element to rotate")}
        value={element ? targets.indexOf(element) : -1}
        onChange={(event) =>
          select(targets[Number(event.target.value)] || null)
        }
      >
        <option value={-1}>{t("Select an element to rotate")}</option>
        {targets.map((item, index) => (
          <option key={index} value={index}>
            {item.dataset.rotationLabel}
          </option>
        ))}
      </select>
      {element && (
        <label className="cs-rotation-angle">
          <input
            ref={numberField}
            type="number"
            step="0.1"
            aria-label={t("Rotation angle in degrees")}
            value={angle}
            onChange={(event) => setAngle(event.target.value)}
            onBlur={() =>
              setRotation(angle.trim() ? Number(angle) : currentAngle)
            }
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
          />
          <span aria-hidden="true">°</span>
        </label>
      )}
      {canFreeMove && element?.dataset.brochureMoved && (
        <button type="button" onClick={() => onMoveElement(moveKey, null)}>
          {t("Reset position")}
        </button>
      )}
      {element &&
        bounds &&
        createPortal(
          <div
            className="cs-rotation-selection"
            data-export-hide="true"
            style={{
              left: bounds.left,
              top: bounds.top,
              width: bounds.width,
              height: bounds.height,
            }}
          >
            <button
              type="button"
              className="cs-rotation-handle"
              aria-label={t("Drag to rotate")}
              title={t("Drag to rotate")}
              onPointerDown={start}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={(event) => end(event, true)}
              onLostPointerCapture={(event) => end(event, true)}
              onClick={() => numberField.current?.focus()}
            >
              <RotateIcon />
            </button>
            {canFreeMove && (
              <button
                type="button"
                className="cs-rotation-handle cs-rotation-move-handle"
                aria-label={t("Drag to move")}
                title={t("Drag to move")}
                onPointerDown={startMove}
                onPointerMove={moveElement}
                onPointerUp={endMove}
                onPointerCancel={(event) => endMove(event, true)}
                onLostPointerCapture={(event) => endMove(event, true)}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3v18M3 12h18m-12-6 3-3 3 3m-6 12 3 3 3-3m3-9 3 3-3 3M6 9l-3 3 3 3" />
                </svg>
              </button>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
