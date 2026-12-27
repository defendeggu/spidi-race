import { loadPrefs } from '../ui/prefs';

const level = typeof window === 'undefined' ? 'low' : loadPrefs().graphics;

/**
 * Low graphics (the setting in the main menu; 'auto' = on phones and tablets): no antialiasing, a lower
 * resolution and none of the effects below. Everything else is 'high': reflections on the paint, clouds,
 * waves and swaying trees. Fixed when the page loads; a change of the setting reloads it.
 */
export const lowGraphics = level === 'low' || (level !== 'high' && (window.matchMedia?.('(pointer: coarse)').matches ?? false));

/**
 * Sharp shadows around the player that move with cars and people. The fixed shadows of trees and houses are
 * there at every level; only the setting 'low' goes without the moving ones (phones on 'auto' have them).
 */
export const movingShadows = level !== 'low';

/** Seconds since the page was loaded, shared by all animated shaders (clouds, waves, wind). */
export const shaderTime = { value: 0 };
