import { brochureSavingsOverride } from "./excelProducts";
import React from "react";
import type { CSSProperties, ReactNode } from "react";
import type { Product } from "../../domain/models";
import geometry from "./redPriceGeometry.json";
import blackFridayGeometry from "./blackFridayPriceGeometry.json";
import tstarMetrics from "./tstarFontMetrics.json";
import {
  artworkPrice,
  artworkSaving,
  fittedArtworkFont,
} from "./priceCardModel";
import {
  fittedRedRuns,
  fittedRedText,
  redInstallmentRuns,
  redPriceRuns,
  redReferenceRunSize,
  redRunInkBounds,
  redTextWidth,
  redSvgRuns,
} from "./redPriceModel";
import type { RedPriceRun } from "./redPriceModel";
import "../../styles/red-reference-price.css";
import {
  savingsBadgeArtworkStyle,
  savingsBadgeColors,
  savingsBadgeImage,
} from "./savingsBadgeAppearance";
import { productInstallmentAmount } from "./productInstallment";
import { useBrochureRotation } from "./brochureRotation";
import { t } from "./i18n";

const blue = "#1c4075";

interface AmountFrame {
  x: number;
  width: number;
  baseline: number;
}

interface AmountProps {
  runs: readonly RedPriceRun[];
  frame: AmountFrame;
  className?: string;
  centerY?: number;
}

export interface RedReferencePriceProps {
  product: Product;
  installments?: number | string;
  showRegular?: boolean;
  showInstallments?: boolean;
  logo?: string;
  variant?: "default" | "black-friday";
}

export interface RedReferenceSavingsProps {
  product: Product;
  savingMode?: string;
  className?: string;
  onEditSavings?: (product: Product) => void;
  style?: CSSProperties;
  children?: ReactNode;
  variant?: "default" | "black-friday";
  brochure?: boolean;
}

function savingBaseline(
  parts: { saving: { centerBaselines: number[][] } },
  index: number,
) {
  const baseline = parts.saving.centerBaselines[index];
  if (!baseline) throw new Error(`Missing red savings baseline ${index}.`);
  return baseline;
}

function Amount({ runs, frame, className, centerY }: AmountProps) {
  const fitted = redSvgRuns(fittedRedRuns(runs, frame.width));
  const baseline = centerY === undefined
    ? frame.baseline
    : centerY + Math.max(
        ...fitted.map((run) => run.size * tstarMetrics.bold.capHeight + (run.rise || 0)),
      ) / 2;
  return (
    <text
      className={className}
      x={frame.x + frame.width}
      y={baseline}
      textAnchor="end"
      fontFamily="TSTAR"
      fontWeight={700}
    >
      {fitted.map((run, index) => (
        <tspan
          key={index}
          fontSize={run.size}
          letterSpacing={
            index === fitted.length - 1 ? 0 : run.tracking * run.size
          }
          dy={-(run.rise || 0) + (fitted[index - 1]?.rise || 0)}
        >
          {run.text}
        </tspan>
      ))}
    </text>
  );
}

