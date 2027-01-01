/** Set by the Windows app (Electron preload): the address other players in the home network open, and its updates. */
declare global {
  interface Window {
    spidiDesktop?: { lanHost: string | null; update(onProgress: (share: number) => void): Promise<string | null> };
  }
}

/** Address of this server for other players: in the Windows app its LAN address, otherwise the page's host. */
export function shareHost() {
  return window.spidiDesktop?.lanHost ?? location.host;
}

/** Windows app: loads and starts the installer of the newest version, resolves to an error text or null; null in the browser. */
export const desktopUpdate = () => window.spidiDesktop?.update ?? null;
