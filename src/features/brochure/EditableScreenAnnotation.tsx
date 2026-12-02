import React from "react";
import { ScreenSizeAnnotation } from "./ScreenSizeAnnotation";
import { useBrochureRotation } from "./brochureRotation";
import { t } from "./i18n";
import {
  photoAnchoredAnnotationStyle,
  resolveScreenAnnotationPlacement,
  screenAnnotationPlacementStyle,
} from "./screenAnnotationGeometry";
import type {
  ResolvedScreenAnnotationPlacement,
  ScreenAnnotationPlacement,
  ScreenAnnotationType,
} from "./screenAnnotationGeometry";
import "../../styles/product-layout-controls.css";

interface EditableScreenAnnotationProps {
  product: { code?: string; name?: string; screenAnnotationPlacement?: ScreenAnnotationPlacement };
  inches: number | string | null;
  type: ScreenAnnotationType;
  anchorToPhoto?: boolean;
  monitor?: boolean;
  televisionVariant?: "default" | "black-friday";
  className?: string;
  style?: React.CSSProperties;
  onChange?: (
    field: "screenAnnotationPlacement",
    value: ScreenAnnotationPlacement,
  ) => void;
}
interface AnnotationGesture {
  mode: "move" | "resize";
  x: number;
  y: number;
  width: number;
  initial: ResolvedScreenAnnotationPlacement;
  next?: ResolvedScreenAnnotationPlacement;
}

export function EditableScreenAnnotation({
  product,
  inches,
  type,
  anchorToPhoto = false,
  monitor = false,
  televisionVariant = "default",
  className = "",
  style,
  onChange,
}: EditableScreenAnnotationProps) {
  const rotate = useBrochureRotation("product", product.code);
  const saved: ScreenAnnotationPlacement | undefined =
    product.screenAnnotationPlacement;
  const inset = televisionVariant === "black-friday" ? 6 : 2;
  const [placement, setPlacement] = React.useState<ScreenAnnotationPlacement>(
    resolveScreenAnnotationPlacement(type, saved, inset),
  );
  React.useEffect(
    () => setPlacement(resolveScreenAnnotationPlacement(type, saved, inset)),
    [saved, type, inset],
  );
  const gesture = React.useRef<AnnotationGesture | null>(null);
  if (placement.hidden) return null;
  const scale = placement.scale ?? 1;
  const cornerResize = anchorToPhoto && type === "television";
  const labelStyle = {
    ...style,
    ...(anchorToPhoto
      ? photoAnchoredAnnotationStyle(type, scale, televisionVariant, monitor)
      : screenAnnotationPlacementStyle(type, placement)),
  };
  function begin(
    event: React.PointerEvent<HTMLElement>,
    mode: AnnotationGesture["mode"],
  ) {
    if (!onChange) return;
    const element = event.currentTarget.closest(".screen-size-annotation");
    const width = anchorToPhoto
      ? (element?.getBoundingClientRect().width ?? 0) / scale
      : element?.closest(".brochure-page,.social-canvas")?.getBoundingClientRect().width;
    if (!width) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    gesture.current = {
      mode,
      x: event.clientX,
      y: event.clientY,
      width,
      initial: resolveScreenAnnotationPlacement(type, placement),
    };
  }
  function move(event: React.PointerEvent<HTMLElement>) {
    const action = gesture.current;
    if (!action) return;
    const dx = ((event.clientX - action.x) / action.width) * 100;
    const dy = ((event.clientY - action.y) / action.width) * 100;
    const scaleChange = anchorToPhoto
      ? ((cornerResize ? -dx : dx) + dy) / 200
      : (dx + dy) / 10;
    action.next =
      action.mode === "move"
        ? {
            ...action.initial,
            x: action.initial.x + dx,
            y: action.initial.y + dy,
          }
        : {
            ...action.initial,
            scale: Math.max(
              0.25,
              Math.min(2.5, action.initial.scale + scaleChange),
            ),
          };
    setPlacement(action.next);
  }
  function end(event: React.PointerEvent<HTMLElement>, cancelled = false) {
    event.stopPropagation();
    if (!gesture.current) return;
    if (cancelled)
      setPlacement(resolveScreenAnnotationPlacement(type, saved, inset));
    else if (gesture.current.next)
      onChange?.("screenAnnotationPlacement", gesture.current.next);
    gesture.current = null;
  }
  const cancel = (event: React.PointerEvent<HTMLElement>) => end(event, true);
  return (
    <ScreenSizeAnnotation
      textPosition={placement.textPosition}
      televisionVariant={televisionVariant}
      inches={inches}
      type={type}
      className={`${className} ${onChange ? "cs-editable-inch" : ""} ${anchorToPhoto ? "cs-anchored-inch" : ""}`}
      {...(anchorToPhoto
        ? { style: labelStyle }
        : rotate("screen-size", `${t("Screen size label")} · ${product.name || inches}`, labelStyle))}
      guideLengths={placement}
      onPointerDown={onChange && !anchorToPhoto ? (event) => begin(event, "move") : undefined}
      onPointerMove={onChange ? move : undefined}
      onPointerUp={onChange ? end : undefined}
      onPointerCancel={onChange ? cancel : undefined}
      onLostPointerCapture={onChange ? cancel : undefined}
    >
      {onChange && (
        <span className="cs-inch-handles" data-export-hide="true">
          <button
            aria-label="Resize inch label"
            className={cornerResize ? "cs-inch-resize-left" : undefined}
            onPointerDown={(event) => begin(event, "resize")}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={cancel}
            onLostPointerCapture={cancel}
          >
            {cornerResize ? "↙" : "↘"}
          </button>
          <button
            aria-label="Delete inch label"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              onChange("screenAnnotationPlacement", {
                ...placement,
                hidden: true,
              });
            }}
          >
            ×
          </button>
        </span>
      )}
    </ScreenSizeAnnotation>
  );
}
