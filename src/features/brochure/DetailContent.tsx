import React from "react";
import { centerTextInk } from "./textInkCenter";
import type { Product } from "../../domain/models";
import { isAirConditioner } from "./productArtwork";
import { isAppleProduct, isMobilePhone } from "./productTypes";
import { detailTypography, isScalarDetail } from "./detailTypography";
import { phoneMemoryAmounts } from "./mobileDetails";
import { detailEnergyClasses } from "./conditionerDetails";
import { detailCountLabel, normalizedDetail } from "./detailFacts";
import { albanianBrochureText } from "./brochureCopy";
import { excelDetailCell } from "./excelDetailText";
import { DetailTextCaseContext, formatDetailTextCase } from "./detailTextCase";
import {
  isIphoneIosDetail,
  iphoneIosDetailText,
} from "./optionalProductDetails";

export const DetailFontScale = React.createContext(1);

export function DetailText({ children }: { children: string }) {
  const { textCase, brand } = React.useContext(DetailTextCaseContext);
  return formatDetailTextCase(children, textCase, brand);
}

function formatDetailNode(
  node: React.ReactNode,
  format: (text: string) => string,
): React.ReactNode {
  if (typeof node === "string") return format(node);
  if (Array.isArray(node)) return node.map((child) => formatDetailNode(child, format));
  if (React.isValidElement<{ children?: React.ReactNode }>(node) && node.props.children != null)
    return React.cloneElement(node, undefined, formatDetailNode(node.props.children, format));
  return node;
}

type DetailReference = "blue" | "red" | "legacy";

interface FittedDetailValueProps {
  text: React.ReactNode;
  className?: string;
  fitKey?: string;
}

export interface DetailContentProps {
  product: Partial<Product>;
  label: string;
  value: unknown;
  imported?: boolean;
  manual?: boolean;
  layout?: "strip" | "left";
  reference?: DetailReference;
}

export function FittedDetailValue({
  text,
  className = "",
  fitKey,
}: FittedDetailValueProps) {
  const ref = React.useRef<HTMLElement>(null);
  const { textCase, brand } = React.useContext(DetailTextCaseContext);
  const copy = typeof text === "string" ? albanianBrochureText(text) : text;
  useFittedDetailText(ref, text, `${className}:${fitKey ?? ""}`);
  return (
    <b ref={ref} className={`detail-fitted-value ${className}`}>
      {textCase ? formatDetailNode(copy, (value) => formatDetailTextCase(value, textCase, brand)) : copy}
    </b>
  );
}

export function useFittedDetailText(
  ref: React.RefObject<HTMLElement | null>,
  content: React.ReactNode,
  fitKey?: string,
) {
  const fontScale = React.useContext(DetailFontScale);
  const { textCase, brand } = React.useContext(DetailTextCaseContext);
  React.useLayoutEffect(() => {
    const value = ref.current;
    const block = value?.parentElement;
    if (!value || !block) return;
    const label = block.querySelector<HTMLElement>(":scope > small");
    const textElements = [value, ...value.querySelectorAll<HTMLElement>("span, small, em")];
    if (label) textElements.push(label, ...label.querySelectorAll<HTMLElement>(":scope > span"));
    const resetFontSizes = () => {
      for (const element of textElements) element.style.removeProperty("font-size");
    };
    let disposed = false;
    const fit = () => {
      if (disposed || !block.clientWidth || !block.clientHeight) return;

      resetFontSizes();

      const style = getComputedStyle(block);
      const gutter = Math.min(block.clientWidth, block.clientHeight) * 0.06;
      const width = block.clientWidth -
        Math.max(gutter, parseFloat(style.paddingLeft)) -
        Math.max(gutter, parseFloat(style.paddingRight));
      const height = block.clientHeight -
        Math.max(gutter, parseFloat(style.paddingTop)) -
        Math.max(gutter, parseFloat(style.paddingBottom));
      if (width <= 0 || height <= 0) return;

      block.style.setProperty("--detail-safe-width", `${width}px`);
      block.style.setProperty("--detail-safe-height", `${height}px`);
      const sizes = textElements.map((element) => parseFloat(getComputedStyle(element).fontSize));
      const blue = Boolean(value.closest(".blue-reference-offer"));
      const scale = Math.max(0.1, fontScale) * (blue ? 0.94 : 1);
      const applyScale = (ratio: number) => {
        textElements.forEach((element, index) =>
          element.style.setProperty("font-size", `${sizes[index]! * ratio}px`, "important"),
        );
      };
      const outerHeight = (element: HTMLElement) => {
        const computed = getComputedStyle(element);
        return Math.max(element.offsetHeight, element.scrollHeight) +
          (parseFloat(computed.marginTop) || 0) +
          (parseFloat(computed.marginBottom) || 0);
      };
      const fits = () => {
        const usedHeight = outerHeight(value) + (label ? outerHeight(label) : 0) +
          (label ? parseFloat(style.rowGap) || 0 : 0);
        return usedHeight <= height &&
          // CSS width is fractional; DOM scrollWidth is rounded to an integer.
          textElements.every((element) => element.scrollWidth <= Math.ceil(width));
      };
      applyScale(scale);
      if (!fits()) {
        let low = 0;
        let high = scale;
        for (let i = 0; i < 12; i++) {
          const candidate = (low + high) / 2;
          applyScale(candidate);
          if (fits()) low = candidate;
          else high = candidate;
        }
        applyScale(low);
      }
      centerTextInk(value, blue, false);
    };
    fit();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(fit) : undefined;
    observer?.observe(block);
    void value.ownerDocument.fonts?.ready.then(fit);
    value.addEventListener("load", fit, true);
    return () => {
      disposed = true;
      observer?.disconnect();
      value.removeEventListener("load", fit, true);
      resetFontSizes();
      block.style.removeProperty("--detail-safe-width");
      block.style.removeProperty("--detail-safe-height");
    };
  }, [ref, content, fitKey, fontScale, textCase, brand]);
}

