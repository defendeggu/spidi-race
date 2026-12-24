import { loadPrefs } from '../ui/prefs';

/**
 * Low graphics (the setting in the main menu; 'auto' = on phones and tablets): no antialiasing, a lower
 * resolution and none of the effects below. Everything else is 'high': sun shadows, reflections on the
 * paint, clouds, waves and swaying trees. Fixed when the page loads; a change of the setting reloads it.
 */
function isLow() {
  if (typeof window === 'undefined') return true;
  const level = loadPrefs().graphics;
  return level === 'low' || (level !== 'high' && (window.matchMedia?.('(pointer: coarse)').matches ?? false));
}

export const lowGraphics = isLow();

/** Seconds since the page was loaded, shared by all animated shaders (clouds, waves, wind). */
export const shaderTime = { value: 0 };
