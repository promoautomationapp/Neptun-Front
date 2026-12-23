import { brochureSavingsOverride } from "./excelProducts";
import React from "react";
import type { Product } from "../../domain/models";
import {
  savingsBadgeArtworkStyle,
  savingsBadgeColors,
  savingsBadgeImage,
} from "./savingsBadgeAppearance";
import geometry from "./priceCardGeometry.json";
import skolaMetrics from "./priceCardFontMetrics.json";
import { productInstallmentAmount } from "./productInstallment";
import { useBrochureRotation } from "./brochureRotation";
import { t } from "./i18n";
import {
  artworkInstallment,
  artworkPrice,
  artworkSaving,
  fittedArtworkFont,
  fittedPriceFont,
  priceRuns,
} from "./priceCardModel";

interface PriceTextPart {
  bounds: readonly number[];
  pointSize: number;
  baseline: number;
}

interface PriceTextProps {
  value: Product["sale"] | Product["regular"];
  part: PriceTextPart;
  sale?: boolean;
}

export interface ReferencePriceCardProps {
  product: Product;
  installments?: number | string;
  savingMode?: string;
  onEditSavings?: (product: Product) => void;
  showRegular?: boolean;
  showSaving?: boolean;
  savingStyle?: React.CSSProperties;
  savingControls?: React.ReactNode;
  showInstallments?: boolean;
  logo?: string;
  standardFrame?: boolean;
}

function bound(bounds: readonly number[], index: number) {
  const value = bounds[index];
  if (value === undefined)
    throw new Error(`Missing price reference bound ${index}.`);
  return value;
}

const center = (bounds: readonly number[]) =>
  (bound(bounds, 0) + bound(bounds, 2)) / 2;
const width = (bounds: readonly number[]) =>
  bound(bounds, 2) - bound(bounds, 0);

function PriceText({ value, part, sale = false }: PriceTextProps) {
  const prefix = sale ? "" : "Çmimi i rregullt: ";
  const runs = priceRuns(value, sale);
  const weight = sale ? "black" : "bold";
  const fontSize = fittedPriceFont(
    runs,
    part.pointSize,
    width(part.bounds),
    weight,
    prefix,
  );
  return (
    <text
      className={
        sale ? "reference-offer-price-text" : "reference-regular-price-text"
      }
      x={sale ? part.bounds[0] : center(part.bounds)}
      y={part.baseline - (part.pointSize - fontSize) * skolaMetrics[weight].capHeight / 2}
      textAnchor={sale ? "start" : "middle"}
      fontSize={fontSize}
      fontWeight={sale ? 900 : 700}
      fill={sale ? "#fff" : "#000"}
    >
      {prefix}
      {runs.map((run, index) => (
        <tspan
          key={index}
          fontSize={
            run.superscript ? fontSize * geometry.superscript.scale : fontSize
          }
          dy={
            run.superscript
              ? -fontSize * geometry.superscript.baselineRise
              : index > 0 && runs[index - 1]?.superscript
                ? fontSize * geometry.superscript.baselineRise
                : 0
          }
        >
          {withEuroGlyph(run.text)}
        </tspan>
      ))}
    </text>
  );
}

function withEuroGlyph(text: string) {
  return text.endsWith("€") ? <>{text.slice(0, -1)}<tspan fontFamily="TSTAR" fontWeight={700}>€</tspan></> : text;
}

function priceCardSource(product: Product) {
  return artworkPrice(product.sale).cents
    ? artworkPrice(product.regular).cents
      ? geometry.decimal
      : geometry.fiftyPercent
    : geometry.iphone;
}

export function ReferenceSavingArtwork({
  product,
  savingMode = "amount",
  standardFrame = false,
}: Pick<ReferencePriceCardProps, "product" | "savingMode" | "standardFrame">) {
  const saving = artworkSaving(
    product.regular,
    product.sale,
    savingMode,
    brochureSavingsOverride(product),
  );
  if (!saving) return null;
  const { parts } = standardFrame ? geometry.iphone : priceCardSource(product);
  const tab = parts.savingTab.bounds;
  const tabWidth = width(tab);
  const tabHeight = -bound(tab, 1);
  const colors = savingsBadgeColors(product);
  const image = savingsBadgeImage(product);
  return (
    <svg
      viewBox={`${tab[0]} ${tab[1]} ${tabWidth} ${tabHeight}`}
      style={savingsBadgeArtworkStyle(product, "right bottom")}
      aria-hidden="true"
    >
      {image ? (
        <image
          href={image}
          x={tab[0]}
          y={tab[1]}
          width={tabWidth}
          height={tabHeight}
        />
      ) : (
        <path
          d={parts.savingTab.path}
          fill={colors.backgroundColor || "var(--brochure-price-blue, #243a6a)"}
        />
      )}
      <text
        x={center(parts.savingLabel.bounds)}
        y={parts.savingLabel.baseline}
        textAnchor="middle"
        fill={colors.textColor || "#fff"}
        fontWeight={400}
        fontSize={fittedArtworkFont(
          saving.label,
          parts.savingLabel.pointSize,
          tabWidth - 7,
          "regular",
        )}
      >
        {saving.label}
      </text>
      <text
        x={center(parts.savingNumber.bounds)}
        y={parts.savingNumber.baseline}
        textAnchor="middle"
        fill={colors.textColor || "#fff"}
        fontWeight={700}
        fontSize={fittedArtworkFont(
          saving.text,
          parts.savingNumber.pointSize,
          tabWidth - 3,
          "bold",
        )}
      >
        {withEuroGlyph(saving.text)}
      </text>
    </svg>
  );
}

