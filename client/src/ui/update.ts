import type { UpdateCheck } from '../desktop';
import { html, setHtml, type SafeHtml } from './html';

export type UpdateView = { state: 'idle' | 'checking' | 'installing' | 'checkFailed' | 'installFailed' } | { state: 'loading'; percent: number } | UpdateCheck;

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
}

async function check() {
  show({ state: 'checking' });
  try {
    show(await window.spidiDesktop!.update!.check());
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

/** Show the update button in the credits (only the Windows app has the area for it). */
export function mountUpdate(el: HTMLElement | null) {
  area = el;
  if (el) show(current);
}
