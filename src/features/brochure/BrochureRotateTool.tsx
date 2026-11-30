import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, RefObject } from "react";
import { createPortal } from "react-dom";
import {
  ROTATION_TARGET,
  commitRotation,
  normalizeRotation,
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

const pointerAngle = (x: number, y: number, centerX: number, centerY: number) =>
  (Math.atan2(y - centerY, x - centerX) * 180) / Math.PI;
const savedAngle = (element: HTMLElement) =>
  Number(element.dataset.rotationAngle) || 0;
const rotationFrame = (element: HTMLElement) =>
  element.querySelector(":scope > [data-rotation-bounds]") || element;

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
}: {
  canvasRef: RefObject<HTMLDivElement | null>;
  onChange: (key: string, angle: number) => void;
  onClose: () => void;
}) {
  const [targets, setTargets] = useState<HTMLElement[]>([]);
  const [selected, setSelected] = useState<HTMLElement | null>(null);
  const [bounds, setBounds] = useState<DOMRect | null>(null);
  const [angle, setAngle] = useState("");
  const gesture = useRef<RotationGesture | null>(null);
  const numberField = useRef<HTMLInputElement>(null);

  function select(element: HTMLElement | null) {
    setSelected(element);
    setAngle(element ? String(savedAngle(element)) : "");
  }

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const collect = () => {
      setTargets(
        [...canvas.querySelectorAll<HTMLElement>(ROTATION_TARGET)].filter(
          (element) =>
            element.getClientRects().length &&
            getComputedStyle(element).visibility === "visible",
        ),
      );
    };
    const choose = (event: PointerEvent) => {
      if (event.button !== 0 || !(event.target instanceof Element)) return;
      const element = event.target.closest<HTMLElement>(ROTATION_TARGET);
      event.preventDefault();
      event.stopPropagation();
      select(element);
    };
    const stopClick = (event: MouseEvent) => {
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
  function measure(node: HTMLElement) {
    const rect = rotationFrame(node).getBoundingClientRect();
    const viewport = canvasRef.current
      ?.closest(".cs-preview-viewport")
      ?.getBoundingClientRect();
    setBounds(
      rect.width &&
        rect.height &&
        (!viewport ||
          (rect.bottom > viewport.top &&
            rect.top < viewport.bottom &&
            rect.right > viewport.left &&
            rect.left < viewport.right))
        ? rect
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
    if (canvasRef.current) observer?.observe(canvasRef.current);
    window.addEventListener("scroll", refresh, true);
    window.addEventListener("resize", refresh);
    return () => {
      observer?.disconnect();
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
          </div>,
          document.body,
        )}
    </div>
  );
}
