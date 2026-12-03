import type { Campaign } from "../../domain/models";
import type { User } from "../auth/auth.api";

export const brochureAccessFields = [
  "brochureWorkflowVersion",
  "pmCanEditBrochure",
  "brochureEditLock",
] as const;

export type BrochureEditingAccess = Pick<
  Campaign,
  (typeof brochureAccessFields)[number]
>;
type BrochureEditorUser = Pick<User, "id" | "role" | "reviewRole">;

export function isBrochurePm(user: BrochureEditorUser) {
  return (
    user.role === "pm" || (user.role === "staff" && user.reviewRole === "pm")
  );
}

export function brochureEditingAccess(
  campaign: BrochureEditingAccess,
  user: BrochureEditorUser,
) {
  const managed = campaign.brochureWorkflowVersion === 1;
  const isAdmin = user.role === "admin" || user.role === "superadmin";
  const isPm = isBrochurePm(user);
  const lock = managed ? campaign.brochureEditLock : undefined;
  const ownsLock = lock?.ownerId === user.id;
  return {
    lock,
    ownsLock,
    canEdit:
      !managed ||
      ((!isPm || campaign.pmCanEditBrochure === true) && (!lock || ownsLock)),
    canLock: managed && !lock && !isPm && (isAdmin || user.role === "staff"),
    canUnlock: Boolean(lock && (ownsLock || isAdmin)),
    canChangePmAccess: managed && isAdmin,
  };
}

export function withBrochureEditingAccess(
  campaign: Campaign,
  access: BrochureEditingAccess,
): Campaign {
  const next = { ...campaign };
  for (const field of brochureAccessFields) {
    // Keep optional server-owned fields out of legacy records and unlocked brochures.
    if (access[field] === undefined) delete next[field];
    else Object.assign(next, { [field]: access[field] });
  }
  return next;
}
