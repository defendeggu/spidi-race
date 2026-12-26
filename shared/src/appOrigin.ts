/**
 * Origin of the page in the Android app: the app serves the game files itself under this name, which never
 * leaves the device (*.localhost). Game servers accept its WebSocket connections besides their own page's.
 */
export const APP_ORIGIN = 'http://spidi-race.localhost';

/** true when version a (1.2.3) is newer than b */
export function newer(a: string, b: string) {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}