function colorConditionerReading(text: string) {
  const heating = text.match(
    /(\+\s*\d+(?:[.,]\d+)?\s*°\s*[CF])\b/i,
  ) ?? text.match(
    /(?:^|[\s:])[A-G](?:[ \t]*\+){0,3}(?:[ \t]*\/\s*|\s+)([A-G](?:[ \t]*\+){0,3})(?![\w+])/i,
  );
  if (!heating?.[1] || heating.index === undefined) return text;
  const end = heating.index + heating[0].length;
  return (
    <>
      {text.slice(0, end - heating[1].length)}
      <em className="detail-heating-reading">{heating[1]}</em>
      {text.slice(end)}
    </>
  );
}

export function DetailContent({
  product,
  label: sourceLabel,
  value,
  imported = false,
  manual = false,
  layout,
  reference,
}: DetailContentProps) {
  const conditioner = isAirConditioner(product);
  if (manual || product.excelSource?.preserveWorksheet) {
    const original = String(value);
    return (
      <FittedDetailValue
        text={<>{conditioner ? colorConditionerReading(original) : original}</>}
        className="detail-manual-text"
        fitKey={`${reference}:${layout}`}
      />
    );
  }
  const label = albanianBrochureText(sourceLabel);
  if (isIphoneIosDetail(product, label, String(value)))
    return (
      <FittedDetailValue
        text={iphoneIosDetailText(value)}
        fitKey={`${reference}:${layout}`}
      />
    );
  const source = albanianBrochureText(String(value));
  // Power is a value-only box in the supplied strip reference. Recognize only
  // that explicit label/unit pair; unrelated imported wording stays intact.
  const excel = imported && Boolean(excelDetailCell(product));
  const text = imported ? source : source.replace(
    /^(?:Fuqia|Power)\s*:?\s*(?=\d+(?:[.,]\d+)?\s*W\b)/i,
    "",
  );
  const phone = isMobilePhone(product) && !isAppleProduct(product);
  const cameraText = (camera: string) =>
    `${/^(?:Front|Selfie)\b/i.test(camera) ? "" : "Kamera: "}${camera.replace(/[,;]?\s*\bFront\s*:?\s*/i, "\nFront: ").trim()}`;
  if (layout === "strip" && imported && !excel && phone) {
    const suppliedMemory = text.match(
      /^(Memor(?:j[aeëe]*|i[aeëe]*)|Memory|Storage|RAM)(?:\s*:\s*|\s+)([\s\S]+)$/i,
    );
    if (suppliedMemory?.[1] && suppliedMemory[2]) {
      const amounts = phoneMemoryAmounts(suppliedMemory[2], suppliedMemory[1]);
      const memoryText =
        amounts.storage && amounts.ram
          ? `${amounts.storage}\n${amounts.ram}`
          : suppliedMemory[2];
      return (
        <FittedDetailValue
          className="detail-mobile-strip detail-copy"
          text={memoryText}
          fitKey={`${reference}:${layout}`}
        />
      );
    }
  }
  if (layout === "left" && !imported && phone) {
    const leftText = /sistemi|operating\s*system|^os$/i.test(label)
      ? text
      : /kamera|camera/i.test(label)
        ? cameraText(text)
        : /bater|battery/i.test(label)
          ? `Bateria\n${text}`
          : text;
    const long = leftText.trim().length > 24;
    return (
      <FittedDetailValue
        className={`detail-mobile-reference detail-${long ? "copy-long" : "copy"}`}
        text={leftText}
        fitKey={reference}
      />
    );
  }
  if (layout === "strip" && !imported && phone) {
    const os = /sistemi|operating\s*system|^os$/i.test(label)
      ? text.replace(/^(Android|iOS)\s+(?=\d)/i, "$1\n")
      : null;
    const camera = /kamera|camera/i.test(label) ? cameraText(text) : null;
    const memory = /memor|memory|storage|ram/i.test(label)
      ? phoneMemoryAmounts(text, label)
      : null;
    const memoryText =
      memory?.storage && memory.ram
        ? `${memory.storage}\n${memory.ram}`
        : memory?.storage || memory?.ram;
    const battery = /bater|battery/i.test(label) ? `Bateria:\n${text}` : null;
    const phoneText = os || camera || memoryText || battery;
    if (phoneText)
      return (
        <FittedDetailValue
          className={`detail-mobile-strip detail-${phoneText.length > 36 ? "copy-long" : "copy"}`}
          text={phoneText}
          fitKey={`${reference}:${layout}`}
        />
      );
  }
  if (!excel && conditioner) {
    const temperatureText = text.replace(
      /^(?:Temperatura|Niveli\s+operativ|Operating\s+(?:temperature|range))\s*:\s*/i,
      "",
    );
    const temperature = temperatureText.match(
      /^([+−–-]?\d+(?:[.,]\d+)?)\s*°\s*C\s*(?:deri|to|[-–/])\s*([+−–-]?\d+(?:[.,]\d+)?)\s*°\s*C$/i,
    );
    if (temperature)
      return (
        <FittedDetailValue
          className="detail-temperature"
          text={
            <>
              <span className="detail-temperature-low">{temperature[1]}°C</span>
              <small className="detail-temperature-to">DERI</small>
              <span className="detail-temperature-high">
                {temperature[2]}°C
              </span>
            </>
          }
          fitKey={`${reference}:${layout}`}
        />
      );
    const energyText = text.replace(
      /^(?:Klasa\s+(?:e\s+)?energjis[ëe]|Energy\s*(?:class|rating))\s*:\s*/i,
      "",
    );
    const energy = detailEnergyClasses(energyText);
    if (
      energy.length &&
      /^\s*[A-G](?:\s*\+){0,3}(?:\s*[/\n ]\s*[A-G](?:\s*\+){0,3})*\s*$/i.test(
        energyText,
      )
    )
      return (
        <FittedDetailValue
          className={`detail-energy ${reference === "blue" || layout === "left" ? "detail-energy-inline" : "detail-energy-stacked"}`}
          text={energy.map((item, index) => (
            <React.Fragment key={`${item}:${index}`}>
              {index > 0 && (reference === "blue" || layout === "left") && (
                <span>/</span>
              )}
              <em>{item}</em>
            </React.Fragment>
          ))}
          fitKey={`${reference}:${layout}`}
        />
      );
    if (/\bBTU\b/i.test(`${label} ${text}`))
      return (
        <FittedDetailValue
          className="detail-btu"
          text={
            <>
              {text
                .replace(/^(?:BTU|Kapaciteti)\s*:\s*/i, "")
                .replace(/\s*BTU\s*/i, "")}
              <span>BTU</span>
            </>
          }
          fitKey={`${reference}:${layout}`}
        />
      );
    if (/^(?:gas|gaz)$/i.test(label))
      return (
        <>
          <FittedDetailValue
            className="detail-gas-label"
            text={
              <>
                GAS
                <br />
                EKOLOGJIK
              </>
            }
            fitKey={reference}
          />
          <small><DetailText>{text}</DetailText></small>
        </>
      );
    if (/qarkullim|air\s*flow|airflow/i.test(label))
      return (
        <>
          <small className="detail-strip-label"><DetailText>QARKULLIMI I AJRIT:</DetailText></small>
          <FittedDetailValue
            className="detail-airflow detail-copy"
            text={text}
            fitKey={`${reference}:${layout}`}
          />
        </>
      );
  }
  if (
    !imported &&
    layout === "strip" &&
    /teknolog|technology/i.test(normalizedDetail(label))
  )
    return (
      <>
        <small className="detail-strip-label"><DetailText>{label}</DetailText></small>
        <FittedDetailValue
          className="detail-copy"
          text={text}
          fitKey={`${reference}:${layout}`}
        />
      </>
    );
  if (layout === "strip" || layout === "left") {
    const sourceLabel = isScalarDetail(text)
      ? detailCountLabel(product, label, text)
      : label;
    const detail = detailTypography(text, { label: sourceLabel, imported });
    return (
      <>
        {detail.label && (
          <small className="detail-strip-label"><DetailText>{detail.label}</DetailText></small>
        )}
        {detail.separator}
        <FittedDetailValue
          className={`detail-${detail.kind}`}
          text={conditioner ? colorConditionerReading(detail.value) : detail.value}
          fitKey={`${reference}:${layout}`}
        />
      </>
    );
  }
  const detail = imported ? detailTypography(text, { imported }) : undefined;
  const displayedText = detail?.label ? `${detail.label}${detail.separator}${detail.value}` : detail?.value ?? text;
  return (
    <>
      <FittedDetailValue text={conditioner ? colorConditionerReading(displayedText) : displayedText} />
      {!imported && <small><DetailText>{label}</DetailText></small>}
    </>
  );
}
