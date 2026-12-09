import { createPortal } from "react-dom";
import React, { useEffect, useRef, useState } from "react";
import type { Campaign, Product } from "../../domain/models";
import { savingModeFor } from "./offerStyles";
import { t } from "./i18n";

const money = (amount: number) =>
  new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 }).format(amount);
export function isSavingsTarget(target: Element) {
  return Boolean(target.closest(
    ".brochure-saving,.red-reference-saving,.reference-saving-tab,.brochure-banner-saving,.savings-circle-artwork,.social-saving",
  )) && !target.closest("input,button,.cs-region-handles,[data-export-hide='true']");
}

// Neighboring photos can have transparent padding over a visible circle.
// Resolve the badge at the pointer, without raising or moving any artwork.
function badgeAt(event: React.MouseEvent<HTMLElement>) {
  const target = event.target as Element;
  if (target.closest("[data-extra-image]")) return null;
  if (isSavingsTarget(target)) return target.closest(".brochure-saving,.red-reference-saving,.reference-saving-tab,.brochure-banner-saving,.social-saving") ?? target;
  if (!target.closest(".brochure-product-image,.product-artwork-item,.large-bundle-photo-area,.brochure-banner-photo-frame,.page-banner-image") ||
      target.closest("button,input,[data-export-hide='true']")) return null;
  const page = target.closest(".brochure-page");
  return document.elementsFromPoint(event.clientX, event.clientY).find((el) =>
    el.matches(".savings-circle-artwork,.reference-saving-tab") && page && el.closest(".brochure-page") === page
  ) ?? null;
}

// Drag capture can retarget pointer-up from the SVG to its parent, so
// browsers do not always deliver dblclick. Pair taps within one offer only.
export function useSavingsToggle(toggle?: () => void) {
  type Point = { badge: Element; x: number; y: number; time: number; id: number };
  const down = useRef<Point | null>(null);
  const last = useRef<Point | null>(null);
  const handled = useRef(-Infinity);
  function activate(owner: HTMLElement, badge: Element) {
    if (owner.contains(badge)) toggle?.();
    else badge.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, cancelable: true }));
  }
  const events: React.HTMLAttributes<HTMLElement> = !toggle ? {} : {
    onPointerDownCapture(event) {
      const badge = badgeAt(event);
      if (!event.isPrimary || event.button !== 0 || !badge) {
        down.current = last.current = null;
        return;
      }
      down.current = { badge, x: event.clientX, y: event.clientY, time: event.timeStamp, id: event.pointerId };
    },
    onPointerMoveCapture(event) {
      const start = down.current;
      if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 3)
        down.current = last.current = null;
    },
    onPointerCancelCapture() { down.current = last.current = null; },
    onPointerUpCapture(event) {
      const start = down.current;
      down.current = null;
      if (!start || start.id !== event.pointerId || event.timeStamp - start.time > 500 ||
          Math.hypot(event.clientX - start.x, event.clientY - start.y) >= 3) return;
      const first = last.current;
      last.current = start;
      if (!first || first.badge !== start.badge || start.time - first.time > 500 || Math.hypot(start.x - first.x, start.y - first.y) > 12) return;
      last.current = null;
      handled.current = event.timeStamp;
      activate(event.currentTarget, start.badge);
    },
    onDoubleClickCapture(event) {
      const badge = badgeAt(event);
      if (!badge) return;
      event.preventDefault();
      event.stopPropagation();
      last.current = null;
      if (event.timeStamp - handled.current > 500) activate(event.currentTarget, badge);
    },
  };
  return events;
}

export function nextSavingMode(mode: string) {
  return mode === "percentage" ? "amount" : "percentage";
}

