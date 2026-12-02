// The extension's manifest (docs/build/extension.md, Package). scripts/extension.mjs writes it.

/** The meeting sites, and nothing else. */
export const MEETING_SITES = [
  'https://meet.google.com/*',
  'https://teams.microsoft.com/*',
  'https://teams.live.com/*',
  'https://app.zoom.us/*',
  'https://*.zoom.us/wc/*',
  'https://app.slack.com/*',
];

/** Global shortcuts (desktop-apps.md, layer 3). Chrome allows suggested keys on four of them. */
export const SHORTCUTS: Record<string, [key: string | null, description: string]> = {
  'pad-1': ['Ctrl+Shift+1', 'Pad 1, or phrase 1 on the Phrases board'],
  'pad-2': ['Ctrl+Shift+2', 'Pad 2, or phrase 2 on the Phrases board'],
  'pad-3': ['Ctrl+Shift+3', 'Pad 3, or phrase 3 on the Phrases board'],
  'pad-4': ['Ctrl+Shift+4', 'Pad 4, or phrase 4 on the Phrases board'],
  bleep: [null, 'Bleep for 1 second'],
  stop: [null, 'Stop all sounds'],
  mute: [null, 'Mute or unmute'],
  category: [null, 'Next phrase category'],
  live: [null, 'Me only or Live to call'],
  pill: [null, 'Show or hide the floating Pill'],
};

export function manifest({ name, version, consoleUrl }: { name: string; version: string; consoleUrl: string }) {
  return {
    manifest_version: 3,
    name,
    version,
    description: `Adds ${name} Camera and ${name} Mic to browser meeting apps so you can use the ${name} console in calls.`,
    minimum_chrome_version: '116',
    icons: { 16: 'icons/icon-16.png', 32: 'icons/icon-32.png', 48: 'icons/icon-48.png', 128: 'icons/icon-128.png' },
    action: { default_title: name, default_popup: 'popup.html', default_icon: { 16: 'icons/icon-16.png', 32: 'icons/icon-32.png' } },
    background: { service_worker: 'sw.js', type: 'module' },
    host_permissions: MEETING_SITES,
    content_scripts: [
      { matches: MEETING_SITES, js: ['patch.js'], run_at: 'document_start', world: 'MAIN', all_frames: true, match_about_blank: true },
      { matches: MEETING_SITES, js: ['relay.js'], run_at: 'document_start', all_frames: true, match_about_blank: true },
      { matches: [`${consoleUrl}*`], exclude_matches: [`${consoleUrl}obs/*`], js: ['console.js'], run_at: 'document_start' },
    ],
    commands: Object.fromEntries(
      Object.entries(SHORTCUTS).map(([id, [key, description]]) => [id, { description, global: true, ...(key ? { suggested_key: { default: key } } : {}) }]),
    ),
  };
}
