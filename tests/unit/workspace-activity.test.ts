import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  WORKSPACE_IDLE_MS,
  subscribeWorkspaceActivity,
  workspaceIsActive,
} from "../../src/shared/workspace-activity";

let unsubscribe: (() => void) | undefined;
let visibility: DocumentVisibilityState;
beforeEach(() => {
  vi.useFakeTimers();
  visibility = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(
    () => visibility,
  );
});
afterEach(() => {
  unsubscribe?.();
  unsubscribe = undefined;
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it("pauses after five minutes without interaction and resumes immediately on a key press", () => {
  const changed = vi.fn();
  unsubscribe = subscribeWorkspaceActivity(changed);
  expect(workspaceIsActive()).toBe(true);
  vi.advanceTimersByTime(WORKSPACE_IDLE_MS);
  expect(workspaceIsActive()).toBe(false);
  expect(changed).toHaveBeenLastCalledWith(false);
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
  expect(workspaceIsActive()).toBe(true);
  expect(changed).toHaveBeenLastCalledWith(true);
});
it("stops immediately when hidden and ignores focus until the tab becomes visible", () => {
  const changed = vi.fn();
  unsubscribe = subscribeWorkspaceActivity(changed);
  visibility = "hidden";
  document.dispatchEvent(new Event("visibilitychange"));
  expect(workspaceIsActive()).toBe(false);
  window.dispatchEvent(new Event("focus"));
  expect(changed.mock.calls).toEqual([[false]]);
  vi.advanceTimersByTime(WORKSPACE_IDLE_MS * 3);
  visibility = "visible";
  document.dispatchEvent(new Event("visibilitychange"));
  expect(workspaceIsActive()).toBe(true);
  expect(changed.mock.calls).toEqual([[false], [true]]);
});
it("pointer movement and scrolling preserve active work without publishing every interaction", () => {
  const changed = vi.fn();
  unsubscribe = subscribeWorkspaceActivity(changed);
  for (const event of ["pointermove", "scroll", "pointerdown", "wheel"]) {
    vi.advanceTimersByTime(WORKSPACE_IDLE_MS - 1000);
    window.dispatchEvent(new Event(event));
    expect(workspaceIsActive()).toBe(true);
  }
  expect(changed).not.toHaveBeenCalled();
  vi.advanceTimersByTime(WORKSPACE_IDLE_MS);
  expect(changed.mock.calls).toEqual([[false]]);
  window.dispatchEvent(new Event("focus"));
  expect(workspaceIsActive()).toBe(true);
});
it("shares one inactivity deadline and removes listeners when the final consumer unmounts", () => {
  const first = vi.fn();
  const second = vi.fn();
  const stopFirst = subscribeWorkspaceActivity(first);
  unsubscribe = subscribeWorkspaceActivity(second);
  stopFirst();
  vi.advanceTimersByTime(WORKSPACE_IDLE_MS);
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledWith(false);
  unsubscribe();
  unsubscribe = undefined;
  window.dispatchEvent(new Event("focus"));
  expect(second).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});