export function InlinePriceEditor({
  product,
  onSave,
  onClose,
}: {
  product: Product;
  onSave: (changes: Partial<Product>) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [regular, setRegular] = useState(String(product.regular ?? ""));
  const [sale, setSale] = useState(String(product.sale ?? ""));
  const [confirmed, setConfirmed] = useState(
    Boolean(product.confirmedAboveRegular),
  );
  const regularValue = Number(regular),
    saleValue = Number(sale);
  const optionalRegular =
    (product.catalogMissing || product.source === "import") && !regular.trim();
  const higher = regularValue > 0 && saleValue > regularValue;
  const valid =
    (regularValue > 0 || optionalRegular) &&
    saleValue > 0 &&
    Number.isFinite(regularValue) &&
    Number.isFinite(saleValue) &&
    (!higher || confirmed);
  const save = () => {
    if (!valid) return;
    if (
      regularValue !== Number(product.regular) ||
      saleValue !== Number(product.sale) ||
      higher !== Boolean(product.confirmedAboveRegular)
    )
      onSave({
        regular: optionalRegular ? null : regularValue,
        sale: saleValue,
        confirmedAboveRegular: higher && confirmed,
      });
    onClose();
  };
  const latestSave = useRef(save);
  latestSave.current = save;
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !ref.current?.contains(event.target))
        latestSave.current();
    };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, []);
  const saving =
    regularValue > saleValue && saleValue > 0 ? regularValue - saleValue : 0;
  return createPortal(
    <form
      ref={ref}
      className="cs-inline-price-editor"
      role="dialog"
      aria-label={t("Edit price here")}
      data-export-hide="true"
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) save();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
        }
      }}
    >
      <header>
        <strong>{t("Edit price here")}</strong>
        <button type="button" aria-label={t("Cancel")} onClick={onClose}>
          ×
        </button>
      </header>
      <label>
        {t("Regular price (€)")}
        <input
          type="number"
          min="0.01"
          step="0.01"
          value={regular}
          onChange={(event) => setRegular(event.target.value)}
        />
      </label>
      <label>
        {t("New offer price (€)")}
        <input
          autoFocus
          type="number"
          min="0.01"
          step="0.01"
          value={sale}
          onChange={(event) => {
            setSale(event.target.value);
            setConfirmed(false);
          }}
        />
      </label>
      <output aria-live="polite">
        {t("Kurseni")} {money(saving)} € · {t("Discount")}{" "}
        {saving && regularValue > 0
          ? Math.round((saving / regularValue) * 100)
          : 0}
        %
      </output>
      {higher && (
        <label className="cs-inline-price-confirm">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          {t("Confirm price above regular price")}
        </label>
      )}
      <button type="submit" disabled={!valid}>
        {t("Save")}
      </button>
    </form>,
    document.body,
  );
}

/** Capture legacy quick edits and select images without editing them. */
export function useProductQuickEdit({
  campaign,
  product,
  onChange,
  onEditImage,
}: {
  campaign: Campaign;
  product: Product;
  onChange?: (changes: Partial<Product>) => void;
  onEditImage?: (product: Product) => void;
}) {
  const explicitEditing = campaign.brochureWorkflowVersion === 1;
  const [editingPrice, setEditingPrice] = useState(false);
  const [imageSelected, setImageSelected] = useState(false);
  const imageCard = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!imageSelected) return;
    const clearSelection = (event: PointerEvent) => {
      if (!imageCard.current?.contains(event.target as Node))
        setImageSelected(false);
    };
    document.addEventListener("pointerdown", clearSelection);
    return () => document.removeEventListener("pointerdown", clearSelection);
  }, [imageSelected]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const savings = useSavingsToggle(onChange ? () => {
    clear();
    setEditingPrice(false);
    onChange({ savingMode: nextSavingMode(savingModeFor(campaign, product)) });
  } : undefined);
  const events: React.HTMLAttributes<HTMLElement> =
    !onChange && !onEditImage
      ? {}
      : {
          ...savings,
          onClickCapture: (event) => {
            const target = event.target as Element;
            if (
              target.closest(
                "[data-extra-image],.cs-inline-price-editor,button,input,[data-export-hide='true']",
              )
            )
              return;
            if (onChange && !isSavingsTarget(target) && badgeAt(event)) return;
            if (
              onEditImage &&
              target.closest(
                ".brochure-product-image,.product-artwork-item img,.large-bundle-photo-area img",
              )
            ) {
              imageCard.current = event.currentTarget;
              setImageSelected(true);
              return;
            }
            if (!onChange || explicitEditing) return;
            const badge = isSavingsTarget(target);
            if (
              !badge &&
              !target.closest(
                ".brochure-price,.reference-price-card,.red-reference-price",
              )
            )
              return;
            event.preventDefault();
            event.stopPropagation();
            clear();
            if (badge) {
              if (event.detail < 2)
                timer.current = setTimeout(() => setEditingPrice(true), 500);
            } else setEditingPrice(true);
          },
          onDoubleClickCapture: (event) => {
            const target = event.target as Element;
            if (
              target.closest(
                "[data-extra-image],input,button,[contenteditable='true'],.cs-inline-price-editor",
              )
            )
              return;
            if (onChange && badgeAt(event)) {
              savings.onDoubleClickCapture?.(event);
            } else if (
              !explicitEditing && target.closest(
                ".brochure-product-image,.product-artwork-item img,.large-bundle-photo-area img",
              )
            ) {
              event.preventDefault();
              event.stopPropagation();
              onEditImage?.(product);
            }
          },
        };
  return {
    events,
    editor: (
      <>
        {imageSelected && onEditImage && (
          <div className="cs-image-selection-tools" data-export-hide="true">
            <button type="button" onClick={() => onEditImage(product)}>
              {t("Manage image")}
            </button>
          </div>
        )}
        {editingPrice && onChange ? (
          <InlinePriceEditor
            key={product.code}
            product={product}
            onSave={onChange}
            onClose={() => setEditingPrice(false)}
          />
        ) : null}
      </>
    ),
  };
}
