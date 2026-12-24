import type { CarSpec, CarState } from '@spidi/shared';
import { input, type PlayerControls } from './input';

const panels = new WeakMap<HTMLElement, HTMLElement>();

/** Keep the launch key and cooldown visible in each local player's viewport, with the button of the device in use. */
export function updateRocketHud(root: HTMLElement, spec: CarSpec, state: CarState, controls: PlayerControls) {
  const { keymap, seat } = controls;
  if (seat === 0) input.touch?.setRocketEnabled(!!spec.rocket);
  let panel = panels.get(root);
  // hidden while the rocket is not available (towing the caravan)
  if (panel) panel.style.display = spec.rocket ? '' : 'none';
  if (!spec.rocket) return;
  if (!panel) {
    panel = document.createElement('div');
    panel.className = 'hud-rocket';
    panel.style.cssText = 'position:absolute;bottom:18px;left:50%;transform:translateX(-50%);padding:8px 12px;border-radius:8px;background:#101d2de0;color:#c5efff;white-space:nowrap;pointer-events:none';
    root.appendChild(panel);
    panels.set(root, panel);
  }
  const pad = input.padKind(seat);
  const key = pad ? (pad === 'playstation' ? '△' : 'Y') : seat === 0 && input.touch ? 'TOUCH' : keymap.rocket?.includes('KeyF') ? 'F' : 'Num 2 / Del';
  const cooldown = state.rocketCooldown ?? 0;
  // it fires in mid-air as well: after a ramp the panel says READY until it has been used
  panel.textContent = (state.rocketBurn ?? 0) > 0 ? 'ROCKET · THRUST'
    : state.airborne && cooldown > 0 ? 'ROCKET · 360° ROLL / LANDING'
      : cooldown > 0 ? `ROCKET · ${cooldown.toFixed(1)} s`
        : `ROCKET · ${key} · READY`;
}
