export const WORKSPACE_IDLE_MS = 5 * 60_000;
type ActivityListener = (active: boolean) => void;
const listeners = new Set<ActivityListener>();
let installed = false;
let active = false;
let lastInteraction = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Background reads pause when this tab is hidden or no one has used it recently.
 * Writes, exports, and requested AI work deliberately do not use this gate. */
export function workspaceIsActive(): boolean {
  return (
    document.visibilityState !== "hidden" &&
    (!installed || Date.now() - lastInteraction < WORKSPACE_IDLE_MS)
  );
}
function publish(next: boolean): void {
  if (active === next) return;
  active = next;
  for (const listener of [...listeners]) listener(next);
}
function arm(): void {
  clearTimeout(timer);
  if (document.visibilityState === "hidden") return;
  timer = setTimeout(
    () => {
      timer = undefined;
      publish(false);
    },
    Math.max(0, WORKSPACE_IDLE_MS - (Date.now() - lastInteraction)),
  );
}
function interact(): void {
  if (document.visibilityState === "hidden") return;
  const now = Date.now();
  // Pointer movement and scrolling can fire hundreds of times per second.
  // One timestamp/timer update per second is sufficient while already active.
  if (active && now - lastInteraction < 1000) return;
  lastInteraction = now;
  publish(true);
  arm();
}
function resume(): void {
  if (document.visibilityState === "hidden") return;
  lastInteraction = Date.now();
  publish(true);
  arm();
}
function visibility(): void {
  if (document.visibilityState === "hidden") {
    clearTimeout(timer);
    timer = undefined;
    publish(false);
  } else resume();
}
const interactionEvents = [
  "pointerdown",
  "pointermove",
  "keydown",
  "wheel",
  "scroll",
] as const;

export function subscribeWorkspaceActivity(
  listener: ActivityListener,
): () => void {
  if (!installed) {
    installed = true;
    lastInteraction = Date.now();
    active = document.visibilityState !== "hidden";
    for (const event of interactionEvents)
      window.addEventListener(event, interact, {
        capture: true,
        passive: true,
      });
    window.addEventListener("focus", resume);
    document.addEventListener("visibilitychange", visibility);
    arm();
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    installed = false;
    clearTimeout(timer);
    timer = undefined;
    for (const event of interactionEvents)
      window.removeEventListener(event, interact, true);
    window.removeEventListener("focus", resume);
    document.removeEventListener("visibilitychange", visibility);
  };
}
