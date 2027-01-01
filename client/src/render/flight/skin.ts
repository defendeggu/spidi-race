import { setSkinStyle } from '../../kit/skin';
import { lowGraphics } from '../quality';

/** Paintwork and windows of the Spidi Kit: low graphics has no reflections, and `applyShadows` decides about shadows. The models import them from here. */
setSkinStyle({ low: lowGraphics, plain: lowGraphics, picture: lowGraphics ? 1024 : 2048, shadows: false });

export * from '../../kit/skin';
