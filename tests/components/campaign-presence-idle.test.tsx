import React from "react";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CampaignActivityStatus } from "../../src/features/brochure/CampaignActivityStatus";
import { request } from "../../src/api/client";
vi.mock("../../src/api/client", () => ({
  request: vi.fn(),
  apiFetch: vi.fn().mockResolvedValue(new Response("{}")),
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.useRealTimers();
});
it("keeps the ten-second active heartbeat, pauses hidden and unattended tabs, and resumes immediately", async () => {
  vi.useFakeTimers();
  let visibility: DocumentVisibilityState = "visible";
  vi.spyOn(document, "visibilityState", "get").mockImplementation(
    () => visibility,
  );
  vi.mocked(request).mockResolvedValue({ participants: [] });
  render(
    <CampaignActivityStatus campaignId="campaign" mode="edit" pageLabel="1" />,
  );
  await act(async () => {});
  expect(request).toHaveBeenCalledTimes(1);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10_000);
  });
  expect(request).toHaveBeenCalledTimes(2);
  visibility = "hidden";
  fireEvent(document, new Event("visibilitychange"));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(600_000);
  });
  expect(request).toHaveBeenCalledTimes(2);
  visibility = "visible";
  await act(async () => {
    fireEvent(document, new Event("visibilitychange"));
  });
  expect(request).toHaveBeenCalledTimes(3);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(360_000);
  });
  const idleRequests = vi.mocked(request).mock.calls.length;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(600_000);
  });
  expect(request).toHaveBeenCalledTimes(idleRequests);
  await act(async () => {
    fireEvent.pointerMove(window);
  });
  expect(request).toHaveBeenCalledTimes(idleRequests + 1);
});
