// Feature flags: what the landing page offers. Flip each one in the milestone that ships it
// (see docs/milestones.md).
export const site = {
  consoleReady: true, // M2
  phrasesReady: true, // M3
  micReady: true, // M4
  deskReady: true, // M5
  extensionReleased: true, // M6: the zip is on a GitHub release and /install/ explains it
  extensionRelease: 'm6', // M6: the GitHub release (tag) the install page links to
  extensionVersion: '0.6.0', // M6: the zip's version on that release (cue-extension-<version>.zip)
  extensionReady: false, // M6, once the store listing is live
  desktopReleased: true, // M7: Cue for Windows is on a GitHub release and /download/ explains it
  desktopRelease: 'm7', // M7: the GitHub release (tag) the download page links to
  storeUrl: '', // M6: the Chrome Web Store listing, once it exists
} as const;

export type SiteFlags = typeof site;
