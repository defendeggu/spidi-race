import { app, ipcMain } from 'electron';
import { autoUpdater } from 'electron-updater';

/** Result of a check for the credits screen; the texts are made in the game (client/src/ui/update.ts). */
export type UpdateCheck = { state: 'latest' } | { state: 'available'; version: string } | { state: 'unsupported' };

/**
 * Update button of the credits screen. Nothing happens by itself: the game asks for a check, and only a
 * second click downloads and installs. electron-updater reads latest.yml of the newest GitHub release
 * and compares the SHA-512 of the installer with it before it runs.
 */
export function registerUpdater() {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;

  ipcMain.handle('spidi:update-check', async (): Promise<UpdateCheck> => {
    if (!app.isPackaged || process.platform !== 'win32') return { state: 'unsupported' };
    const r = await autoUpdater.checkForUpdates();
    return r?.isUpdateAvailable ? { state: 'available', version: r.updateInfo.version } : { state: 'latest' };
  });

  let running = false;
  ipcMain.handle('spidi:update-install', async (e) => {
    if (running) return;
    running = true;
    const progress = (p: { percent: number }) => {
      if (!e.sender.isDestroyed()) e.sender.send('spidi:update-progress', p.percent);
    };
    autoUpdater.on('download-progress', progress);
    try {
      await autoUpdater.downloadUpdate();
      // silent, into the same folder, and start the new version afterwards
      autoUpdater.quitAndInstall(true, true);
    } finally {
      running = false;
      autoUpdater.off('download-progress', progress);
    }
  });
}