export function ReferencePriceCard({
  product,
  installments = 12,
  savingMode = "amount",
  onEditSavings,
  showRegular = true,
  showSaving = true,
  savingStyle,
  savingControls,
  showInstallments = true,
  logo = "",
  standardFrame = false,
}: ReferencePriceCardProps) {
  const rotate = useBrochureRotation("product", product.code);
  const source = standardFrame ? geometry.iphone : priceCardSource(product);
  const { parts } = source;
  const saving = artworkSaving(
    product.regular,
    product.sale,
    savingMode,
    brochureSavingsOverride(product),
  );
  const monthly = artworkInstallment(
    product.sale,
    installments,
    productInstallmentAmount(product, installments),
  );
  const [count = "", amount = ""] = monthly.split(" x muaj: ");
  const shadowId = `price-shadow-${React.useId().replace(/:/g, "")}`;
  const label = `${showRegular ? `Çmimi i rregullt: ${artworkPrice(product.regular).text} €. ` : ""}Çmimi haPPy: ${artworkPrice(product.sale).text} €. ${monthly}`;
  const tab = parts.savingTab.bounds;
  return (
    <>
      {showSaving &&
        saving &&
        product.brochureContentPlacement?.saving?.hidden !== true && (
          <span
            className="reference-saving-tab"
            data-saving-manual={
              product.brochureContentPlacement?.saving &&
              Object.keys(product.brochureContentPlacement.saving).some(
                (key) => key !== "hidden",
              )
                ? "true"
                : undefined
            }
            {...rotate("saving", `${t("Savings badge")} · ${product.name}`, {
              left: `${(bound(tab, 0) / source.width) * 100}%`,
              width: `${(width(tab) / source.width) * 100}%`,
              aspectRatio: `${width(tab)} / ${-bound(tab, 1)}`,
              ...savingStyle,
            })}
            role={onEditSavings ? "button" : "img"}
            tabIndex={onEditSavings ? 0 : undefined}
            aria-label={
              savingMode === "percentage"
                ? `Zbritje ${saving.text.slice(0, -1)} për qind`
                : `Kurseni ${saving.text.slice(0, -1)} euro`
            }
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
            {savingControls}
            <ReferenceSavingArtwork product={product} savingMode={savingMode} standardFrame={standardFrame} />
          </span>
        )}
      <svg
        className="reference-price-svg"
        viewBox={`0 0 ${source.width} ${source.height}`}
        role="img"
        aria-label={label}
      >
        <defs>
          <filter
            id={shadowId}
            x="-20%"
            y="-40%"
            width="150%"
            height="190%"
            colorInterpolationFilters="sRGB"
          >
            <feDropShadow
              dx={geometry.shadow.x}
              dy={geometry.shadow.y}
              stdDeviation={geometry.shadow.size / 2}
              floodColor="#000"
              floodOpacity={geometry.shadow.opacity}
            />
          </filter>
        </defs>
        <g filter={`url(#${shadowId})`}>
          <path
            d={parts.band.path}
            fill="var(--brochure-price-blue-band, #e7eae9)"
          />
          <path
            d={parts.body.path}
            fill="var(--brochure-price-blue, #243a6a)"
          />
        </g>
        {showRegular && (
          <PriceText value={product.regular} part={parts.regular} />
        )}
        <text
          x={center(parts.priceLabel.bounds)}
          y={parts.priceLabel.baseline}
          fontSize={parts.priceLabel.pointSize}
          fontWeight={700}
          fill="#fff"
          textAnchor="middle"
        >
          Çmimi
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
        <path d={parts.colon.path} fill="#fff" fillRule="evenodd" />
        <PriceText value={product.sale} part={parts.sale} sale />
        {showInstallments && (
          <g fill="#fff" fontWeight={700}>
            <text
              x={parts.installment.bounds[0]}
              y={parts.installment.baseline - 8}
              fontSize={7.5}
            >
              KËSTI
            </text>
            <text
              x={parts.installment.bounds[0]}
              y={parts.installment.baseline}
              fontSize={count.length > 2 ? fittedArtworkFont(`${count}x`, 9, 23, "bold") : 9}
              fontFamily="TSTAR"
              letterSpacing="0.04em"
            >
              {count}x
            </text>
            <text
              x={parts.installment.bounds[0]! + 25}
              y={parts.installment.baseline}
              fontSize={fittedArtworkFont(
                amount,
                parts.installment.pointSize,
                width(parts.installment.bounds) - 25,
                "bold",
              )}
            >
              {withEuroGlyph(amount)}
            </text>
          </g>
        )}
      </svg>
    </>
  );
}
