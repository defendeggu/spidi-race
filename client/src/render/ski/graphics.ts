import { loadPrefs } from '../../ui/prefs';
import { lowGraphics } from '../quality';

/** Level of detail of the ski piste: as in Spidi Ski, 'high' only when chosen in the settings. */
export const graphics: 'low' | 'medium' | 'high' = lowGraphics ? 'low' : typeof window !== 'undefined' && loadPrefs().graphics === 'high' ? 'high' : 'medium';
