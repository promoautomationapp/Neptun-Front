import { expect, it } from "vitest";
import type { Campaign } from "../../src/domain/models";
import { brochureEditingAccess } from "../../src/features/brochure/brochureEditingAccess";
import {
  campaignEditSignature,
  restoreCampaignEdit,
} from "../../src/features/brochure/campaignEditHistory";

const staff = { id: "staff-1", role: "staff" } as const;
const anotherEditor = { id: "staff-2", role: "staff" } as const;
const pm = { id: "pm-1", role: "pm" } as const;
const admin = { id: "admin-1", role: "admin" } as const;
const campaign: Campaign = { id: "campaign-1", name: "Monthly", products: [] };
const managed = { ...campaign, brochureWorkflowVersion: 1 } as const;
const locked = {
  ...managed,
  brochureEditLock: {
    ownerId: staff.id,
    ownerName: "Drilon",
    lockedAt: "2026-12-03T10:00:00Z",
  },
};

it("keeps old brochures editable and gives PMs preview access by default for future brochures", () => {
  expect(brochureEditingAccess(campaign, pm).canEdit).toBe(true);
  expect(brochureEditingAccess(managed, pm)).toMatchObject({
    canEdit: false,
    canLock: false,
  });
  expect(
    brochureEditingAccess(managed, { ...staff, reviewRole: "pm" }).canEdit,
  ).toBe(false);
  expect(
    brochureEditingAccess({ ...managed, pmCanEditBrochure: true }, pm).canEdit,
  ).toBe(true);
  expect(brochureEditingAccess(managed, admin).canChangePmAccess).toBe(true);
});

it("restricts editing to the staff lock owner and lets administrators release the lock", () => {
  expect(brochureEditingAccess(managed, staff)).toMatchObject({
    canEdit: true,
    canLock: true,
  });
  expect(brochureEditingAccess(locked, staff)).toMatchObject({
    canEdit: true,
    canLock: false,
    canUnlock: true,
  });
  expect(brochureEditingAccess(locked, anotherEditor)).toMatchObject({
    canEdit: false,
    canUnlock: false,
  });
  expect(brochureEditingAccess(locked, admin)).toMatchObject({
    canEdit: false,
    canUnlock: true,
  });
  expect(
    brochureEditingAccess({ ...locked, pmCanEditBrochure: true }, pm).canEdit,
  ).toBe(false);
});

it("keeps the server lock and PM policy through an undo without recording access changes as design edits", () => {
  const saved = { ...locked, pmCanEditBrochure: true };
  expect(campaignEditSignature(saved)).toBe(campaignEditSignature(managed));
  expect(restoreCampaignEdit(campaign, saved)).toMatchObject(saved);
});
