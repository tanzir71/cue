// Feature flags: what the landing page offers. Flip each one in the milestone that ships it
// (see docs/milestones.md).
export const site = {
  consoleReady: false, // M2
  phrasesReady: false, // M3
  micReady: false, // M4
  deskReady: false, // M5
  extensionReleased: false, // M6: the zip is on a GitHub release and /install/ explains it
  extensionReady: false, // M6, once the store listing is live
  storeUrl: '', // M6: the Chrome Web Store listing, once it exists
} as const;

export type SiteFlags = typeof site;