export function RedReferencePrice({
  product,
  installments = 12,
  showRegular = true,
  showInstallments = true,
  logo = "",
  variant = "default",
}: RedReferencePriceProps) {
  const blackFriday = variant === "black-friday";
  const { parts } = blackFriday ? blackFridayGeometry : geometry;
  const width = parts.saleBand.width;
  const height = parts.installmentBand.y + parts.installmentBand.height;
  const id = React.useId().replace(/:/g, "");
  const saleRuns = redPriceRuns(
    product.sale,
    redReferenceRunSize(parts.sale.runs, 0),
    redReferenceRunSize(parts.sale.runs, 1),
    -0.035,
  );
  // The source has a narrow space before the euro on the sale, but none on the old price.
  const saleEuroRun = saleRuns.at(-1);
  if (saleEuroRun) saleEuroRun.text = " €";
  const regularRuns = redPriceRuns(
    product.regular,
    redReferenceRunSize(parts.old.runs, 0),
    redReferenceRunSize(parts.old.runs, 0),
    0.01,
  );
  const label = `Çmimi haPPy: ${artworkPrice(product.sale).text} €`;
  const monthlyAmount = productInstallmentAmount(product, installments);
  const installmentRuns = showInstallments
    ? redInstallmentRuns(product.sale, installments, parts.installment.runs, monthlyAmount)
    : [];
  const fittedInstallment = redSvgRuns(fittedRedRuns(installmentRuns, parts.installment.width));
  const installmentInk = redRunInkBounds(fittedInstallment);
  const installmentLabelX = parts.installment.x + parts.installment.width
    - installmentInk.advance + installmentInk.left;
  const prefix = fittedInstallment[0];
  const prefixWidth = prefix
    ? redRunInkBounds([prefix]).advance + prefix.tracking * prefix.size - installmentInk.left
    : parts.installmentLabel.width;
  const gradientEnd = [172, 173, 176];
  const gradientPower = Math.log(0.5) / Math.log(0.818681001663208);
  const regularColor = blackFriday ? "#000000" : blue;
  const installmentStops = blackFriday
    ? [
        {
          offset: "0%",
          color: "rgb(63.9066094763 63.9066094763 63.9066094763)",
        },
        { offset: "80.9090909091%", color: "#2c2c2c" },
        { offset: "100%", color: "#2c2c2c" },
      ]
    : [
        "#01a2dd",
        "#0097d2",
        "#008cc7",
        "#0083be",
        "#0079b4",
        "#0071ab",
        "#0069a3",
        "#00619b",
        "#005992",
        "#00508a",
        "#004981",
      ].map((color, index) => ({ offset: `${index * 10}%`, color }));
  return (
    <svg
      className={`red-reference-price-svg${blackFriday ? " black-friday-price-svg" : ""}`}
      data-price-variant={blackFriday ? "black-friday" : undefined}
      viewBox={`0 0 ${width} ${showInstallments ? height : parts.saleBand.height}`}
      role="img"
      aria-label={`${showRegular ? `Çmimi i rregullt: ${artworkPrice(product.regular).text} €. ` : ""}${label}${showInstallments ? `. KËSTI ${installments}x${monthlyAmount.toFixed(2)} €` : ""}`}
    >
      <defs>
        <linearGradient id={`red-old-${id}`} x1="0" x2="1" y1="0" y2="0">
          {Array.from({ length: 11 }, (_, index) => {
            const progress = (index / 10) ** gradientPower;
            return (
              <stop
                key={index}
                offset={`${index * 10}%`}
                stopColor={`rgb(${gradientEnd.map((end) => Math.round(255 + (end - 255) * progress)).join(" ")})`}
              />
            );
          })}
        </linearGradient>
        <linearGradient id={`red-month-${id}`} x1="0" x2="1" y1="0" y2="0">
          {installmentStops.map(({ color, offset }) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </linearGradient>
      </defs>
      {showRegular && (
        <g fill={regularColor}>
          <path data-offer-regular-band="true" d={parts.oldBand.path} fill={`url(#red-old-${id})`} />
          <Amount
            runs={regularRuns}
            frame={parts.old}
            centerY={parts.oldBand.y + parts.oldBand.height / 2}
          />
          <path
            d={parts.oldStrike.openPath}
            fill="none"
            stroke={regularColor}
            strokeWidth={parts.oldStrike.strokeWidth}
            strokeLinecap="round"
          />
        </g>
      )}
      <path d={parts.saleBand.path} fill="var(--brochure-price-red, #ef4023)" />
      <text
        className="red-price-label"
        x={parts.priceLabel.x + parts.priceLabel.width / 2}
        y={parts.priceLabel.baseline}
        textAnchor="middle"
        fontFamily="SkolaSans"
        fontWeight={blackFriday ? 400 : 700}
        fontSize={fittedArtworkFont(
          "ÇMIMI",
          redReferenceRunSize(parts.priceLabel.runs, 0),
          parts.priceLabel.width,
          blackFriday ? "regular" : "bold",
        )}
        fill="#fff"
      >
        ÇMIMI
      </text>
      {logo ? (
        <image
          href={logo}
          x={parts.happy.x}
          y={parts.happy.y}
          width={parts.happy.width}
          height={parts.happy.height}
          preserveAspectRatio="xMidYMid meet"
        />
      ) : (
        <g
          transform={`translate(${parts.happy.x} ${parts.happy.y})`}
          fill="#fff"
          fillRule="evenodd"
        >
          {parts.happy.paths.map((path, index) => (
            <path key={index} d={path} />
          ))}
        </g>
      )}
      <g fill="#fff">
        <Amount runs={saleRuns} frame={parts.sale} centerY={parts.saleBand.height / 2} />
      </g>
      {showInstallments && (
        <g fill="#fff">
          <rect
            data-offer-price-divider="true"
            x="0"
            y={parts.saleBand.height}
            width={width}
            height={parts.installmentBand.y - parts.saleBand.height}
          />
          <path data-offer-installment-band="true" d={parts.installmentBand.path} fill={`url(#red-month-${id})`} />
          <Amount
            runs={installmentRuns}
            frame={parts.installment}
            className="red-installment-values"
          />
          <text
            className="red-installment-label"
            x={installmentLabelX}
            y={parts.installmentLabel.baseline}
            fontFamily="SkolaSans"
            fontWeight={900}
            fontSize={fittedArtworkFont(
              "KËSTI",
              redReferenceRunSize(parts.installmentLabel.runs, 0),
              prefixWidth - 1.2,
              "black",
            )}
          >
            KËSTI
          </text>
        </g>
      )}
    </svg>
  );
}

function savingsCircleFrame(
  variant: RedReferenceSavingsProps["variant"],
  legacyFrame: boolean,
) {
  const blackFriday = variant === "black-friday";
  const { parts } = blackFriday ? blackFridayGeometry : geometry;
  const circle = parts.savingCircle;
  const artworkScale = blackFriday ? 1 : legacyFrame ? 0.9 : 0.81;
  const outlineMargin = blackFriday || legacyFrame ? 0 : 1.4;
  const width = (circle.width + outlineMargin) / artworkScale;
  const height = (circle.height + outlineMargin) / artworkScale;
  const left = circle.x + (circle.width - width) / 2;
  const top = circle.y + (circle.height - height) / 2;
  return { parts, circle, width, height, left, top };
}

export function brochureSavingsFrameWidth(
  product: Product,
  variant: RedReferenceSavingsProps["variant"] = "default",
  legacyFrame = false,
) {
  if (product.savingsBadge?.image || product.brochureContentPlacement?.saving?.width)
    return undefined;
  const { width, circle } = savingsCircleFrame(variant, legacyFrame);
  return `calc(var(--brochure-savings-diameter) * ${width / circle.width})`;
}

export function SavingsCircleArtwork({
  product,
  savingMode = "amount",
  legacyFrame = false,
  variant = "default",
  defaultTextColor,
  width,
}: Pick<RedReferenceSavingsProps, "product" | "savingMode" | "variant"> & {
  legacyFrame?: boolean;
  defaultTextColor?: string;
  width?: string;
}) {
  const blackFriday = variant === "black-friday";
  const saving = artworkSaving(
    product.regular,
    product.sale,
    savingMode,
    brochureSavingsOverride(product),
  );
  if (!saving || product.brochureContentPlacement?.saving?.hidden === true)
    return null;
  const { parts, circle, width: frameWidth, height, left, top } = savingsCircleFrame(variant, legacyFrame);
  const typography = { fontFamily: "TSTAR, Arial, sans-serif", fontStyle: "normal" };
  const colors = savingsBadgeColors(product);
  const image = savingsBadgeImage(product);
  const labelBaseline = savingBaseline(parts, 0);
  const amountBaseline = savingBaseline(parts, 1);
  // Text lies above/below the center, where the circular edge is narrower.
  // Reserve a safe chord for both lines and apply the source tracking.
  const textWidth = circle.width * 0.7;
  const amountWidth = circle.width * 0.78;
  const amountText = saving.text;
  const labelTracking = Number(parts.saving.runs[0]?.tracking || 0) / 1000;
  const amountTracking = Number(parts.saving.runs[2]?.tracking || 0) / 1000;
  const labelSize = fittedRedText(
    saving.label,
    redReferenceRunSize(parts.saving.runs, 0),
    textWidth,
    "regular",
    labelTracking,
  );
  const amountSize = fittedRedText(
    amountText,
    redReferenceRunSize(parts.saving.runs, 2),
    amountWidth / 0.82,
    "bold",
    amountTracking,
  );
  const naturalAmountWidth = redTextWidth(amountText, amountSize, "bold", amountTracking);
  const amountColor = colors.textColor || defaultTextColor ||
    (blackFriday ? "#000000" : "var(--brochure-price-saving, #ef4023)");
  return (
    <svg
      className="savings-circle-artwork"
      viewBox={`${left} ${top} ${frameWidth} ${height}`}
      style={width ? { ...savingsBadgeArtworkStyle(product, "right center"), width } : savingsBadgeArtworkStyle(product, "right center")}
      aria-hidden="true"
    >
      {image ? (
        <image
          href={image}
          x={circle.x}
          y={circle.y}
          width={circle.width}
          height={circle.height}
        />
      ) : (
        <path d={circle.path} fill={colors.backgroundColor || "#fff"} />
      )}
      <g
        fill={amountColor}
        textAnchor="middle"
      >
        <text
          data-saving-label="true"
          x={labelBaseline[0]}
          y={labelBaseline[1]}
          fontSize={labelSize}
          style={{ ...typography, fontWeight: 400 }}
          letterSpacing={labelSize * labelTracking}
          transform={`rotate(-1 ${labelBaseline.join(" ")})`}
        >
          {saving.label}
        </text>
        <text
          data-saving-amount="true"
          x={amountBaseline[0]}
          y={amountBaseline[1]}
          fontSize={amountSize}
          style={{ ...typography, fontWeight: 700 }}
          stroke={amountColor}
          strokeWidth={amountSize * 0.023}
          paintOrder="stroke"
          textLength={naturalAmountWidth > amountWidth ? amountWidth : undefined}
          lengthAdjust={naturalAmountWidth > amountWidth ? "spacingAndGlyphs" : undefined}
          letterSpacing={amountSize * amountTracking}
          transform={`rotate(-1 ${amountBaseline.join(" ")})`}
        >
          {amountText}
        </text>
      </g>
    </svg>
  );
}

export function RedReferenceSavings({
  product,
  savingMode = "amount",
  className = "",
  onEditSavings,
  style,
  children,
  variant = "default",
  brochure = false,
  defaultTextColor,
}: RedReferenceSavingsProps & { defaultTextColor?: string }) {
  const rotate = useBrochureRotation("product", product.code);
  const saving = artworkSaving(
    product.regular,
    product.sale,
    savingMode,
    brochureSavingsOverride(product),
  );
  if (!saving || product.brochureContentPlacement?.saving?.hidden === true)
    return null;
  const width = brochure ? brochureSavingsFrameWidth(product, variant) : undefined;
  return (
    <span
      className={`red-reference-saving ${className}`}
      data-saving-manual={
        product.brochureContentPlacement?.saving &&
        Object.keys(product.brochureContentPlacement.saving).some(
          (key) => key !== "hidden",
        )
          ? "true"
          : undefined
      }
      {...rotate("saving", `${t("Savings badge")} · ${product.name}`, width ? { ...style, width } : style)}
      role={onEditSavings ? "button" : "img"}
      tabIndex={onEditSavings ? 0 : undefined}
      aria-label={`${saving.label} ${saving.text}`}
      onClick={
        onEditSavings
          ? (event) => {
              event.stopPropagation();
              onEditSavings(product);
            }
          : undefined
      }
      onKeyDown={
        onEditSavings
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                event.stopPropagation();
                onEditSavings(product);
              }
            }
          : undefined
      }
    >
      <SavingsCircleArtwork
        product={product}
        savingMode={savingMode}
        variant={variant}
        defaultTextColor={defaultTextColor}
      />
      {children}
    </span>
  );
}
