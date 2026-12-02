// Feature flags: what the landing page offers. Flip each one in the milestone that ships it
// (see docs/milestones.md).
export const site = {
  consoleReady: true, // M2
  phrasesReady: true, // M3
  micReady: true, // M4
  deskReady: true, // M5
  extensionReleased: true, // M6: the zip is on a GitHub release and /install/ explains it
  extensionRelease: 'm6', // M6: the GitHub release (tag) the install page links to
  extensionReady: false, // M6, once the store listing is live
  storeUrl: '', // M6: the Chrome Web Store listing, once it exists
} as const;

export type SiteFlags = typeof site;
