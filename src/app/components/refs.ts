import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Ref, RefKind } from '../data/refs';
import { injectLang, injectText } from '../i18n';

const ES = {
  heading: 'Referencias',
  kinds: { lecture: 'Teórica', lab: 'Práctica', code: 'Código', paper: 'Paper', book: 'Libro', docs: 'Docs' } as Record<RefKind, string>,
  chapter: (c: string) => `capítulo "${c}"`,
  free: 'se puede leer gratis',
  inSpanish: 'en castellano',
  newTab: '(se abre en otra pestaña)',
};

const EN: typeof ES = {
  heading: 'References',
  kinds: { lecture: 'Lecture', lab: 'Lab', code: 'Code', paper: 'Paper', book: 'Book', docs: 'Docs' },
  chapter: (c) => `chapter "${c}"`,
  free: 'free to read',
  inSpanish: 'in Spanish',
  newTab: '(opens in a new tab)',
};

/**
 * Bibliografía al pie de un tema: material de la cátedra, código de ejemplo, papers, libros
 * y documentación. Va al final, no en el medio del texto, para no sacar al lector del tema.
 */
@Component({
  selector: 'app-refs',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="refs" [attr.aria-label]="t().heading">
      <h3>{{ t().heading }}</h3>
      <ul>
        @for (r of refs(); track r.url) {
          <li>
            <span class="kind" [class.course]="r.kind === 'lecture' || r.kind === 'lab'">{{ t().kinds[r.kind] }}</span>
            <div>
              <a [href]="r.url" target="_blank" rel="noopener">{{ r.title }}<span class="ext" aria-hidden="true">↗</span><span class="sr">{{ t().newTab }}</span></a>
              <div class="meta">
                {{ r.by }}
                @if (r.chapter) { · {{ t().chapter(r.chapter) }} }
                @if (r.free) { · <span class="tag">{{ t().free }}</span> }
                @if (r.lang && r.lang !== lang()) { · <span class="tag">{{ t().inSpanish }}</span> }
              </div>
            </div>
          </li>
        }
      </ul>
    </section>
  `,
  styles: `
    .refs { margin-top: 20px; padding-top: 14px; border-top: 1px dashed var(--border); }
    h3 {
      margin: 0 0 10px;
      font-size: 0.75rem;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--text-dim);
    }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
    li { display: grid; grid-template-columns: 72px 1fr; gap: 10px; align-items: baseline; }
    .kind {
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      text-align: center;
      color: var(--text-dim);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 1px 4px;
    }
    .kind.course { color: var(--c, var(--accent)); border-color: color-mix(in srgb, var(--c, var(--accent)) 45%, transparent); }
    a { color: var(--text); font-weight: 600; font-size: 0.92rem; text-decoration: none; overflow-wrap: anywhere; }
    a:hover { color: var(--c, var(--accent)); text-decoration: underline; }
    .ext { margin-left: 4px; font-size: 0.8em; color: var(--text-dim); }
    .meta { margin-top: 2px; font-size: 0.8rem; color: var(--text-dim); overflow-wrap: anywhere; }
    .tag { color: var(--green); }
    .sr {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
  `,
})
export class Refs {
  readonly refs = input.required<Ref[]>();
  readonly t = injectText(ES, EN);
  readonly lang = injectLang();
}
