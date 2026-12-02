// Constants the extension's scripts share. Build-time values come from scripts/extension.mjs.
declare const __CONSOLE_URL__: string;

/** Marks window messages between a meeting page's patch (MAIN world) and the relay (isolated world). */
export const MEETING_TAG = 'cue-meeting';
/** The console the extension talks to, for example https://tanzir71.github.io/cue/app/. */
export const CONSOLE_URL: string = __CONSOLE_URL__;
/** Port names. */
export const PORT = { console: 'cue-console', meeting: 'cue-meeting', popup: 'cue-popup' } as const;
/** How long a meeting waits for a console tab the extension opened. */
export const CONSOLE_WAIT_MS = 10_000;
