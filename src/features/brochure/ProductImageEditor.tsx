import { FadePicker, fadePhoto, type ImageFades } from "./ImageFades";
import { isTelevision } from "./tvSpecs";
import { requestAi } from "../ai/ai.api";
import {
  acceptLifestyle,
  lifestyleQuota,
  type LifestyleQuota,
} from "./lifestyleImageApi";
import { confirmDialog } from "../../components/dialogs";
import { FileUpload } from "../../components/FileUpload";
import { imageOrientation } from "../ai/image-inspection";
import type { Product, Settings } from "../../domain/models";
import { normalizeApiDocument, resolveAsset } from "../../api/client";
import { SavedImageChoices } from "./SavedImageChoices";
import { EditorIcon } from "./EditorIcon";
import "../../styles/image-editor-options.css";
import { useCatalogPhotos } from "../products/useCatalogPhotos";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Button, Modal } from "./Modals";
import { t } from "./i18n";
import { readImage } from "./utils";
import { MissingCatalogNotice, imageSearchState } from "./MissingCatalogNotice";
import {
  buildImagePreparationRequest,
  discardPreparedProductPhoto,
  imageBackgroundSignature,
  imagePreparationMetadata,
} from "./imageReview";

export function ProductImageEditor({
  product,
  settings,
  catalogProduct,
  backgroundContext,
  onSave,
  onClose,
  onFindImage,
  onEditScreen,
  onEditArtwork,
  canResumeSearch = false,
  allowDefault = false,
  readUpload = readImage,
}: {
  product: Product;
  settings?: Settings;
  catalogProduct?: Product;
  backgroundContext?: unknown;
  onSave: (changes: Partial<Product>) => void;
  onClose: () => void;
  onFindImage?: () => void | Promise<void>;
  onEditScreen?: () => void;
  onEditArtwork?: () => void;
  canResumeSearch?: boolean;
  allowDefault?: boolean;
  readUpload?: typeof readImage;
}) {
  const catalogPhotos = useCatalogPhotos(catalogProduct);
  const photoProduct = catalogPhotos.product;
  const search = imageSearchState(product);
  const foundSource =
    search?.status === "found"
      ? product.aiOriginalImage || product.image || search.imageUrl || ""
      : "";
  const [uploads, setUploads] = useState<string[]>([]);
  const choices = useMemo(
    () => [
      ...new Set(
        [
          product.aiOriginalImage,
          !product.aiOriginalImage && product.image,
          ...uploads,
          foundSource,
          product.brochurePhotoDefault?.image !== product.image &&
            product.brochurePhotoDefault?.image,
          ...(product.imageChoices || []),
          ...(product.images || []),
          photoProduct?.localImage,
          product.localImage,
          photoProduct?.image,
          ...(photoProduct?.images || []),
          photoProduct?.imageUrl,
          product.imageUrl,
        ].filter(
          (image): image is string =>
            typeof image === "string" &&
            Boolean(image) &&
            !/[?&]width=(?:80|100)(?:&|$)/i.test(image),
        ),
      ),
    ],
    [product, photoProduct, foundSource, uploads],
  );
  const [source, setSource] = useState(
    product.showImage === false ? "" : choices[0] || product.image || "",
  );
  const [sourceMode, setSourceMode] = useState<"catalog" | "saved">("catalog");
  const [loadingFile, setLoadingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [remember, setRemember] = useState(!product.brochurePhotoLocalOnly);
  const [sceneOpen, setSceneOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [quota, setQuota] = useState<LifestyleQuota>();
  const [scene, setScene] = useState<{ image: string; id: string }>();
  const [useScene, setUseScene] = useState(false);
  const [rememberScene, setRememberScene] = useState(false);
  const [creating, setCreating] = useState(false);
  const uploadVersion = useRef(0);
  const exhausted =
    quota &&
    (quota.used >= quota.limit || quota.attempts >= quota.attemptLimit);
  useEffect(() => {
    if (!sceneOpen) return;
    let active = true;
    lifestyleQuota()
      .then((value) => {
        if (active) setQuota(value);
      })
      .catch(() => {
        if (active)
          setError(
            t("Could not load the AI image limit. Upload is still available."),
          );
      });
    return () => {
      active = false;
    };
  }, [sceneOpen, scene]);
  const [kind, setKind] = useState(
    foundSource && !product.aiOriginalImage
      ? "search"
      : product.skipAiCutout
        ? "upload"
        : "catalog",
  );
  const backgroundSignature = imageBackgroundSignature(backgroundContext);
  const [cutout, setCutout] = useState(
    Boolean(
      product.aiOriginalImage &&
      product.aiCutoutValidated === true &&
      (product.aiCutoutValidationVersion ?? 0) >= 1 &&
      source === product.aiOriginalImage,
    ),
  );
  const [instructions, setInstructions] = useState("");
  const savedPrepared =
    product.aiOriginalImage &&
    product.aiCutoutValidated === true &&
    (product.aiCutoutValidationVersion ?? 0) >= 1 &&
    source === product.aiOriginalImage
      ? product.image
      : "";
  const [prepared, setPrepared] = useState(savedPrepared ?? "");
  const [preparedMetadata, setPreparedMetadata] = useState<Partial<Product>>(
    {},
  );
  const [busy, setBusy] = useState(false);
  const [retryProgress, setRetryProgress] = useState<{
    attempt: number;
    limit: number;
  }>();
  const [error, setError] = useState("");
  const locked = busy || creating || loadingFile || saving;
  const selected =
    useScene && scene ? scene.image : cutout && prepared ? prepared : source;
  const [fades, setFades] = useState<ImageFades>({});
  const hasFades = Object.keys(fades).length > 0;
  const [previewBlob, setPreviewBlob] = useState<{ source: string; image: Blob }>();
  const [previewUrl, setPreviewUrl] = useState("");
  useEffect(() => {
    if (!hasFades || !selected) return;
    const controller = new AbortController();
    const url = new URL(resolveAsset(selected), document.baseURI);
    const target = url.protocol === "https:" && /^(www\.)?neptun-ks\.com$/i.test(url.hostname)
      ? resolveAsset("/api/export-image?url=" + encodeURIComponent(url.href)) : url.href;
    const api = new URL(resolveAsset("/api/"), document.baseURI);
    void fetch(target, { signal: controller.signal, credentials: new URL(target, document.baseURI).origin === api.origin ? "include" : "omit" })
      .then(response => { if (!response.ok) throw Error(); return response.blob(); })
      .then(image => { if (!controller.signal.aborted) setPreviewBlob({ source: selected, image }); })
      .catch(() => { if (!controller.signal.aborted) setError(t("Could not read this image.")); });
    return () => controller.abort();
  }, [selected, hasFades]);
  useEffect(() => {
    setPreviewUrl("");
    if (!hasFades || !previewBlob || previewBlob.source !== selected) return;
    let disposed = false, objectUrl = "";
    const timer = window.setTimeout(() => {
      void fadePhoto(previewBlob.image, fades).then(file => {
        if (!disposed) setPreviewUrl(objectUrl = URL.createObjectURL(file));
      }).catch(() => { if (!disposed) setError(t("Could not read this image.")); });
    }, 100);
    return () => { disposed = true; clearTimeout(timer); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [previewBlob, selected, fades, hasFades]);
  const [loaded, setLoaded] = useState("");
  const ready = Boolean(selected && selected === loaded && (!hasFades || previewUrl));
  const [draggingUpload, setDraggingUpload] = useState(false);
  const selection = useRef("");
  const activePreparation = useRef<AbortController | null>(null);
  const rejectedPreparedImage = useRef("");
  const uploadInput = useRef<HTMLInputElement>(null);
  const lastFound = useRef(foundSource);
  selection.current = JSON.stringify([
    source,
    backgroundSignature,
    instructions,
  ]);
  function cancelPreparation() {
    const active = activePreparation.current;
    activePreparation.current = null;
    selection.current = "";
    active?.abort();
    setBusy(false);
    setRetryProgress(undefined);
  }
  function chooseSource(image: string, nextKind: string) {
    cancelPreparation();
    uploadVersion.current++;
    setLoadingFile(false);
    rejectedPreparedImage.current = "";
    setScene(undefined);
    setUseScene(false);
    setRememberScene(false);
    setRemember(image !== product.image || !product.brochurePhotoLocalOnly);
    setSource(image);
    setKind(nextKind);
    setCutout(
      Boolean(image === product.aiOriginalImage && product.aiCutoutValidated),
    );
    setInstructions("");
    setError("");
  }
  const initialImage = useRef(selected);
  const pendingPreview = hasFades || selected && selected !== initialImage.current && selected !== product.image;
  async function close() {
    if (saving) return;
    if (pendingPreview && !(await confirmDialog({
      title: t("Discard this preview?"),
      message: t("This image has not been applied to the brochure."),
      confirmLabel: t("Discard preview"),
      cancelLabel: t("Keep editing"),
      danger: true,
    }))) return;
    uploadVersion.current++;
    cancelPreparation();
    onClose();
  }
  useEffect(
    () => () => {
      uploadVersion.current++;
      activePreparation.current?.abort();
      activePreparation.current = null;
      selection.current = "";
    },
    [],
  );
  useEffect(() => {
    if (!source && choices[0] && product.showImage !== false) {
      cancelPreparation();
      setSource(choices[0]);
      setCutout(false);
    }
    if (
      foundSource &&
      foundSource !== lastFound.current &&
      !source &&
      kind !== "upload"
    ) {
      cancelPreparation();
      setSource(foundSource);
      setKind("search");
      setCutout(false);
    }
    lastFound.current = foundSource;
  }, [choices, source, foundSource, kind]);
  useEffect(() => {
    setPrepared(savedPrepared ?? "");
    setPreparedMetadata(
      savedPrepared
        ? Object.fromEntries(
            [
              "aiInchesEmbedded",
              "aiAnnotationStyle",
              "aiPreparedScreenInches",
              "aiPreparationRevision",
              "aiBackgroundSignature",
              "aiCutoutValidated",
              "aiCutoutValidationVersion",
            ].map((key) => [key, product[key as keyof Product]]),
          )
        : {},
    );
    setError("");
    setRetryProgress(undefined);
  }, [source, savedPrepared, backgroundSignature]);

  async function selectUpload(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError(t("Choose an image file."));
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError(t("Choose an image under 12 MB."));
      return;
    }
    if (locked) return;
    const version = ++uploadVersion.current;
    setLoadingFile(true);
    try {
      const image = await readUpload(file);
      if (version !== uploadVersion.current) return;
      setUploads((items) => [image, ...items]);
      chooseSource(image, "upload");
      setSourceMode("catalog");
    } catch {
      if (version === uploadVersion.current)
        setError(t("Could not read this image."));
    } finally {
      if (version === uploadVersion.current) setLoadingFile(false);
    }
  }

  async function prepare() {
    if (!source || locked || activePreparation.current) return;
    const regenerate = Boolean(
      prepared || rejectedPreparedImage.current || instructions.trim(),
    );
    // A preview is not a rejection of the photo already used by the brochure.
    const rejectedImage = rejectedPreparedImage.current;
    const controller = new AbortController();
    activePreparation.current = controller;
    setError("");
    setBusy(true);
    setRetryProgress(undefined);
    const selected = JSON.stringify([
      source,
      backgroundSignature,
      instructions,
    ]);
    selection.current = selected;
    try {
      const onRetry = (attempt: number, limit: number) => {
        if (
          activePreparation.current === controller &&
          !controller.signal.aborted &&
          selection.current === selected
        )
          setRetryProgress({ attempt, limit });
      };
      const orientation = await imageOrientation(resolveAsset(source), onRetry);
      if (
        controller.signal.aborted ||
        activePreparation.current !== controller ||
        selection.current !== selected
      )
        return;
      const preparation = buildImagePreparationRequest(product, {
        image: source,
        backgroundContext,
        orientation,
        retry: regenerate,
        regenerate,
        rejectedImage,
        instructions,
      });
      // Only committed manual choices may become future SKU defaults.
      delete preparation.code;
      const result = await requestAi(
        "ai-remove-background",
        preparation,
        controller.signal,
        { onRetry },
      );
      if (
        controller.signal.aborted ||
        activePreparation.current !== controller ||
        selection.current !== selected
      )
        return;
      let metadata: Partial<Product>;
      try {
        metadata = imagePreparationMetadata(result);
      } catch (cause) {
        rejectedPreparedImage.current = result.image;
        throw cause;
      }
      rejectedPreparedImage.current = "";
      setUseScene(false);
      setRemember(true);
      setPrepared(result.image);
      setPreparedMetadata(metadata);
      setCutout(true);
    } catch (cause) {
      if (
        !controller.signal.aborted &&
        activePreparation.current === controller &&
        selection.current === selected
      )
        setError(
          (cause instanceof Error ? t(cause.message) : "") ||
            t("AI could not prepare this image."),
        );
    } finally {
      if (activePreparation.current === controller) {
        activePreparation.current = null;
        setBusy(false);
      }
    }
  }

  async function generateScene() {
    if (
      locked ||
      !ready ||
      !prompt.trim() ||
      !quota ||
      exhausted ||
      activePreparation.current
    )
      return;
    const controller = new AbortController();
    activePreparation.current = controller;
    setCreating(true);
    setError("");
    try {
      const orientation = await imageOrientation(resolveAsset(selected));
      if (controller.signal.aborted) return;
      const result = await requestAi(
        "ai-lifestyle",
        {
          image: selected,
          prompt: prompt.trim(),
          context: "product",
          orientation,
          products: [{ name: product.name, category: product.category || "" }],
          regenerate: true,
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (!result.resultId || !result.image)
        throw new Error(t("Could not generate the image."));
      setScene({ image: result.image, id: result.resultId });
      setUseScene(true);
      setRememberScene(false);
      setPrompt("");
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(
          cause instanceof Error
            ? cause.message
            : t("Could not generate the image."),
        );
        lifestyleQuota()
          .then(setQuota)
          .catch(() => {});
      }
    } finally {
      if (activePreparation.current === controller) {
        activePreparation.current = null;
        setCreating(false);
      }
    }
  }

  async function apply() {
    if (!ready || locked) return;
    const usePrepared = !hasFades && !useScene && cutout && Boolean(prepared);
    const saveDefault = allowDefault && (useScene ? rememberScene : remember);
    setSaving(true);
    setError("");
    try {
      let image = selected;
      if (hasFades) {
        const rendered = await (await fetch(previewUrl)).blob();
        image = await readUpload(new File([rendered], "photo.png", { type: "image/png" }));
      }
      // A remote catalog link can expire. Keep an approved original in the
      // same durable store used for computer uploads and validated cutouts.
      if (
        saveDefault &&
        !/^(?:data:|\/api\/assets\/[a-f0-9-]{36}$)/i.test(
          normalizeApiDocument(image),
        )
      ) {
        const url = new URL(resolveAsset(image), document.baseURI);
        const proxy =
          url.protocol === "https:" &&
          /^(www\.)?neptun-ks\.com$/i.test(url.hostname);
        const target = proxy
          ? resolveAsset(
              `/api/export-image?url=${encodeURIComponent(url.href)}`,
            )
          : url.href;
        const api = new URL(resolveAsset("/api/"), document.baseURI);
        const response = await fetch(target, {
          credentials:
            new URL(target, document.baseURI).origin === api.origin
              ? "include"
              : "omit",
        });
        const file = await response.blob();
        if (!response.ok || !file.type.startsWith("image/"))
          throw new Error(t("Could not save this photo as the default."));
        image = await readUpload(
          new File([file], "product-photo", { type: file.type }),
        );
      }
      if (useScene && scene) await acceptLifestyle(scene.id);
      const choices = [
        ...new Set([
          ...(hasFades ? [selected] : []),
          product.aiOriginalImage || product.image,
          source,
          ...(product.imageChoices || []),
        ]),
      ].filter((choice): choice is string =>
        Boolean(choice && choice !== image),
      );
      await onSave({
        ...discardPreparedProductPhoto(product),
        ...(usePrepared ? preparedMetadata : { aiReviewedImageSource: image }),
        image,
        showImage: true,
        ...(choices.length ? { imageChoices: choices } : {}),
        aiOriginalImage: usePrepared ? source : "",
        skipAiCutout: !usePrepared,
        ...(allowDefault
          ? {
              brochurePhotoLocalOnly: !saveDefault,
              ...(saveDefault
                ? {
                    brochurePhotoDefault: {
                      image,
                      chosenAt: new Date().toISOString(),
                    },
                  }
                : {}),
            }
          : {}),
      });
      onClose();
    } catch (cause) {
      setSaving(false);
      setError(
        cause instanceof Error ? cause.message : t("Could not use this image."),
      );
    }
  }

  return (
    <Modal
      wide
      title={t("Change product image")}
      kicker={`${product.brand || "PRODUCT"} · ${product.code}`}
      onClose={close}
    >
      <div
        className={`cs-image-editor ${draggingUpload ? "dragging-upload" : ""}`}
        onDragOver={(event) => {
          if ([...event.dataTransfer.types].includes("Files")) {
            event.preventDefault();
            setDraggingUpload(true);
          }
        }}
        onDragLeave={(event) => {
          if (!(
            event.relatedTarget instanceof Node &&
            event.currentTarget.contains(event.relatedTarget)
          ))
            setDraggingUpload(false);
        }}
        onDrop={(event) => {
          const file = [...event.dataTransfer.files][0];
          if (file) {
            event.preventDefault();
            setDraggingUpload(false);
            selectUpload(file);
          }
        }}
      >
        <MissingCatalogNotice
          product={product}
          onFindImage={onFindImage}
          canResumeSearch={canResumeSearch}
          onUploadImage={() => {
            uploadInput.current?.click();
          }}
        />

        <div className="cs-image-editor-grid">
          <div>
            <div
              className="cs-image-source-tabs"
              role="group"
              aria-label={t("Product image source")}
            >
              {(
                [
                  ["catalog", "Product photos"],
                  ["saved", "Saved images"],
                ] as const
              ).map(([mode, label]) => (
                <button
                  type="button"
                  key={mode}
                  aria-pressed={sourceMode === mode}
                  onClick={() => setSourceMode(mode)}
                >
                  {mode === "catalog" ? (
                    <EditorIcon name="image" />
                  ) : (
                    <svg
                      width="17"
                      height="17"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
                    </svg>
                  )}
                  {t(label)}
                </button>
              ))}
            </div>
            <div hidden={sourceMode !== "catalog"}>
              <strong>{t("Available product photos")}</strong>
              {catalogPhotos.loading && (
                <p role="status">{t("Loading product photos…")}</p>
              )}
              {catalogPhotos.error && (
                <p role="alert">
                  {t("Could not load product photos.")}{" "}
                  <Button onClick={catalogPhotos.retry}>{t("Retry")}</Button>
                </p>
              )}
              <div className="cs-image-choices">
                {choices.map((choice, index) => (
                  <button
                    key={choice}
                    disabled={locked}
                    type="button"
                    className={source === choice ? "selected" : ""}
                    onClick={() => {
                      if (choice === source) return;
                      chooseSource(
                        choice,
                        choice === foundSource ? "search" : "catalog",
                      );
                    }}
                    aria-label={`${t("Product photo")} ${index + 1}`}
                    aria-pressed={source === choice}
                  >
                    <img
                      src={resolveAsset(choice)}
                      alt=""
                      referrerPolicy="no-referrer"
                    />
                    {source === choice && (
                      <span className="cs-photo-check">
                        <EditorIcon name="check" />
                      </span>
                    )}
                  </button>
                ))}
                {!choices.length && (
                  <span>
                    {t("No catalog photos available. Upload one below.")}
                  </span>
                )}
              </div>
            </div>
            {sourceMode === "saved" && (
              <section className="cs-editor-saved-images">
                <p>{t("Saved logos and images from your workspace.")}</p>
                <SavedImageChoices
                  settings={settings}
                  selected={source}
                  onSelect={(asset) => {
                    if (!locked && asset.url !== source)
                      chooseSource(asset.url, "library");
                  }}
                />
              </section>
            )}
            <div className="cs-product-upload">
              <FileUpload
                inputRef={uploadInput}
                accept="image/*"
                disabled={locked}
                aria-label={t("Upload another image")}
                onChange={(event) => selectUpload(event.target.files?.[0])}
              >
                {t("Upload from computer")}
              </FileUpload>
              <small>{t("Or drop a photo here")} · 12 MB</small>
            </div>
            {isTelevision(product) && onEditScreen && (
              <Button disabled={locked} onClick={onEditScreen}>
                <EditorIcon name="screen" />
                {t("Change TV screen image")}
              </Button>
            )}
            {onEditArtwork && (
              <Button disabled={locked} onClick={onEditArtwork}>
                <EditorIcon name="layers" />
                {t("Add image layer")}
              </Button>
            )}
          </div>
          <div className="cs-image-preview-panel">
            <strong>{t("Selected image")}</strong>
            {pendingPreview && !saving && (
              <small role="status">{t("Preview only. Apply the image to save it.")}</small>
            )}
            <div className="cs-image-preview">
              {selected ? (
                <img
                  key={selected}
                  src={previewUrl || resolveAsset(selected)}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  onLoad={() => setLoaded(selected)}
                  onError={() => {
                    setLoaded("");
                    setError(t("Could not read this image."));
                  }}
                />
              ) : (
                <span>{t("Choose a photo")}</span>
              )}
            </div>
            {selected && <details className="np-fade-panel">
              <summary>{t("Edges and corners")} · {t("Soft shadow")}</summary>
              <FadePicker fades={fades} onChange={setFades} />
            </details>}
            {(prepared || scene) && (
              <div
                className="cs-image-version-options"
                role="group"
                aria-label={t("Image version")}
              >
                <button
                  type="button"
                  disabled={locked}
                  aria-pressed={!useScene && !cutout}
                  onClick={() => {
                    setUseScene(false);
                    setCutout(false);
                    setError("");
                  }}
                >
                  {t("Original photo")}
                </button>
                {prepared && (
                  <button
                    type="button"
                    disabled={locked}
                    aria-pressed={!useScene && cutout}
                    onClick={() => {
                      setUseScene(false);
                      setCutout(true);
                      setError("");
                    }}
                  >
                    {t("Background removed")}
                  </button>
                )}
                {scene && (
                  <button
                    type="button"
                    disabled={locked}
                    aria-pressed={useScene}
                    onClick={() => {
                      setUseScene(true);
                      setError("");
                    }}
                  >
                    {t("Lifestyle image")}
                  </button>
                )}
              </div>
            )}
            <div className="cs-product-ai">
              <Button onClick={prepare} disabled={!ready || locked || useScene}>
                <EditorIcon name="sparkles" />
                {prepared
                  ? t("Remove background again")
                  : t("Remove background with AI")}
              </Button>
              <Button
                aria-expanded={sceneOpen}
                disabled={!ready || locked}
                onClick={() => {
                  setSceneOpen(!sceneOpen);
                  setError("");
                }}
              >
                <EditorIcon name="sparkles" />
                {t("Lifestyle with AI")}
              </Button>
            </div>
            {sceneOpen ? (
              <div className="cs-product-scene">
                <label className="cs-image-repair-note">
                  {t("Describe the scene for the selected product")}
                  <textarea
                    autoFocus
                    rows={3}
                    maxLength={1000}
                    disabled={locked}
                    value={prompt}
                    onChange={(event) => setPrompt(event.target.value)}
                    placeholder={t(
                      "On a kitchen counter in warm morning light",
                    )}
                  />
                </label>
                <small role="status">
                  {exhausted
                    ? t(
                        "Monthly AI image limit reached. You can still upload an image.",
                      )
                    : quota
                      ? `${quota.used} / ${quota.limit} ${t("AI images used this month")} · ${quota.attempts} / ${quota.attemptLimit} ${t("attempts")}`
                      : error
                        ? ""
                        : t("Loading image limit…")}
                </small>
                <Button
                  disabled={
                    !ready || locked || !quota || exhausted || !prompt.trim()
                  }
                  onClick={generateScene}
                >
                  {creating ? t("Preparing image…") : t("Generate image")}
                </Button>
              </div>
            ) : (
              !useScene && (
                <details className="cs-photo-refine">
                  <summary>{t("Describe what needs fixing")}</summary>
                  <label className="cs-image-repair-note">
                    <textarea
                      aria-label={t("Describe what needs fixing")}
                      value={instructions}
                      onChange={(event) => setInstructions(event.target.value)}
                      maxLength={1000}
                      rows={3}
                      disabled={locked}
                      placeholder={t(
                        "For example: remove the white border and keep the entire product, including its stand.",
                      )}
                    />
                  </label>
                </details>
              )
            )}
            {allowDefault && selected && (
              <label className="cs-photo-default">
                <input
                  type="checkbox"
                  checked={useScene ? rememberScene : remember}
                  disabled={locked}
                  onChange={(event) =>
                    (useScene ? setRememberScene : setRemember)(
                      event.target.checked,
                    )
                  }
                />
                {t("Use this photo by default in new brochures")}
              </label>
            )}
            {error && (
              <p className="cs-image-error" role="alert">
                {error}
              </p>
            )}
            {busy && (
              <div className="cs-image-progress" role="status">
                <i />
                {retryProgress
                  ? `${t("Retrying photo")} · ${retryProgress.attempt}/${retryProgress.limit}`
                  : t("AI is removing the background…")}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="cs-modal-actions cs-image-editor-actions">
        {product.showImage !== false &&
          (product.image || product.localImage || product.imageUrl) && (
            <Button
              disabled={locked}
              onClick={async () => {
                setSaving(true);
                setError("");
                try {
                  await onSave({ showImage: false });
                  onClose();
                } catch (cause) {
                  setSaving(false);
                  setError(cause instanceof Error ? cause.message : t("Could not save changes."));
                }
              }}
            >
              <EditorIcon name="trash" />
              {t("Remove image")}
            </Button>
          )}
        <Button disabled={saving} onClick={close}>
          {t("Cancel")}
        </Button>
        <Button tone="primary" disabled={!ready || locked} onClick={apply}>
          {saving
            ? t("Saving…")
            : useScene
              ? t("Apply lifestyle image")
              : t("Use this image")}
        </Button>
      </div>
    </Modal>
  );
}
