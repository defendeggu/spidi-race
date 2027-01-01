// Spidi Kit | update 1.0.0 | sha256 0022012bd0d0206362860aaee4ec1415768437f2d8dcf0030644119db877c887 | copy: change it in spidi-kit, or run "kit publish" afterwards
import { isNewer, type Release, type ReleaseRules } from './updateRules';

/** answer of /api/update (server/src/kit/updateServer.ts) */
interface ServerUpdate {
  current: string;
  canUpdate: boolean;
  status: { state: string; version: string; text: string } | null;
}

export interface UpdateBoxOptions {
  rules: ReleaseRules;
  /** version of this page */
  version: string;
  /** Windows app: loads and starts the installer, resolves to an error text or null */
  install?: ((onProgress: (share: number) => void) => Promise<string | null>) | null;
  /** version of the Android app, null elsewhere */
  android?: string | null;
  /** the page comes from the app itself, without a server behind it */
  bundled?: boolean;
  /** name of the systemd service of the helper, for the hint if it does not answer */
  helper: string;
}

const POLL_MS = 3000;
/** the helper on the host normally takes a request at once */
const HELPER_MS = 30_000;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Part = string | HTMLElement;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: object, ...parts: Part[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...parts);
  return e;
}
const text = (...parts: Part[]) => el('span', {}, ...parts);
const link = (href: string, label: string) => el('a', { href, target: '_blank', rel: 'noopener' }, label);

async function server(password?: string): Promise<ServerUpdate> {
  const res = await fetch('/api/update', password === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password }) });
  const body = (await res.json().catch(() => null)) as (ServerUpdate & { error?: unknown }) | null;
  if (!res.ok || !body) throw new Error(typeof body?.error === 'string' ? body.error : 'Der Server antwortet nicht.');
  return body;
}

/**
 * Update button of the credits: looks for a newer version at GitHub, but only after a click. What it can do then
 * depends on where the game runs: install (Windows), download the APK (Android) or ask the server (Docker).
 */
export function mountUpdate(box: HTMLElement, o: UpdateBoxOptions) {
  box.classList.add('update');
  box.setAttribute('aria-live', 'polite');

  function show(...parts: HTMLElement[]) {
    if (!box.isConnected) return;
    // the pressed button disappears: keep the focus here for gamepad and keyboard
    const focused = box.contains(document.activeElement);
    box.replaceChildren(...parts);
    if (focused) box.querySelector<HTMLElement>('button, input, a')?.focus();
  }
  function button(label: string, action: string, onClick: () => void, className = '') {
    const b = el('button', { type: 'button', className }, label);
    b.dataset.u = action;
    b.addEventListener('click', onClick);
    return b;
  }
  const search = (label = 'Nach Update suchen') => button(label, 'check', () => void check());
  const fail = (message: string) => show(el('span', { className: 'error' }, message), search('Nochmals versuchen'));
  const upToDate = (version: string) => show(text(`Version ${version} ist die neueste. ✔`));
  const releasePage = () => link(o.rules.page, 'Zum Release');

  async function newest(): Promise<Release> {
    const res = await fetch(o.rules.api, { cache: 'no-store', referrerPolicy: 'no-referrer', headers: { accept: 'application/vnd.github+json' } }).catch(() => null);
    if (!res) throw new Error('GitHub ist nicht erreichbar.');
    if (res.status === 403 || res.status === 429) throw new Error('GitHub nimmt gerade keine Anfragen mehr an. Bitte in einer Stunde nochmals versuchen.');
    const release = res.ok ? o.rules.parse(await res.json().catch(() => null)) : null;
    if (!release) throw new Error('Bei GitHub ist keine Version zu finden.');
    return release;
  }

  async function check() {
    show(text('Suche nach einer neuen Version …'));
    let release: Release;
    try {
      release = await newest();
    } catch (e) {
      return fail((e as Error).message);
    }
    if (o.install) return isNewer(release.version, o.version) ? offerInstaller(release, o.install) : upToDate(o.version);
    if (o.android && isNewer(release.version, o.android)) return offerApk(release, o.android);
    if (o.bundled) return upToDate(o.android ?? o.version);
    const now = await server().catch(() => null), current = now?.current ?? o.version;
    if (isNewer(release.version, current)) offerServer(release, current, now);
    else upToDate(current);
  }

  function offerInstaller({ version, files }: Release, install: NonNullable<UpdateBoxOptions['install']>) {
    if (!files.windows) return show(text(`Version ${version} ist da, aber noch ohne Installer. `, releasePage()));
    show(text(`Version ${version} ist da (installiert: ${o.version}).`), button('Jetzt installieren', 'install', async () => {
      const progress = (share: number) => show(text(share < 1
        ? `Lädt Version ${version} … ${Math.floor(share * 100)} %`
        : `Die App schliesst sich, installiert Version ${version} und startet danach neu.`));
      progress(0);
      const error = await install(progress).catch(() => 'Das Update ist fehlgeschlagen.');
      if (error) fail(error);
    }, 'go'));
  }

  function offerApk({ version, files }: Release, installed: string) {
    if (!files.android) return show(text(`Version ${version} ist da, aber noch ohne APK. `, releasePage()));
    show(text(`Version ${version} ist da (installiert: ${installed}). `, link(files.android.url, 'APK herunterladen'), ', danach die Datei öffnen und die Installation bestätigen.'));
  }

  function offerServer({ version }: Release, current: string, now: ServerUpdate | null) {
    const news = `Version ${version} ist da (auf dem Server: ${current}).`;
    if (!now?.canUpdate) return show(text(`${news} Aktualisieren kann, wer den Server betreibt. `, releasePage()));
    if (now.status?.state === 'waiting' || now.status?.state === 'running') return void follow(current);
    const password = el('input', { className: 'name', type: 'password', autocomplete: 'current-password', maxLength: 200, required: true });
    const form = el('form', { className: 'opts' }, el('label', {}, 'Passwort ', password), el('button', { className: 'go', type: 'submit' }, 'Server aktualisieren'));
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      show(text('Einen Moment …'));
      try {
        await server(password.value);
      } catch (err) {
        return fail((err as Error).message);
      }
      void follow(current);
    });
    show(text(news), form);
  }

  /** Watches the helper until the server answers with another version. */
  async function follow(before: string) {
    const start = performance.now();
    while (box.isConnected) {
      // no answer: the server is just being replaced
      const now = await server().catch(() => null);
      if (!box.isConnected) return;
      if (now && now.current !== before) {
        show(text(`Version ${now.current} läuft. Die Seite lädt neu …`));
        await pause(1500);
        location.reload();
        return;
      }
      const s = now?.status;
      if (s?.state === 'failed') return fail(`${s.text}.`);
      if (s?.state === 'done' || s?.state === 'ready') return show(text(`${s.text}. ✔`));
      const late = s?.state === 'waiting' && performance.now() - start > HELPER_MS;
      show(text(late ? `Der Helfer auf dem Server antwortet nicht. Läuft der Dienst ${o.helper}.path?` : `${s?.text || 'Der Server startet das Update'} …`));
      await pause(POLL_MS);
    }
  }

  show(search());
}
