import React from "react";
import { ScreenSizeAnnotation } from "./ScreenSizeAnnotation";
import { useBrochureRotation } from "./brochureRotation";
import { t } from "./i18n";
import {
  usesLaptopBezel,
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
  product: { code?: string; name?: string; screenLabelInches?: number; screenAnnotationPlacement?: ScreenAnnotationPlacement };
  inches: number | string | null;
  type: ScreenAnnotationType;
  anchorToPhoto?: boolean;
  allowAnchorDrag?: boolean;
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
  height: number;
  localCoordinates?: DOMMatrixReadOnly;
  initial: ResolvedScreenAnnotationPlacement;
  next?: ResolvedScreenAnnotationPlacement;
}

function parentCoordinateTransform(element: HTMLElement) {
  const view = element.ownerDocument.defaultView;
  if (!view || typeof view.DOMMatrixReadOnly !== "function") return;
  let transform = new view.DOMMatrixReadOnly();
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const css = view.getComputedStyle(parent);
    const rotation = parseFloat(css.rotate?.split(" ").at(-1) || "0") || 0;
    const [x = 1, y = x] = (css.scale || "").split(" ").map(Number);
    const scaleX = Number.isFinite(x) && x !== 0 ? x : 1;
    const scaleY = Number.isFinite(y) && y !== 0 ? y : scaleX;
    const matrix = new view.DOMMatrixReadOnly(css.transform && css.transform !== "none" ? css.transform : undefined);
    const ancestor = new view.DOMMatrixReadOnly().rotate(rotation).scale(scaleX, scaleY).multiply(matrix);
    transform = ancestor.multiply(transform);
  }
  const inverse = transform.inverse();
  if ([inverse.a, inverse.b, inverse.c, inverse.d].every(Number.isFinite)) return inverse;
}

export function EditableScreenAnnotation({
  product,
  inches,
  type,
  anchorToPhoto = false,
  allowAnchorDrag = false,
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
  const draggable = Boolean(onChange && (!anchorToPhoto || allowAnchorDrag));
  const labelStyle = {
    ...style,
    ...(anchorToPhoto
      ? photoAnchoredAnnotationStyle(type, scale, televisionVariant, monitor, allowAnchorDrag ? placement : undefined)
      : screenAnnotationPlacementStyle(type, placement)),
  };
  function begin(
    event: React.PointerEvent<HTMLElement>,
    mode: AnnotationGesture["mode"],
  ) {
    if (!onChange || gesture.current || event.button !== 0) return;
    const element = event.currentTarget.closest<HTMLElement>(".screen-size-annotation");
    if (!element) return;
    const rect = element.getBoundingClientRect();
    const localCoordinates = anchorToPhoto && allowAnchorDrag ? parentCoordinateTransform(element) : undefined;
    const width = anchorToPhoto
      ? localCoordinates ? element.offsetWidth : rect.width / scale
      : element.closest(".brochure-page,.social-canvas")?.getBoundingClientRect().width;
    if (!width) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    gesture.current = {
      mode,
      x: event.clientX,
      y: event.clientY,
      width,
      height: (localCoordinates ? element.offsetHeight : rect.height / scale) || width,
      localCoordinates,
      initial: resolveScreenAnnotationPlacement(type, placement),
    };
  }
  function move(event: React.PointerEvent<HTMLElement>) {
    const action = gesture.current;
    if (!action) return;
    event.stopPropagation();
    const x = event.clientX - action.x;
    const y = event.clientY - action.y;
    const inverse = action.localCoordinates;
    const localX = inverse ? inverse.a * x + inverse.c * y : x;
    const localY = inverse ? inverse.b * x + inverse.d * y : y;
    const dx = (localX / action.width) * 100;
    const dy = (localY / action.width) * 100;
    const scaleChange = anchorToPhoto
      ? ((cornerResize ? -dx : dx) + dy) / 200
      : (dx + dy) / 10;
    action.next =
      action.mode === "move"
        ? anchorToPhoto
          ? {
              ...action.initial,
              photoOffsetX: (action.initial.photoOffsetX ?? 0) + dx,
              photoOffsetY: (action.initial.photoOffsetY ?? 0) + (localY / action.height) * 100,
            }
          : { ...action.initial, x: action.initial.x + dx, y: action.initial.y + dy }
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
      onChange?.("screenAnnotationPlacement", allowAnchorDrag && usesLaptopBezel(product)
        ? { ...gesture.current.next, laptopBezel: true }
        : gesture.current.next);
    gesture.current = null;
  }
  const cancel = (event: React.PointerEvent<HTMLElement>) => end(event, true);
  return (
    <ScreenSizeAnnotation
      textPosition={placement.textPosition}
      televisionVariant={televisionVariant}
      inches={product.screenLabelInches ?? inches}
      manualValue={product.screenLabelInches != null}
      type={type}
      className={`${className} ${onChange ? "cs-editable-inch" : ""} ${anchorToPhoto ? "cs-anchored-inch" : ""} ${draggable ? "cs-draggable-inch" : ""}`}
      data-photo-anchor-editable={allowAnchorDrag && anchorToPhoto ? "true" : undefined}
      title={draggable ? t("Move inch label") : undefined}
      {...(anchorToPhoto && !allowAnchorDrag
        ? { style: labelStyle }
        : rotate("screen-size", `${t("Screen size label")} · ${product.name || inches}`, labelStyle))}
      guideLengths={placement}
      onPointerDown={draggable ? (event) => begin(event, "move") : undefined}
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
