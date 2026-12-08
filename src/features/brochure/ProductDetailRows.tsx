import type { Campaign, Product } from "../../domain/models";
import { defaultInverterRows, withoutInverterWord } from "./conditionerDetails";
import { effectiveProductArtworks, isAirConditioner } from "./productArtwork";
import { useRef, useState, type PointerEvent } from "react";
import { SearchableSelect } from "../../components/SearchableSelect";
import {
  catalogDetailFacts,
  isStructuredDetailRow,
  manuallyEditedDetail,
  normalizedDetail,
  savedDetailEntries,
  type DetailEntry,
} from "./detailFacts";
import { EditorIcon } from "./EditorIcon";
import { t } from "./i18n";
import { isIphoneIosDetail, visibleOptionalProductDetails } from "./optionalProductDetails";
import { AUTOMATIC_BROCHURE_DETAILS, brochureDefaultDetailEntries } from "./detailRows";
import { isWarrantyDetail, warrantyDuration } from "./warranty";
import { worksheetDetailKeys } from "./worksheetDisplay";
import { excelDetailCell } from "./excelDetailText";

type Change = (
  field: keyof Product | Partial<Product>,
  value?: Product[keyof Product],
) => void;

export function ProductDetailRows({
  campaign,
  product,
  entries,
  onChange,
}: {
  campaign?: Campaign;
  product: Product;
  entries: DetailEntry[];
  onChange: Change;
}) {
  const excelDetails = Boolean(excelDetailCell(product));
  const worksheet = product.excelSource?.preserveWorksheet === true;
  const supplied = Array.isArray(product.brochureDetails) || (excelDetails && !product.autoSpecsDisabled);
  const sourceRows: DetailEntry[] = supplied
    ? savedDetailEntries(product) || []
    : entries.map(([key, text]) => [key, `${key}: ${text}`]);
  const rows: DetailEntry[] =
    product.warranty && warrantyDuration(product.warranty) &&
    !sourceRows.some(([key, text]) => isWarrantyDetail(key, text))
      ? [...sourceRows, [sourceRows.some(([key]) => key === "__warranty") ? "__warranty-fact" : "__warranty", product.warranty]]
      : sourceRows;
  const reusedWarrantyKey = rows.some(([key, text]) => key === "__warranty" && !isWarrantyDetail(key, text));
  const nonWarrantyRows = defaultInverterRows(product, campaign, rows.filter(([key, text]) => !isWarrantyDetail(key, text)));
  const automaticRows = worksheet ? nonWarrantyRows : visibleOptionalProductDetails(product, brochureDefaultDetailEntries(
    product,
    nonWarrantyRows,
  ));
  const shownByDefault = worksheet ? worksheetDetailKeys(product, automaticRows) : new Set((excelDetails ? automaticRows : automaticRows.slice(0, AUTOMATIC_BROCHURE_DETAILS)).map(([key]) => key));
  const isShown = (key: string, text: string) => {
    if (isWarrantyDetail(key, text)) return product.hideWarranty !== true &&
      (reusedWarrantyKey || product.detailBlockPlacements?.__warranty?.hidden !== true) &&
      product.detailBlockPlacements?.[key]?.hidden !== true;
    if (!worksheet && isIphoneIosDetail(product, key, text))
      return product.detailBlockPlacements?.[key]?.hidden === false;
    const hidden = product.detailBlockPlacements?.[key]?.hidden;
    return hidden !== undefined ? !hidden : product.autoSpecsDisabled || shownByDefault.has(key);
  };
  const [editing, setEditing] = useState<string | null>(null);
  const editedRow = rows.find(([key]) => key === editing);
  const remainingText = editedRow && isAirConditioner(product) ? withoutInverterWord(editedRow[1]) : null;
  const editedPlacementKey = editedRow && isWarrantyDetail(...editedRow) && !reusedWarrantyKey
    ? "__warranty"
    : editing;
  const editedPlacement = editedPlacementKey ? product.detailBlockPlacements?.[editedPlacementKey] : undefined;
  const [editingSource, setEditingSource] = useState<{
    id: string;
    text: string;
  } | null>(null);
  const sourceDraft = useRef<{ id: string; text: string } | null>(null);
  const selectingSource = useRef<{ id: string; text: string } | null>(null);
  const [dragged, setDragged] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const pointerDrag = useRef<{
    key: string;
    target: string;
    id: number;
  } | null>(null);
  const nativeDrag = useRef<string | null>(null);
  const dragType = "application/x-brochure-detail-row";
  const serialize = (next: DetailEntry[], editedKey?: string) =>
    next.map(([key, text]) => {
      if (key === editedKey) return { key, text, manual: true };
      const saved = product.brochureDetails?.find((row) => isStructuredDetailRow(row) && row.key === key);
      return isStructuredDetailRow(saved) ? { ...saved, text } : { key, text, manual: manuallyEditedDetail(product, key, text) };
    });
  const rememberedVisibility = () => ({
    ...product.detailBlockPlacements,
    ...(!product.autoSpecsDisabled && Object.fromEntries(
      rows.flatMap(([key, text]) => isWarrantyDetail(key, text) || isShown(key, text)
        ? []
        : [[key, { ...product.detailBlockPlacements?.[key], hidden: true }]]),
    )),
  });
  const save = (next: DetailEntry[], changes: Partial<Product> = {}, editedKey?: string) => {
    const warranty = next.find(([key, text]) => isWarrantyDetail(key, text));
    onChange({
      brochureDetails: serialize(next, editedKey),
      autoSpecsDisabled: true,
      ...(!product.autoSpecsDisabled && { detailBlockPlacements: rememberedVisibility() }),
      ...(warranty ? { warranty: warranty[1] } : {}),
      ...changes,
    });
  };
  const sourceFacts = catalogDetailFacts(product).map(({ key, value }) => {
    const id = JSON.stringify([normalizedDetail(key), normalizedDetail(value)]);
    return {
      id,
      key,
      value,
      text:
        product.brochureSourceDetailEdits?.[id] ??
        (key ? `${key}: ${value}` : value),
    };
  });
  const available = sourceFacts.filter(
    ({ id, key, value, text: displayedText }, index, facts) => {
      if (!value) return false;
      const text = normalizedDetail(value),
        full = normalizedDetail(`${key}: ${value}`),
        edited = normalizedDetail(displayedText);
      return (
        !rows.some(
          ([rowKey, rowText]) =>
            normalizedDetail(rowText) === text ||
            normalizedDetail(rowText) === full ||
            normalizedDetail(rowText) === edited ||
            normalizedDetail(`${rowKey}: ${rowText}`) === full,
        ) && !facts.slice(0, index).some((fact) => fact.id === id)
      );
    },
  );
  const startSourceEdit = (id: string, text: string) => {
    sourceDraft.current = { id, text };
    setEditingSource({ id, text });
  };
  const finishSourceEdit = (commit: boolean) => {
    const draft = sourceDraft.current;
    if (!draft) return;
    sourceDraft.current = null;
    setEditingSource(null);
    if (commit && draft.text.trim())
      onChange({
        brochureSourceDetailEdits: {
          ...product.brochureSourceDetailEdits,
          [draft.id]: draft.text,
        },
      });
  };
  const reorder = (key: string, target: string) => {
    const index = rows.findIndex(([rowKey]) => rowKey === key);
    const destination = rows.findIndex(([rowKey]) => rowKey === target);
    if (index < 0 || destination < 0 || index === destination) return;
    const next = [...rows];
    const [moved] = next.splice(index, 1);
    next.splice(destination, 0, moved!);
    save(next);
    setAnnouncement(`${t("Detail moved to position")} ${destination + 1}`);
  };
  const move = (index: number, delta: number) => {
    if (!rows[index] || !rows[index + delta]) return;
    reorder(rows[index]![0], rows[index + delta]![0]);
  };
  const stopDrag = () => {
    pointerDrag.current = null;
    nativeDrag.current = null;
    setDragged(null);
    setDropTarget(null);
  };
  const pointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const gesture = pointerDrag.current;
    if (!gesture || gesture.id !== event.pointerId) return;
    event.preventDefault();
    const cards = [
      ...(list.current?.querySelectorAll<HTMLElement>(
        "[data-detail-editor-key]",
      ) || []),
    ];
    const target = cards.find((card) => {
      const rect = card.getBoundingClientRect();
      return event.clientY >= rect.top && event.clientY <= rect.bottom;
    });
    if (target?.dataset.detailEditorKey) {
      gesture.target = target.dataset.detailEditorKey;
      setDropTarget(gesture.target);
    }
    // Keep a long list reachable while dragging with a finger.
    const scroll = list.current?.closest<HTMLElement>(".cs-modal-body");
    const bounds = scroll?.getBoundingClientRect();
    if (scroll && bounds) {
      if (event.clientY < bounds.top + 36) scroll.scrollTop -= 16;
      else if (event.clientY > bounds.bottom - 36) scroll.scrollTop += 16;
    }
  };
  return (
    <section
      className="cs-detail-rows"
      aria-label={t("Details shown in brochure")}
    >
      <div className="cs-detail-rows-heading">
        <h4>{t("Details shown in brochure")}</h4>
        <p>{t("Choose what to show. Drag rows to reorder.")}</p>
      </div>
      <div className="cs-detail-row-list" ref={list}>
        {rows.map(([key, text], index) => (
          <div
            className={`cs-detail-row-card ${dragged === key ? "is-dragging" : ""} ${dropTarget === key && dragged !== key ? "is-drop-target" : ""}`}
            data-detail-editor-key={key}
            key={key}
            onDragOver={(event) => {
              if (
                !nativeDrag.current ||
                !event.dataTransfer.types.includes(dragType)
              )
                return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              setDropTarget(key);
            }}
            onDrop={(event) => {
              const source = nativeDrag.current;
              if (!source || event.dataTransfer.getData(dragType) !== source)
                return;
              event.preventDefault();
              reorder(source, key);
              stopDrag();
            }}
          >
            <div className="cs-detail-row-heading">
              <button
                type="button"
                className="cs-detail-row-grip"
                draggable
                aria-label={`${t("Drag to reorder detail")} ${index + 1}`}
                title={t("Drag to reorder. Use arrow keys to move.")}
                onDragStart={(event) => {
                  nativeDrag.current = key;
                  event.dataTransfer.setData(dragType, key);
                  event.dataTransfer.effectAllowed = "move";
                  setDragged(key);
                }}
                onDragEnd={stopDrag}
                onKeyDown={(event) => {
                  if (event.key === "ArrowUp" || event.key === "ArrowDown") {
                    event.preventDefault();
                    move(index, event.key === "ArrowUp" ? -1 : 1);
                  }
                }}
                onPointerDown={(event) => {
                  if (event.button !== 0) return;
                  event.preventDefault();
                  event.currentTarget.focus();
                  pointerDrag.current = {
                    key,
                    target: key,
                    id: event.pointerId,
                  };
                  event.currentTarget.setPointerCapture?.(event.pointerId);
                  setDragged(key);
                }}
                onPointerMove={pointerMove}
                onPointerUp={(event) => {
                  const gesture = pointerDrag.current;
                  if (!gesture || gesture.id !== event.pointerId) return;
                  event.preventDefault();
                  reorder(gesture.key, gesture.target);
                  stopDrag();
                }}
                onPointerCancel={stopDrag}
                onLostPointerCapture={() => {
                  if (pointerDrag.current) stopDrag();
                }}
              >
                <EditorIcon name="drag" />
              </button>
              <label className="cs-detail-row-visible">
                <input
                  type="checkbox"
                  aria-label={
                    !worksheet && isIphoneIosDetail(product, key, text)
                      ? t("Show iOS version in brochure")
                      : `${t("Show detail in brochure")} ${index + 1}`
                  }
                  checked={isShown(key, text)}
                  onChange={(event) =>
                    onChange({
                      brochureDetails: serialize(rows),
                      autoSpecsDisabled: true,
                      ...(isWarrantyDetail(key, text)
                        ? { hideWarranty: !event.target.checked }
                        : {}),
                      detailBlockPlacements: {
                        ...rememberedVisibility(),
                        [key]: {
                          ...product.detailBlockPlacements?.[key],
                          hidden: !event.target.checked,
                        },
                        ...(isWarrantyDetail(key, text) && !reusedWarrantyKey
                          ? {
                              __warranty: {
                                ...product.detailBlockPlacements?.__warranty,
                                hidden: !event.target.checked,
                              },
                            }
                          : {}),
                      },
                    })
                  }
                />
                <span>{String(index + 1).padStart(2, "0")}</span>
              </label>
              <button
                type="button"
                className="cs-detail-row-preview"
                title={text}
                onClick={() => setEditing(editing === key ? null : key)}
                tabIndex={-1}
              >
                {text.replace(/\s*\n\s*/g, " · ") || t("New detail")}
              </button>
              <div>
                <button
                  type="button"
                  className="cs-detail-row-edit"
                  aria-label={`${t("Edit text")} ${index + 1}`}
                  title={t("Edit text and appearance")}
                  aria-expanded={editing === key}
                  onClick={() => setEditing(editing === key ? null : key)}
                >
                  <EditorIcon name="edit" />
                </button>
                <button
                  type="button"
                  className="cs-detail-row-remove"
                  aria-label={`${t("Remove detail")} ${key}`}
                  onClick={() => {
                    if (isWarrantyDetail(key, text))
                      onChange({
                        hideWarranty: true,
                        detailBlockPlacements: {
                          ...product.detailBlockPlacements,
                          [key]: {
                            ...product.detailBlockPlacements?.[key],
                            hidden: true,
                          },
                        },
                      });
                    else save(rows.filter((_, i) => i !== index));
                  }}
                >
                  <EditorIcon name="trash" />
                </button>
              </div>
            </div>
            {editing === key && (
              <div className="cs-detail-row-expanded">
                <label>
                  <span>{t("Detail text")}</span>
                  <textarea
                    aria-label={`${t("Detail value")} ${index + 1}`}
                    rows={Math.min(5, Math.max(2, text.split("\n").length))}
                    value={text}
                    onChange={(event) => {
                      const next = [...rows];
                      next[index] = [key, event.target.value];
                      save(next, editedPlacement?.textCase ? {
                        detailBlockPlacements: {
                          ...rememberedVisibility(),
                          [editedPlacementKey || key]: { ...editedPlacement, textCase: undefined },
                        },
                      } : {}, key);
                    }}
                  />
                </label>
                <div className="cs-detail-row-case-buttons" role="group" aria-label={t("Text case")}>
                  {remainingText && (
                    <button type="button" onClick={() => {
                      const next = [...rows];
                      next[index] = [key, remainingText];
                      // Keep an automatically detected badge when this row was its only source.
                      const keepBadge = !product.productArtworks && product.hasInverter == null &&
                        effectiveProductArtworks(product, campaign).some(item => item.type === "inverter");
                      save(next, keepBadge ? { hasInverter: true } : {}, key);
                    }}>
                      {t("Remove only Inverter")}
                    </button>
                  )}
                  {([
                    ["uppercase", "Uppercase"],
                    ["lowercase", "Lowercase"],
                    ["original", "As written"],
                  ] as const).map(([textCase, label]) => (
                    <button
                      key={textCase}
                      type="button"
                      aria-pressed={editedPlacement?.textCase === textCase}
                      onClick={() =>
                        onChange("detailBlockPlacements", {
                          ...product.detailBlockPlacements,
                          [editedPlacementKey || key]: { ...editedPlacement, textCase },
                        })
                      }
                    >
                      {t(label)}
                    </button>
                  ))}
                </div>
                <label className="cs-detail-row-style">
                  <span>{t("Block appearance")}</span>
                  <SearchableSelect
                    aria-label={`${t("Block appearance")} ${index + 1}`}
                    value={
                      typeof product.detailBlockStyles?.[key] === "string"
                        ? product.detailBlockStyles[key]
                        : "auto"
                    }
                    onChange={(event) =>
                      onChange("detailBlockStyles", {
                        ...product.detailBlockStyles,
                        [key]: event.target.value,
                      })
                    }
                  >
                    <option value="auto">{t("Automatic")}</option>
                    <option value="filled">{t("White block")}</option>
                    <option value="outline">{t("Outlined block")}</option>
                  </SearchableSelect>
                </label>
                <label className="cs-detail-row-style">
                  <span>{t("Text size")}</span>
                  <SearchableSelect
                    aria-label={`${t("Text size")} ${index + 1}`}
                    value={editedPlacement?.fontScale ?? "auto"}
                    onChange={(event) =>
                      onChange("detailBlockPlacements", {
                        ...product.detailBlockPlacements,
                        [editedPlacementKey || key]: {
                          ...editedPlacement,
                          fontScale: event.target.value === "auto" ? undefined : Number(event.target.value),
                        },
                      })
                    }
                  >
                    <option value="auto">{t("Automatic")}</option>
                    <option value="0.7">70%</option>
                    <option value="0.85">85%</option>
                    <option value="1">100%</option>
                    <option value="1.15">115%</option>
                    <option value="1.3">130%</option>
                  </SearchableSelect>
                </label>
                <div className="cs-detail-row-reorder-buttons">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => move(index, -1)}
                    aria-label={`${t("Move up")} ${index + 1}`}
                  >
                    <EditorIcon name="chevron-up" />
                    {t("Move up")}
                  </button>
                  <button
                    type="button"
                    disabled={index === rows.length - 1}
                    onClick={() => move(index, 1)}
                    aria-label={`${t("Move down")} ${index + 1}`}
                  >
                    <EditorIcon name="chevron-down" />
                    {t("Move down")}
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
      <span
        className="cs-detail-row-announcement"
        role="status"
        aria-live="polite"
      >
        {announcement}
      </span>
      {available.length > 0 && (
        <details className="cs-detail-source-options">
          <summary>
            {t("Available source details")} <span>{available.length}</span>
          </summary>
          {available.map(({ id, text }, index) => (
            <div className="cs-detail-source-row" key={id}>
              <input
                type="checkbox"
                checked={false}
                aria-label={text}
                onPointerDown={() => {
                  selectingSource.current =
                    sourceDraft.current?.id === id
                      ? { ...sourceDraft.current }
                      : null;
                }}
                onChange={() => {
                  const draft =
                    sourceDraft.current?.id === id
                      ? sourceDraft.current
                      : selectingSource.current?.id === id
                        ? selectingSource.current
                        : null;
                  const selectedText = draft?.text.trim() ? draft.text : text;
                  const sourceKey = `source-${index}-${crypto.randomUUID()}`;
                  save(
                    [...rows, [sourceKey, selectedText]],
                    draft
                      ? {
                          brochureSourceDetailEdits: {
                            ...product.brochureSourceDetailEdits,
                            [id]: selectedText,
                          },
                        }
                      : {},
                    draft || product.brochureSourceDetailEdits?.[id] !== undefined ? sourceKey : undefined,
                  );
                  sourceDraft.current = null;
                  selectingSource.current = null;
                  setEditingSource(null);
                }}
              />
              {editingSource?.id === id ? (
                <input
                  className="cs-detail-source-text"
                  autoFocus
                  aria-label={`${t("Edit source detail")} ${index + 1}`}
                  value={editingSource.text}
                  onChange={(event) => {
                    const draft = { id, text: event.target.value };
                    sourceDraft.current = draft;
                    setEditingSource(draft);
                  }}
                  onBlur={() => finishSourceEdit(true)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      finishSourceEdit(true);
                    }
                    if (event.key === "Escape") {
                      event.preventDefault();
                      finishSourceEdit(false);
                    }
                  }}
                />
              ) : (
                <span title={text}>{text}</span>
              )}
              <button
                type="button"
                className="cs-detail-source-edit"
                aria-label={`${t("Edit source detail")} ${index + 1}`}
                title={t("Edit text")}
                onClick={() => startSourceEdit(id, text)}
              >
                <EditorIcon name="edit" />
              </button>
            </div>
          ))}
        </details>
      )}
      <button
        type="button"
        className="cs-button secondary"
        onClick={() => {
          const key = `detail-${crypto.randomUUID()}`;
          save([...rows, [key, ""]], {}, key);
          setEditing(key);
        }}
      >
        <EditorIcon name="plus" />
        {t("Add detail block")}
      </button>
    </section>
  );
}
