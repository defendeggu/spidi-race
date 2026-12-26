import { isAndroidApp, newerApk } from '../androidApp';
import type { UpdateCheck } from '../desktop';
import { html, setHtml, type SafeHtml } from './html';

export type UpdateView =
  | { state: 'idle' | 'checking' | 'installing' | 'checkFailed' | 'installFailed' | 'setup' | 'noHelper' }
  | { state: 'loading'; percent: number }
  /** Docker version: the update needs the password chosen when the helper was set up */
  | { state: 'password'; version: string; problem?: 'wrong' | 'locked' }
  /** Android app: the browser downloads the APK, Android asks before installing it */
  | { state: 'apk'; version: string; url: string }
  | UpdateCheck;

/** The update area of the credits for one state. */
export function updateView(v: UpdateView): SafeHtml {
  const text = (t: string) => html`<p class="hint">${t}</p>`;
  const check = html`<button data-u="check">Nach Update suchen</button>`;
  switch (v.state) {
    case 'idle': return check;
    case 'checking': return html`<button disabled>Suche…</button>`;
    case 'latest': return html`${check}${text('Du hast die neueste Version.')}`;
    case 'unsupported': return text('Updates gibt es nur in der installierten Windows-App.');
    case 'available': return html`<button class="go" data-u="install">Version ${v.version} installieren</button>
      ${text('Das Spiel lädt die neue Version und startet danach neu. Wer über diesen Rechner mitspielt, wird dabei getrennt.')}`;
    case 'apk': return html`<a class="button go" href="${v.url}" target="_blank" rel="noopener">Version ${v.version} herunterladen</a>
      ${text('Der Browser lädt die neue Version. Danach die Datei öffnen und die Installation bestätigen. Namen, Einstellungen und Rangliste bleiben erhalten.')}`;
    case 'password': return html`<form data-u="form" class="update">
        <input type="password" name="password" class="name" placeholder="Update-Passwort" aria-label="Update-Passwort" autocomplete="current-password" required />
        <button class="go">Version ${v.version} installieren</button></form>
      ${text(v.problem === 'wrong' ? 'Das Passwort stimmt nicht.'
        : v.problem === 'locked' ? 'Zu viele falsche Passwörter. Bitte in einer Viertelstunde nochmals versuchen.'
        : 'Der Server lädt die neue Version und startet danach neu. Alle, die gerade mitspielen, werden dabei getrennt.')}`;
    case 'setup': return text('Der Update-Knopf ist noch nicht eingerichtet: auf dem Server im Ordner von Spidi Race einmal scripts/docker-update.sh setup ausführen.');
    case 'noHelper': return html`${check}${text('Der Update-Helfer auf dem Server antwortet nicht. Auf dem Server nochmals scripts/docker-update.sh setup ausführen.')}`;
    case 'loading': return html`${text(`Lade die neue Version… ${Math.round(v.percent)} %`)}<div class="bar"><i style="width:${Math.round(v.percent)}%"></i></div>`;
    case 'installing': return text('Die neue Version wird installiert, das Spiel startet gleich neu…');
    case 'checkFailed': return html`${check}${text('GitHub ist nicht erreichbar. Besteht eine Internetverbindung?')}`;
    case 'installFailed': return html`${check}${text('Das Update hat nicht geklappt. Die bisherige Version bleibt installiert.')}`;
  }
}

/** a running download survives leaving and reopening the credits */
let current: UpdateView = { state: 'idle' };
let area: HTMLElement | null = null;

function show(v: UpdateView) {
  current = v;
  if (!area) return;
  setHtml(area, updateView(v));
  area.querySelector('[data-u=check]')?.addEventListener('click', check);
  area.querySelector('[data-u=install]')?.addEventListener('click', install);
  const form = area.querySelector<HTMLFormElement>('[data-u=form]');
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (v.state === 'password') void installDocker(v.version, String(new FormData(form).get('password')));
  });
}

async function check() {
  show({ state: 'checking' });
  try {
    show(window.spidiDesktop?.update ? await window.spidiDesktop.update.check() : isAndroidApp ? await checkApk() : await checkDocker());
  } catch {
    show({ state: 'checkFailed' });
  }
}

async function install() {
  show({ state: 'loading', percent: 0 });
  try {
    await window.spidiDesktop!.update!.install((percent) => show(percent >= 100 ? { state: 'installing' } : { state: 'loading', percent }));
    show({ state: 'installing' });
  } catch {
    show({ state: 'installFailed' });
  }
}

// ------------------------------------------------------------------ Docker version (server/src/update.ts)

interface DockerStatus { enabled: boolean; docker: boolean; version: string; pending: boolean; available?: string | null }

async function api<T>(query = '', init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/update${query}`, init);
  if (!res.ok) throw new Error(`update: ${res.status}`);
  return res.json() as Promise<T>;
}

async function checkApk(): Promise<UpdateView> {
  const apk = await newerApk(__APP_VERSION__);
  return apk ? { state: 'apk', ...apk } : { state: 'latest' };
}

async function checkDocker(): Promise<UpdateView> {
  const s = await api<DockerStatus>('?check');
  if (!s.enabled) return { state: 'setup' };
  return s.available ? { state: 'password', version: s.available } : { state: 'latest' };
}

/** how long the helper may take to notice the request, and to have the new version running (s) */
const NOTICE = 30, FINISH = 360;

async function installDocker(version: string, password: string) {
  show({ state: 'installing' });
  try {
    const before = (await api<DockerStatus>()).version;
    const { result } = await api<{ result: string }>('', { method: 'POST', body: JSON.stringify({ password }) });
    if (result === 'wrong' || result === 'locked') return show({ state: 'password', version, problem: result });
    if (result !== 'started') return show(result === 'latest' ? { state: 'latest' } : { state: 'setup' });
    for (let t = 0; t < FINISH; t += 3) {
      await new Promise((r) => setTimeout(r, 3000));
      // no answer while the server restarts
      const s = await api<DockerStatus>().catch(() => null);
      if (s && s.version !== before) return location.reload();
      if (s?.pending && t >= NOTICE) return show({ state: 'noHelper' });
    }
    show({ state: 'installFailed' });
  } catch {
    show({ state: 'installFailed' });
  }
}

/** Show the update button in the credits: in the Windows app, the Android app and the Docker version. */
export async function mountUpdate(el: HTMLElement | null) {
  area = el;
  if (!el) return;
  if (!window.spidiDesktop?.update && !isAndroidApp) {
    const s = await api<DockerStatus>().catch(() => null);
    if (!s?.docker || area !== el) return;
    if (!s.enabled) return show({ state: 'setup' });
    if (current.state === 'setup') current = { state: 'idle' };
  }
  show(current);
}
