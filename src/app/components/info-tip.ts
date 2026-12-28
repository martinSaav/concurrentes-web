import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  ViewEncapsulation,
  afterNextRender,
  computed,
  inject,
  isDevMode,
  signal,
} from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationStart, Router } from '@angular/router';
import { SECTIONS } from '../data/content';
import type { TermId } from '../data/glossary';
import type { RustItem, RustKind, resolveRustItem } from '../data/rust-items';
import { I18n, injectText } from '../i18n';

const ES = {
  kinds: {
    module: 'módulo',
    struct: 'struct',
    type: 'alias de tipo',
    enum: 'enum',
    trait: 'trait',
    fn: 'función',
    method: 'método',
    macro: 'macro',
    keyword: 'palabra clave',
    primitive: 'tipo primitivo',
    crate: 'crate',
    attribute: 'atributo',
    pattern: 'patrón',
    lifetime: 'lifetime',
  } as Record<RustKind, string>,
  concept: 'concepto',
  docs: 'Documentación oficial',
  more: 'Para leer más',
  topic: 'Lo explica el tema',
  newTab: '(se abre en otra pestaña)',
};
const EN: typeof ES = {
  kinds: {
    module: 'module',
    struct: 'struct',
    type: 'type alias',
    enum: 'enum',
    trait: 'trait',
    fn: 'function',
    method: 'method',
    macro: 'macro',
    keyword: 'keyword',
    primitive: 'primitive type',
    crate: 'crate',
    attribute: 'attribute',
    pattern: 'pattern',
    lifetime: 'lifetime',
  },
  concept: 'concept',
  docs: 'Official documentation',
  more: 'Further reading',
  topic: 'Explained in',
  newTab: '(opens in a new tab)',
};

/** dónde un <code> no es un ítem para explicar: bloques de código y controles que ya hacen algo al tocarlos */
const SKIP_CODE = 'pre, .rust, a, button, label, summary, .rtip';
/** dónde no se buscan términos del glosario dentro del texto de un tema */
const SKIP_TEXT = 'code, pre, .rust, a, button, label, summary, .gl, h1, h2, h3, h4, h5, h6, svg';
const ANCHOR = 'code.rs, .gl';
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]';
const OPEN_DELAY = 120;
const CLOSE_DELAY = 200;
const GAP = 6;
const MARGIN = 8;

type Glossary = typeof import('../data/glossary');
/** `inHome`: el término se abrió dentro del tema que lo explica (sin link a ese mismo tema) */
type Shown = { kind: 'rust'; item: RustItem } | { kind: 'term'; id: TermId; inHome: boolean };
interface TopicRef {
  slug: string;
  idx: number;
}
interface Link {
  label: string;
  sub: string;
  href: string;
  /** link a un tema del sitio (navega sin recargar); si no, es externo */
  topic?: TopicRef;
}
interface View {
  badge: string;
  title: string;
  /** el título es una ruta de Rust (va en <code> y se parte en los `::`) */
  path: boolean;
  html: string;
  links: Link[];
}
interface Place {
  left: number;
  width: number;
  top: number | null;
  bottom: number | null;
  maxHeight: number;
}

/**
 * Alcances de un <code>, del más específico al más general: el widget que lo contiene
 * (`condvar` por app-condvar-detail) y la sección (data-scope de la página).
 */
function scopesOf(el: Element): string[] {
  const out: string[] = [];
  for (let n: Element | null = el; n; n = n.parentElement) {
    const m = /^APP-(.+)-DETAIL$/.exec(n.tagName);
    if (m) out.push(m[1].toLowerCase());
    const s = n.getAttribute('data-scope');
    if (s) out.push(s);
  }
  return out;
}

/** sección (data-scope) y número de tema (article#tN) donde está un elemento */
function placeOf(el: Element): { slug: string; idx: number } {
  return {
    slug: el.closest('[data-scope]')?.getAttribute('data-scope') ?? '',
    idx: Number(/^t(\d+)$/.exec(el.closest('article')?.id ?? '')?.[1] ?? -1),
  };
}

function host(url: string): string {
  return new URL(url).host;
}

/**
 * Ventanita con explicaciones de dos cosas del contenido:
 * - los ítems de Rust que aparecen como <code> (clase `rs`): qué son y el link a la documentación oficial;
 * - los conceptos del glosario en el texto de los temas (envueltos en `.gl`, la primera
 *   aparición en cada tema y en cada respuesta plegada): la definición y el tema que los
 *   explica o una referencia.
 * Marca todo a medida que se renderiza. Se abre al pasar el mouse, al enfocar con el teclado
 * o al tocar; pasar el mouse la abre de paso, y un clic, un tap o Enter la dejan fija.
 */
