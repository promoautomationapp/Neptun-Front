import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { KeyboardEvent, PointerEvent, RefObject } from "react";
import { createPortal } from "react-dom";
import type { Product } from "../../domain/models";
import { EditorIcon } from "./EditorIcon";
import { t } from "./i18n";
import {
  adjustProductGroup,
  nearestProductSlot,
  productCardLayoutStyle,
  productCardPlacement,
  selectionBounds,
  type ProductCardPlacement,
} from "./productGroupLayout";
import "../../styles/brochure-product-layout.css";

type Change = ReadonlyMap<string, ProductCardPlacement | null>;
type Card = { code: string; name: string; element: HTMLElement; box: DOMRect };
type Drop = { card: Card; after: boolean };
type Frame = {
  canvas: HTMLElement;
  bounds: DOMRect;
  page: DOMRect;
  cards: Card[];
};
type Drag = {
  pointerId: number;
  x: number;
  y: number;
  page: DOMRect;
  items: Array<Card & { placement: ProductCardPlacement; restore: () => void }>;
  targets: Card[];
  drop?: Drop;
  next?: Change;
};

export function BrochureProductLayoutTool({
  canvasRef,
  products,
  onChange,
  onReorder,
  onClose,
}: {
  canvasRef: RefObject<HTMLDivElement | null>;
  products: readonly Product[];
  onChange: (changes: Change) => void;
  onReorder: (code: string, target: string, after: boolean) => void;
  onClose: () => void;
}) {
  const [frame, setFrame] = useState<Frame | null>(null);
  const [selectedCodes, setSelectedCodes] = useState<string[]>([]);
  const [multiSelect, setMultiSelect] = useState(false);
  const [percent, setPercent] = useState("100");
  const [drop, setDrop] = useState<Drop>();
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const measure = useCallback(() => {
    const canvas = canvasRef.current;
    const paper = canvas?.querySelector(".brochure-output-page");
    const cards = [
      ...(paper?.querySelectorAll<HTMLElement>(
        ".brochure-product[data-product-code]",
      ) || []),
    ]
      .map((element) => ({
        code: element.dataset.productCode!,
        name:
          element.querySelector("[data-product-name]")?.textContent?.trim() ||
          element.dataset.productCode!,
        element,
        box: element.getBoundingClientRect(),
      }))
      .filter(({ box }) => box.width > 0 && box.height > 0);
    const page = cards[0]?.element
      .closest(".brochure-page")
      ?.getBoundingClientRect();
    setFrame(
      canvas && page?.width
        ? { canvas, bounds: canvas.getBoundingClientRect(), page, cards }
        : null,
    );
  }, [canvasRef]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const paper = canvas?.querySelector<HTMLElement>(".brochure-output-page");
    if (!canvas || !paper) return;
    const originalInert = paper.inert;
    paper.inert = true;
    const resized =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(measure)
        : undefined;
    resized?.observe(canvas);
    paper
      .querySelectorAll(".brochure-product")
      .forEach((card) => resized?.observe(card));
    const changed = new MutationObserver((updates) => {
      if (
        updates.some(
          ({ target, type }) =>
            type === "childList" ||
            (target instanceof Element &&
              target.matches(
                ".brochure-product, .cover-product-frame, .bf-product-frame",
              )),
        )
      )
        measure();
    });
    changed.observe(paper, {
      attributes: true,
      attributeFilter: ["style"],
      childList: true,
      subtree: true,
    });
    measure();
    return () => {
      resized?.disconnect();
      changed.disconnect();
      paper.inert = originalInert;
      for (const item of drag.current?.items || []) item.restore();
      drag.current = null;
    };
  }, [canvasRef, measure]);

  useEffect(() => {
    function escape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && !document.querySelector('[role="dialog"]'))
        onClose();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [onClose]);

  const selected =
    frame?.cards.filter(({ code }) => selectedCodes.includes(code)) || [];
  const group = selected.length
    ? selectionBounds(selected.map(({ box }) => box))
    : null;
  const byCode = new Map(
    products.map((product) => [String(product.code), product]),
  );
  const placement = (code: string) =>
    productCardPlacement(byCode.get(code)?.brochureContentPlacement?.card);
  const changesFor = (
    cards: Card[],
    page: DOMRect,
    x: number,
    y: number,
    factor: number,
  ) => {
    const positions = adjustProductGroup(
      cards.map((card) => ({ box: card.box, placement: placement(card.code) })),
      page,
      { x, y },
      factor,
    );
    return new Map(cards.map(({ code }, index) => [code, positions[index]!]));
  };

  function adjust(x: number, y: number, factor = 1, cards = selected) {
    if (frame && cards.length)
      onChange(changesFor(cards, frame.page, x, y, factor));
  }

  function choose(card: Card, additive: boolean) {
    setSelectedCodes((codes) =>
      additive
        ? codes.includes(card.code)
          ? codes.filter((code) => code !== card.code)
          : [...codes, card.code]
        : [card.code],
    );
  }

  function selectRow() {
    const anchor = selected.find(({ code }) => code === selectedCodes.at(-1));
    if (!anchor || !frame) return;
    setSelectedCodes(
      frame.cards
        .filter(({ box }) => {
          const overlap =
            Math.min(box.bottom, anchor.box.bottom) -
            Math.max(box.top, anchor.box.top);
          return overlap > Math.min(box.height, anchor.box.height) / 2;
        })
        .map(({ code }) => code),
    );
  }

  function start(event: PointerEvent<HTMLButtonElement>, card?: Card) {
    suppressClick.current = false;
    if (
      event.button !== 0 ||
      !frame ||
      (card && (multiSelect || event.shiftKey))
    )
      return;
    const cards =
      card && !selectedCodes.includes(card.code) ? [card] : selected;
    if (!cards.length) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      page: frame.page,
      targets: card && cards.length === 1
        ? frame.cards.filter(({ code }) => code !== card.code)
        : [],
      items: cards.map((item) => {
        const { style } = item.element;
        const { translate, scale, transformOrigin } = style;
        return {
          ...item,
          placement: placement(item.code),
          restore: () =>
            Object.assign(style, { translate, scale, transformOrigin }),
        };
      }),
    };
  }

  function move(event: PointerEvent<HTMLButtonElement>) {
    const action = drag.current;
    if (!action || action.pointerId !== event.pointerId) return;
    const x = event.clientX - action.x;
    const y = event.clientY - action.y;
    if (!action.next && Math.hypot(x, y) < 3) return;
    suppressClick.current = true;
    if (!action.next) setSelectedCodes(action.items.map(({ code }) => code));
    action.drop = nearestProductSlot(action.targets, event.clientX, event.clientY);
    setDrop(action.drop);
    const placements = adjustProductGroup(
      action.items,
      action.page,
      { x, y },
      1,
    );
    action.next = new Map(
      action.items.map(({ code, element }, index) => {
        const next = placements[index]!;
        Object.assign(element.style, productCardLayoutStyle(next));
        return [code, next];
      }),
    );
    measure();
  }

  function end(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    const action = drag.current;
    if (!action || action.pointerId !== event.pointerId) return;
    drag.current = null;
    setDrop(undefined);
    for (const item of action.items) item.restore();
    if (!cancelled && action.drop) {
      onReorder(action.items[0]!.code, action.drop.card.code, action.drop.after);
      measure();
    } else if (!cancelled && action.next) onChange(action.next);
    else if (action.next) measure();
  }

  function nudge(event: KeyboardEvent<HTMLButtonElement>, card?: Card) {
    const direction = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    }[event.key];
    if (!direction) return;
    event.preventDefault();
    const step = event.shiftKey ? 10 : 1;
    const cards =
      card && !selectedCodes.includes(card.code) ? [card] : selected;
    if (cards.length === 1) setSelectedCodes([cards[0]!.code]);
    adjust(direction[0]! * step, direction[1]! * step, 1, cards);
  }

  const pointerHandlers = {
    onPointerMove: move,
    onPointerUp: end,
    onPointerCancel: (event: PointerEvent<HTMLButtonElement>) =>
      end(event, true),
    onLostPointerCapture: (event: PointerEvent<HTMLButtonElement>) =>
      end(event, true),
  };
  const rectStyle = (box: {
    left: number;
    top: number;
    width: number;
    height: number;
  }) => ({
    left: box.left - (frame?.bounds.left || 0),
    top: box.top - (frame?.bounds.top || 0),
    width: box.width,
    height: box.height,
  });
  return (
    <div className="cs-product-layout-tools" data-export-hide="true">
      {!selected.length && <span>{t("Select a product on the page.")}</span>}
      <button
        type="button"
        aria-pressed={multiSelect}
        onClick={() => setMultiSelect(!multiSelect)}
      >
        {t("Select multiple")}
      </button>
      {selected.length > 0 && (
        <>
          <output aria-live="polite">
            {selected.length} {t("selected")}
          </output>
          <button type="button" onClick={selectRow}>
            {t("Select row")}
          </button>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const scale = Number(percent) / 100;
              if (scale > 0 && scale !== 1) adjust(0, 0, scale);
              setPercent("100");
            }}
          >
            <label>
              {t("Scale by (%)")}
              <input
                type="number"
                required
                min="10"
                max="400"
                step="any"
                value={percent}
                onChange={(event) => setPercent(event.target.value)}
              />
            </label>
            <button type="submit">{t("Apply")}</button>
          </form>
          <button
            type="button"
            disabled={
              !selected.some(
                ({ code }) => byCode.get(code)?.brochureContentPlacement?.card,
              )
            }
            onClick={() =>
              onChange(new Map(selected.map(({ code }) => [code, null])))
            }
          >
            {t("Reset position and size")}
          </button>
          <button type="button" onClick={() => setSelectedCodes([])}>
            {t("Clear selection")}
          </button>
        </>
      )}
      {frame &&
        createPortal(
          <div
            className="cs-product-layout-overlay"
            data-export-hide="true"
            aria-label={t("Select products to move or resize")}
          >
            {frame.cards.map((card) => (
              <button
                className="cs-product-layout-card"
                key={card.code}
                type="button"
                style={rectStyle(card.box)}
                aria-label={`${t("Select product")} · ${card.name}`}
                aria-pressed={selectedCodes.includes(card.code)}
                onPointerDown={(event) => start(event, card)}
                {...pointerHandlers}
                onClick={(event) => {
                  if (!suppressClick.current)
                    choose(card, multiSelect || event.shiftKey);
                  suppressClick.current = false;
                }}
                onKeyDown={(event) => nudge(event, card)}
              />
            ))}
            {group && (
              <div className="cs-product-layout-group" style={rectStyle(group)}>
                <button
                  type="button"
                  aria-label={t("Move selected products")}
                  title={t("Move selected products")}
                  onPointerDown={(event) => start(event)}
                  {...pointerHandlers}
                  onKeyDown={(event) => nudge(event)}
                >
                  <EditorIcon name="move" />
                </button>
              </div>
            )}
            {drop && (
              <div
                className="cs-product-layout-insertion"
                aria-hidden="true"
                style={rectStyle({
                  left: (drop.after ? drop.card.box.right : drop.card.box.left) - 2,
                  top: drop.card.box.top,
                  width: 4,
                  height: drop.card.box.height,
                })}
              />
            )}
          </div>,
          frame.canvas,
        )}
    </div>
  );
}
