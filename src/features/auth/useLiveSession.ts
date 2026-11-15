import { useEffect, useRef } from "react";
import { ApiError, SESSION_EXPIRED_EVENT } from "../../api/client";
import { setCampaignSaveOwner } from "../brochure/campaignDraftRecovery";
import { getSession, userSchema, type User } from "./auth.api";
import {
  subscribeWorkspaceActivity,
  workspaceIsActive,
} from "../../shared/workspace-activity";

const sessionKey = (user: User | null) =>
  user ? JSON.stringify(userSchema.parse(user)) : "null";

/** Refresh access without unmounting the workspace or repeating the initial login check. */
export function useLiveSession(
  user: User | null,
  onChange: (user: User | null) => void,
) {
  const current = useRef({ user, onChange });
  current.current = { user, onChange };
  useEffect(() => {
    setCampaignSaveOwner(user);
  }, [user?.id, user?.organizationId]);
  useEffect(() => {
    if (!user?.id) return;
    const controller = new AbortController();
    let pending = false;
    async function refresh() {
      if (pending || !workspaceIsActive()) return;
      pending = true;
      try {
        const result = await getSession(controller.signal);
        if (
          !controller.signal.aborted &&
          sessionKey(result.user) !== sessionKey(current.current.user)
        )
          current.current.onChange(result.user);
      } catch (error) {
        if (
          !controller.signal.aborted &&
          error instanceof ApiError &&
          error.status === 401
        )
          current.current.onChange(null);
        // A temporary connection failure must not discard an authenticated workspace.
      } finally {
        pending = false;
      }
    }
    const unsubscribeActivity = subscribeWorkspaceActivity((active) => {
      if (active) void refresh();
    });
    const timer = setInterval(() => void refresh(), 60_000);
    const expire = () => current.current.onChange(null);
    window.addEventListener(SESSION_EXPIRED_EVENT, expire);
    window.addEventListener("focus", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      window.removeEventListener(SESSION_EXPIRED_EVENT, expire);
      window.removeEventListener("focus", refresh);
      unsubscribeActivity();
    };
  }, [user?.id]);
}
