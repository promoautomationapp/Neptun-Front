import { useEffect, useState, type RefObject } from "react";

const pendingImages = (container: HTMLElement | null | undefined) =>
  Array.from(
    container?.querySelectorAll<HTMLImageElement>(
      'img[src]:not([loading="lazy"])',
    ) ?? [],
  ).some((image) => !image.complete);

/** Mount one visible miniature at a time, once the open page's photos have loaded. */
export function useBrochureThumbnails(
  strip: RefObject<HTMLElement | null>,
  canvas: RefObject<HTMLElement | null> | undefined,
  selected: number,
  pageCount: number,
  paused = false,
) {
  const [mounted, setMounted] = useState<Set<number>>(() => new Set());
  useEffect(() => {
    const nav = strip.current;
    if (!nav || paused) return;
    const paper = canvas?.current;
    let frame = 0;
    function update() {
      frame = 0;
      if (!nav) return;
      const bounds = nav.getBoundingClientRect();
      const visible = Array.from(
        nav.querySelectorAll<HTMLElement>("[data-thumbnail-page]"),
      )
        .filter((button) => {
          const box = button.getBoundingClientRect();
          return (
            box.right > Math.max(0, bounds.left) &&
            box.left < Math.min(innerWidth, bounds.right) &&
            box.bottom > Math.max(0, bounds.top) &&
            box.top < Math.min(innerHeight, bounds.bottom)
          );
        })
        .map((button) => Number(button.dataset.thumbnailPage));
      const retained = visible.filter((index) => mounted.has(index));
      if (retained.length !== mounted.size) {
        setMounted(new Set(retained));
        return;
      }
      if (pendingImages(paper) || pendingImages(nav)) return;
      const next = visible
        .filter((index) => !mounted.has(index))
        .sort(
          (a, b) => Math.abs(a - selected) - Math.abs(b - selected) || b - a,
        )[0];
      if (next !== undefined) setMounted(new Set([...retained, next]));
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    const resize =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(schedule)
        : null;
    resize?.observe(nav);
    // Capture also handles scrolling the editor itself and non-bubbling image errors.
    document.addEventListener("scroll", schedule, true);
    window.addEventListener("resize", schedule);
    for (const element of [nav, paper]) {
      element?.addEventListener("load", schedule, true);
      element?.addEventListener("error", schedule, true);
    }
    schedule();
    return () => {
      cancelAnimationFrame(frame);
      resize?.disconnect();
      document.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      for (const element of [nav, paper]) {
        element?.removeEventListener("load", schedule, true);
        element?.removeEventListener("error", schedule, true);
      }
    };
  }, [strip, canvas, selected, pageCount, paused, mounted]);
  return mounted;
}