@Component({
  selector: 'app-info-tip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    @if (view(); as v) {
      <div
        id="info-tip"
        class="rtip"
        role="dialog"
        [attr.aria-label]="v.title"
        [style.left.px]="place().left"
        [style.width.px]="place().width"
        [style.top.px]="place().top"
        [style.bottom.px]="place().bottom"
        [style.max-height.px]="place().maxHeight"
        (pointerenter)="cancelClose()"
        (pointerleave)="leave($event)"
        (keydown)="tipKey($event)"
      >
        <div class="rt-head">
          <span class="rt-kind">{{ v.badge }}</span>
          @if (v.path) {
            <code class="rt-path">@for (seg of segments(v.title); track $index) {{{ seg }}<wbr />}</code>
          } @else {
            <strong class="rt-term">{{ v.title }}</strong>
          }
        </div>
        <p class="rt-desc" [innerHTML]="v.html"></p>
        @for (l of v.links; track l.href) {
          @if (l.topic; as to) {
            <a class="rt-link" [href]="l.href" (click)="goTo($event, to)">
              {{ l.label }} <span class="rt-sub">{{ l.sub }} →</span>
            </a>
          } @else {
            <a class="rt-link" [href]="l.href" target="_blank" rel="noopener">
              {{ l.label }} <span class="rt-sub">{{ l.sub }} ↗</span>
              <span class="rt-sr">{{ t().newTab }}</span>
            </a>
          }
        }
      </div>
    }
  `,
  styles: `
    code.rs {
      cursor: help;
      text-decoration: underline dotted rgba(126, 231, 135, 0.55);
      text-underline-offset: 3px;
      transition: border-color 0.12s, background-color 0.12s;
    }
    code.rs:hover,
    code.rs[aria-expanded='true'] {
      border-color: rgba(126, 231, 135, 0.6);
      background: #0f1d16;
    }
    .gl {
      cursor: help;
      border-radius: 3px;
      text-decoration: underline dotted color-mix(in srgb, currentColor 50%, transparent);
      text-decoration-thickness: 1px;
      text-underline-offset: 3px;
      transition: background-color 0.12s, text-decoration-color 0.12s;
    }
    .gl:hover,
    .gl[aria-expanded='true'] {
      background: rgba(255, 255, 255, 0.06);
      text-decoration-color: var(--accent);
    }
    code.rs:focus-visible,
    .gl:focus-visible {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }

    .rtip {
      position: fixed;
      z-index: 150;
      box-sizing: border-box;
      overflow-y: auto;
      padding: 10px 12px 11px;
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 10px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
      color: var(--text);
      font-size: 0.86rem;
      line-height: 1.5;
      animation: rtip-in 0.12s ease-out;
    }
    .rtip code {
      padding: 0 4px;
      white-space: normal;
      overflow-wrap: anywhere;
    }
    .rt-head {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 6px 8px;
      margin-bottom: 6px;
    }
    .rt-kind {
      flex: none;
      padding: 1px 7px;
      border: 1px solid var(--border);
      border-radius: 999px;
      color: var(--text-dim);
      font-size: 0.64rem;
      font-weight: 700;
      letter-spacing: 1px;
      text-transform: uppercase;
    }
    .rt-path {
      font-size: 0.8rem;
    }
    .rt-term {
      font-size: 0.95rem;
    }
    .rt-desc {
      margin: 0 0 8px;
    }
    .rt-link {
      display: block;
      color: var(--blue);
      font-weight: 600;
    }
    .rt-link + .rt-link {
      margin-top: 3px;
    }
    .rt-link:hover {
      text-decoration: underline;
    }
    .rt-sub {
      color: var(--text-dim);
      font-size: 0.76rem;
      font-weight: 400;
    }
    .rt-sr {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }
    @keyframes rtip-in {
      from {
        opacity: 0;
        transform: translateY(2px);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .rtip {
        animation: none;
      }
    }
  `,
})
export class InfoTip {
  private readonly doc = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);

  readonly t = injectText(ES, EN);
  readonly shown = signal<Shown | null>(null);
  readonly place = signal<Place>({ left: 0, width: 0, top: null, bottom: null, maxHeight: 0 });

  readonly view = computed<View | null>(() => {
    const s = this.shown();
    if (!s) return null;
    const t = this.t();
    const en = this.i18n.lang() === 'en';
    if (s.kind === 'rust') {
      const it = s.item;
      return {
        badge: t.kinds[it.kind],
        title: it.path,
        path: true,
        html: en ? it.en : it.es,
        links: [{ label: t.docs, sub: host(it.url), href: it.url }],
      };
    }
    const term = this.glossary!.TERMS[s.id];
    const text = en ? term.en : term.es;
    const links: Link[] = [];
    const home = this.topicOf(s.id);
    if (home && !s.inHome) {
      const title = this.i18n.sections().find((x) => x.slug === home.slug)?.topics[home.idx]?.title ?? '';
      links.push({ label: t.topic, sub: title, href: `/s/${home.slug}#t${home.idx}`, topic: home });
    }
    const url = (!en && term.urlEs) || term.url;
    if (url) links.push({ label: t.more, sub: host(url), href: url });
    return { badge: t.concept, title: text.term, path: false, html: text.def, links };
  });

  /** el elemento al que corresponde la ventanita abierta */
  private anchor: HTMLElement | null = null;
  /** abierta con clic, tap o Enter: no se cierra al sacar el mouse */
  private pinned = false;
  /** para enfocar el elemento al cerrar sin que el foco la vuelva a abrir */
  private muted = false;
  private openTimer = 0;
  private closeTimer = 0;
  private frame = 0;
  /** los catálogos van en chunks aparte: hasta que llegan no se marca nada */
  private resolve: typeof resolveRustItem = () => null;
  private glossary: Glossary | null = null;
  private readonly homes = new Map<TermId, TopicRef | null>();
  private readonly pending = new Set<Element>();

  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationStart) this.close();
    });

    afterNextRender(async () => {
      const [rust, glossary] = await Promise.all([import('../data/rust-items'), import('../data/glossary')]);
      this.resolve = rust.resolveRustItem;
      this.glossary = glossary;

      const root = this.doc.querySelector('main') ?? this.doc.body;
      root.querySelectorAll('code').forEach((c) => this.mark(c));
      root.querySelectorAll('.topic-body').forEach((b) => this.scan(b));

      const reposition = () => {
        if (!this.anchor) return;
        cancelAnimationFrame(this.frame);
        this.frame = requestAnimationFrame(() => this.position());
      };

      // el contenido se renderiza de a partes (@defer, innerHTML, cambio de idioma): marcar lo que va apareciendo
      const observer = new MutationObserver((records) => {
        for (const r of records) {
          if (r.type === 'characterData') {
            const c = r.target.parentElement?.closest('code');
            if (c) this.mark(c);
            continue;
          }
          r.addedNodes.forEach((n) => {
            if (n instanceof Element) {
              if (n instanceof HTMLElement && n.tagName === 'CODE') this.mark(n);
              n.querySelectorAll('code').forEach((c) => this.mark(c));
              n.querySelectorAll('.topic-body').forEach((b) => this.queueScan(b));
            } else {
              const c = n.parentElement?.closest('code');
              if (c) this.mark(c);
            }
            this.queueScan(n.parentElement?.closest('.topic-body') ?? null);
          });
        }
        // lo que se renderiza arriba (un widget que entra en pantalla) corre el ancla de lugar
        if (this.anchor && !this.anchor.isConnected) this.close();
        else reposition();
      });
      observer.observe(root, { childList: true, subtree: true, characterData: true });
      const resized = new ResizeObserver(reposition);
      resized.observe(root);

      const on = <K extends keyof DocumentEventMap>(
        type: K,
        fn: (e: DocumentEventMap[K]) => void,
        opts?: AddEventListenerOptions,
      ) => {
        this.doc.addEventListener(type, fn, opts);
        return () => this.doc.removeEventListener(type, fn, opts);
      };
      const off = [
        on('pointerover', (e) => this.over(e)),
        on('pointerout', (e) => this.out(e)),
        on('pointerdown', (e) => this.down(e), { capture: true }),
        on('click', (e) => this.click(e)),
        on('keydown', (e) => this.key(e)),
        on('focusin', (e) => this.focusIn(e)),
        on('focusout', (e) => this.focusOut(e)),
        // también los scrolls internos (logs de los widgets): la ventanita sigue a su ancla
        on('scroll', reposition, { capture: true, passive: true }),
      ];
      const win = this.doc.defaultView;
      win?.addEventListener('resize', reposition);

      this.destroyRef.onDestroy(() => {
        observer.disconnect();
        resized.disconnect();
        off.forEach((f) => f());
        win?.removeEventListener('resize', reposition);
        this.clearTimers();
        cancelAnimationFrame(this.frame);
      });
    });
  }

  /** la ruta partida después de cada `::`, para que en pantallas angostas corte ahí y no a mitad de un nombre */
  segments(path: string): string[] {
    return path.split(/(?<=::)/);
  }

  cancelClose(): void {
    clearTimeout(this.closeTimer);
  }

  leave(e: PointerEvent): void {
    if (e.pointerType === 'touch') return;
    const to = e.relatedTarget as Node | null;
    if (to && this.anchor?.contains(to)) return;
    this.scheduleClose();
  }

  tipKey(e: KeyboardEvent): void {
    const a = this.anchor;
    if (!a || e.key !== 'Tab') return;
    // entre los links de la ventanita, Tab hace lo de siempre
    const links = Array.from((e.currentTarget as Element).querySelectorAll('a'));
    const at = links.findIndex((l) => l === this.doc.activeElement);
    if (e.shiftKey ? at > 0 : at < links.length - 1) return;
    // la ventanita está al final de la página: al salir, Tab vuelve al ancla y sigue desde ahí
    e.preventDefault();
    this.close(true);
    if (!e.shiftKey) this.focusAfter(a);
  }

  /** link a un tema: navegar sin recargar */
  goTo(e: MouseEvent, to: TopicRef): void {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    this.close();
    void this.router.navigate(['/s', to.slug], { fragment: 't' + to.idx });
  }

  private itemFor(code: Element): RustItem | null {
    return code.closest(SKIP_CODE) ? null : this.resolve(code.textContent ?? '', scopesOf(code));
  }

  private shownFor(a: HTMLElement): Shown | null {
    if (a.classList.contains('gl')) {
      const id = a.dataset['term'];
      if (!this.glossary || !id || !(id in this.glossary.TERMS)) return null;
      const home = this.topicOf(id as TermId);
      const at = placeOf(a);
      return { kind: 'term', id: id as TermId, inHome: !!home && home.slug === at.slug && home.idx === at.idx };
    }
    const item = this.itemFor(a);
    return item ? { kind: 'rust', item } : null;
  }

  /** el tema que explica un término (por el comienzo de su título en castellano), o null */
  private topicOf(id: TermId): TopicRef | null {
    if (this.homes.has(id)) return this.homes.get(id)!;
    const want = this.glossary?.TERMS[id].topic;
    let ref: TopicRef | null = null;
    if (want) {
      const sec = SECTIONS.find((s) => s.slug === want.slug);
      const idx = sec?.topics.findIndex((t) => t.title.startsWith(want.title)) ?? -1;
      if (idx >= 0) ref = { slug: want.slug, idx };
      else if (isDevMode()) console.warn(`glosario: no encuentro el tema de "${id}"`, want);
    }
    this.homes.set(id, ref);
    return ref;
  }

  /** marca (o desmarca) un <code> según sea o no un ítem de Rust conocido */
  private mark(code: HTMLElement): void {
    const is = this.itemFor(code) !== null;
    if (is === code.classList.contains('rs')) return;
    if (is) {
      code.classList.add('rs');
      this.makeAnchor(code);
    } else {
      if (code === this.anchor) this.close();
      code.classList.remove('rs');
      code.removeAttribute('tabindex');
      code.removeAttribute('role');
      code.removeAttribute('aria-expanded');
    }
  }

  private makeAnchor(el: HTMLElement): void {
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.setAttribute('aria-expanded', 'false');
  }

  private queueScan(body: Element | null): void {
    if (!body) return;
    if (!this.pending.size) {
      queueMicrotask(() => {
        const bodies = [...this.pending];
        this.pending.clear();
        bodies.forEach((b) => b.isConnected && this.scan(b));
      });
    }
    this.pending.add(body);
  }

  /**
   * Envuelve en `.gl` la primera aparición de cada término del glosario en el texto de un
   * tema, salvo en el tema que lo explica (a menos que tenga `markHome`) o si el tema lo
   * define en una tabla `.defs`. Lo plegado se abre o no, y por su cuenta: cada <details>
   * lleva sus propias marcas, aparte de las del texto que se ve.
   * Volver a escanear no cambia nada: lo ya marcado cuenta.
   */
  private scan(body: Element): void {
    const g = this.glossary;
    if (!g) return;
    const { re, idOf } = g.termMatcher(this.i18n.lang());
    const { slug, idx } = placeOf(body);
    const marked = new Map<Element, Set<string>>();
    const markedIn = (el: Element): Set<string> => {
      const part = el.closest('details') ?? body;
      const ids = marked.get(part) ?? new Set();
      marked.set(part, ids);
      return ids;
    };
    for (const e of body.querySelectorAll<HTMLElement>('.gl')) markedIn(e).add(e.dataset['term']!);
    const defined = new Set<string>();
    // una tabla de definiciones (table.defs) explica los términos de su primera columna: en
    // este tema esos términos ya están definidos y no llevan ventanita en ningún lado
    for (const cell of body.querySelectorAll('table.defs tr > td:first-child')) {
      const s = cell.textContent ?? '';
      re.lastIndex = 0;
      for (let m = re.exec(s); m; m = re.exec(s)) {
        const id = idOf(m[1]);
        if (id) defined.add(id);
      }
    }

    const walker = this.doc.createTreeWalker(body, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (n.parentElement?.closest(SKIP_TEXT) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    const texts: Text[] = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) texts.push(n as Text);

    for (const node of texts) {
      const s = node.data;
      const done = markedIn(node.parentElement!);
      const cuts: [number, number, TermId][] = [];
      re.lastIndex = 0;
      for (let m = re.exec(s); m; m = re.exec(s)) {
        const id = idOf(m[1]);
        if (!id || defined.has(id) || done.has(id)) continue;
        const term = g.TERMS[id];
        if (term.sections && !term.sections.includes(slug)) continue;
        const home = this.topicOf(id);
        if (home && !term.markHome && home.slug === slug && home.idx === idx) continue;
        done.add(id);
        cuts.push([m.index, m.index + m[0].length, id]);
      }
      if (!cuts.length) continue;
      const frag = this.doc.createDocumentFragment();
      let at = 0;
      for (const [from, to, id] of cuts) {
        if (from > at) frag.append(s.slice(at, from));
        const span = this.doc.createElement('span');
        span.className = 'gl';
        span.dataset['term'] = id;
        span.textContent = s.slice(from, to);
        this.makeAnchor(span);
        frag.append(span);
        at = to;
      }
      if (at < s.length) frag.append(s.slice(at));
      node.replaceWith(frag);
    }
  }

  private anchorOf(target: EventTarget | null): HTMLElement | null {
    return target instanceof Element ? target.closest<HTMLElement>(ANCHOR) : null;
  }

  private inTip(target: EventTarget | null): boolean {
    return target instanceof Element && target.closest('#info-tip') !== null;
  }

  private over(e: PointerEvent): void {
    if (e.pointerType === 'touch') return;
    const a = this.anchorOf(e.target);
    if (!a) return;
    this.cancelClose();
    // una fija no se reemplaza al pasar por otro ancla: para eso, clic en el otro
    if (a === this.anchor || this.pinned) return;
    clearTimeout(this.openTimer);
    this.openTimer = window.setTimeout(() => this.open(a, false), OPEN_DELAY);
  }

  private out(e: PointerEvent): void {
    if (e.pointerType === 'touch') return;
    const a = this.anchorOf(e.target);
    if (!a || a.contains(e.relatedTarget as Node | null)) return;
    clearTimeout(this.openTimer);
    if (a === this.anchor && !this.inTip(e.relatedTarget)) this.scheduleClose();
  }

  private down(e: PointerEvent): void {
    if (!this.anchor || this.anchor.contains(e.target as Node) || this.inTip(e.target)) return;
    this.close();
  }

  private click(e: MouseEvent): void {
    const a = this.anchorOf(e.target);
    if (!a) return;
    if (a === this.anchor && this.pinned) this.close();
    else this.open(a, true);
  }

  private key(e: KeyboardEvent): void {
    if (e.key === 'Escape' && this.anchor) {
      const back = this.anchor === this.doc.activeElement || this.inTip(this.doc.activeElement);
      this.close(back);
      return;
    }
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const a = this.anchorOf(e.target);
    if (!a || e.target !== a) return;
    e.preventDefault();
    if (a === this.anchor && this.pinned) {
      this.close();
    } else {
      this.open(a, true);
      this.focusLink();
    }
  }

  private focusIn(e: FocusEvent): void {
    if (this.muted) return;
    const a = this.anchorOf(e.target);
    if (!a || a === this.anchor) return;
    this.clearTimers();
    this.open(a, false);
    // el foco puede llegar antes de que el navegador traiga el término a la pantalla, y ahí no hay
    // dónde ponerla: probar de nuevo cuando ya se movió
    if (!this.anchor) {
      requestAnimationFrame(() => {
        if (!this.anchor && this.doc.activeElement === a) this.open(a, false);
      });
    }
  }

  private focusOut(e: FocusEvent): void {
    // al pasar a la pestaña de la documentación la ventana pierde el foco: no cerrar por eso
    if (!this.anchor || !this.doc.hasFocus()) return;
    const from = e.target as Node;
    if (from !== this.anchor && !this.inTip(from)) return;
    const to = e.relatedTarget as Node | null;
    if (to && (this.anchor.contains(to) || this.inTip(to))) return;
    // el foco también se pierde cuando el paso de una animación reemplaza el texto del ancla: eso
    // pasa en medio de un render, donde no se pueden escribir signals, así que se cierra después
    const a = this.anchor;
    queueMicrotask(() => {
      if (this.anchor === a) this.close();
    });
  }

  private open(a: HTMLElement, pinned: boolean): void {
    const shown = this.shownFor(a);
    if (!shown) return;
    this.clearTimers();
    if (this.anchor && this.anchor !== a) this.expand(this.anchor, false);
    this.anchor = a;
    this.pinned = pinned;
    this.expand(a, true);
    this.shown.set(shown);
    this.position();
  }

  private close(refocus = false): void {
    this.clearTimers();
    const a = this.anchor;
    if (!a) return;
    this.expand(a, false);
    this.anchor = null;
    this.pinned = false;
    this.shown.set(null);
    if (refocus && a.isConnected) {
      this.muted = true;
      a.focus();
      this.muted = false;
    }
  }

  private scheduleClose(): void {
    if (this.pinned) return;
    clearTimeout(this.closeTimer);
    this.closeTimer = window.setTimeout(() => {
      const active = this.doc.activeElement;
      // si la abrió el teclado, sigue abierta mientras el foco esté en el ancla o en ella
      if (active === this.anchor || this.inTip(active)) return;
      this.close();
    }, CLOSE_DELAY);
  }

  private clearTimers(): void {
    clearTimeout(this.openTimer);
    clearTimeout(this.closeTimer);
  }

  private expand(a: HTMLElement, open: boolean): void {
    a.setAttribute('aria-expanded', String(open));
    if (open) {
      a.setAttribute('aria-controls', 'info-tip');
      a.setAttribute('aria-describedby', 'info-tip');
    } else {
      a.removeAttribute('aria-controls');
      a.removeAttribute('aria-describedby');
    }
  }

  /** debajo del ancla si entra (o hay más lugar que arriba); si no, arriba */
  private position(): void {
    const a = this.anchor;
    if (!a) return;
    if (!a.isConnected) {
      this.close();
      return;
    }
    // un término partido en dos renglones: abajo del último o arriba del primero
    const rects = a.getClientRects();
    const first = rects[0] ?? a.getBoundingClientRect();
    const last = rects[rects.length - 1] ?? first;
    const vw = this.doc.documentElement.clientWidth;
    const vh = this.doc.documentElement.clientHeight;
    if (last.bottom < 0 || first.top > vh) {
      this.close();
      return;
    }
    const width = Math.min(340, vw - 2 * MARGIN);
    const clamp = (x: number) => Math.max(MARGIN, Math.min(x, vw - width - MARGIN));
    const below = vh - last.bottom - GAP - MARGIN;
    const above = first.top - GAP - MARGIN;
    this.place.set(
      below >= 200 || below >= above
        ? { left: clamp(last.left), width, top: last.bottom + GAP, bottom: null, maxHeight: below }
        : { left: clamp(first.left), width, top: null, bottom: vh - first.top + GAP, maxHeight: above },
    );
  }

  private focusLink(): void {
    const focus = () => this.doc.querySelector<HTMLElement>('#info-tip a')?.focus();
    if (this.doc.getElementById('info-tip')) focus();
    else afterNextRender(focus, { injector: this.injector });
  }

  /** el siguiente elemento enfocable después de `el`, en el orden del documento */
  private focusAfter(el: HTMLElement): void {
    const all = Array.from(this.doc.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (x) => x.tabIndex >= 0 && x.getClientRects().length > 0 && !this.inTip(x),
    );
    all[all.indexOf(el) + 1]?.focus();
  }
}
