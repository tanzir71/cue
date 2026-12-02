// Feature flags: what the landing page offers. Flip each one in the milestone that ships it
// (see docs/milestones.md).
export const site = {
  consoleReady: false, // M2
  phrasesReady: false, // M3
  micReady: false, // M4
  deskReady: false, // M5
  extensionReady: false, // M6, once the store listing is live
} as const;

export type SiteFlags = typeof site;
