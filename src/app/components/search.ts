import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { Section } from '../data/content';
import { I18n } from '../i18n';
import { FOLDED, PageScroller } from '../scroll';

/* Buscador global sobre todos los temas: título + contenido.
   Se abre con Ctrl/Cmd+K y navega a /s/{slug}#t{i}. */

/** cuántos resultados se listan, como mucho */
const MAX_HITS = 40;
/** lo más que suma una palabra por repetirse en el texto */
const MAX_REPEATS = 8;
/** secciones para practicar: son largas y repiten lo que explica el resumen */
const PRACTICE = ['finales', 'ejercicios', 'quiz'];

interface Entry {
  slug: string;
  secTitle: string;
  secShort: string;
  icon: string;
  color: string;
  idx: number;
  title: string;
  /** texto plano del tema, para buscar y para el snippet */
  text: string;
  /** título + texto, en minúsculas y sin tildes: sobre esto se matchea */
  hay: string;
  titleNorm: string;
}

/** quita tildes y pasa a minúsculas, para que "exclusion" encuentre "exclusión" */
function norm(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** El índice se arma una vez por idioma, la primera vez que se busca. */
const INDEX = new WeakMap<Section[], Entry[]>();
function buildIndex(sections: Section[]): Entry[] {
  const cached = INDEX.get(sections);
  if (cached) return cached;
  const out: Entry[] = [];
  for (const s of sections) {
    s.topics.forEach((t, i) => {
      const text = stripHtml(t.html);
      out.push({
        slug: s.slug,
        secTitle: s.title,
        secShort: s.short,
        icon: s.icon,
        color: s.color,
        idx: i,
        title: t.title,
        text,
        hay: norm(t.title + ' ' + text),
        titleNorm: norm(t.title),
      });
    });
  }
  INDEX.set(sections, out);
  return out;
}

/** el texto de un elemento, como lo ve el buscador */
function textOf(el: Element): string {
  return norm(el.textContent ?? '').replace(/\s+/g, ' ');
}

/**
 * Si en el tema no se ve lo que se buscó porque está en una respuesta plegada, abre la primera que
 * lo tiene y devuelve el elemento donde aparece.
 */
function unfold(topic: Element, words: string[]): Element | null {
  const visible = topic.cloneNode(true) as Element;
  visible.querySelectorAll(FOLDED).forEach((x) => x.remove());
  const seen = textOf(visible);
  const folded = Array.from(topic.querySelectorAll<HTMLDetailsElement>('details:not([open])'));
  // primero la frase completa; si no está en ningún lado, las palabras que no se ven
  for (const want of [[words.join(' ')], words.filter((w) => !seen.includes(w))]) {
    if (want.every((w) => seen.includes(w))) return null;
    const has = (el: Element) => {
      const text = textOf(el);
      return want.every((w) => text.includes(w));
    };
    const answer = folded.find(has);
    if (!answer) continue;
    answer.open = true;
    // el elemento más chico que lo tiene: el párrafo, y no la respuesta entera
    let at: Element = answer;
    for (let el: Element | undefined = at; el; el = Array.from(at.children).find(has)) at = el;
    return at;
  }
  return null;
}

const ES = {
  search: 'Buscar',
  opener: 'Buscar…',
  placeholder: (n: number) => `Buscar en los ${n} temas… (ej: deadlock, Arbiter, wait-die)`,
  clear: 'Limpiar',
  noHits: 'Sin resultados para',
  noHitsTip: 'Probá con menos palabras o un término de la materia.',
  hits: (n: number, total: number) => (n < total ? `${n} de ${total} resultados` : `${n} resultado${n === 1 ? '' : 's'}`),
  keys: 'Atajos',
  move: 'moverse',
  open: 'abrir',
  close: 'cerrar',
  tryThese: 'Probá con',
  examples: ['deadlock', 'Arbiter', 'wait-die', 'work stealing', 'inhibidor', 'Lamport', 'locked point', 'Pin'],
};
const EN: typeof ES = {
  search: 'Search',
  opener: 'Search…',
  placeholder: (n: number) => `Search all ${n} topics… (e.g. deadlock, Arbiter, wait-die)`,
  clear: 'Clear',
  noHits: 'No results for',
  noHitsTip: 'Try fewer words or a term from the course.',
  hits: (n, total) => (n < total ? `${n} of ${total} results` : `${n} result${n === 1 ? '' : 's'}`),
  keys: 'Shortcuts',
  move: 'move',
  open: 'open',
  close: 'close',
  tryThese: 'Try',
  examples: ['deadlock', 'Arbiter', 'wait-die', 'work stealing', 'inhibitor', 'Lamport', 'locked point', 'Pin'],
};

interface Hit extends Entry {
  snippet: { txt: string; hit: boolean }[];
}

@Component({
  selector: 'app-search',
  changeDetection: ChangeDetectionStrategy.OnPush,
  // atajo global Ctrl/Cmd + K, y todo el teclado mientras está abierto (Angular saca el listener
  // solo al destruir el componente)
  host: { '(document:keydown)': 'onGlobalKey($event)' },
  template: `
    <button class="opener" (click)="open()" [attr.aria-label]="t().search">
      <span class="oi">🔍</span>
      <span class="ot">{{ t().opener }}</span>
      <kbd>Ctrl K</kbd>
    </button>

    @if (isOpen()) {
      <div class="ov" (click)="close()">
        <div
          #panel
          class="panel"
          role="dialog"
          aria-modal="true"
          [attr.aria-label]="t().search"
          (click)="$event.stopPropagation()"
        >
          <div class="ibar">
            <span class="ii">🔍</span>
            <input
              #box
              type="text"
              [placeholder]="t().placeholder(topicCount())"
              [value]="term()"
              (input)="onInput($event)"
              autocomplete="off"
              spellcheck="false"
            />
            @if (term()) {
              <button class="clr" (click)="term.set(''); focusBox()" [attr.aria-label]="t().clear">✕</button>
            }
            <kbd class="esc">Esc</kbd>
          </div>

          @if (term().trim().length >= 2 && hits().length === 0) {
            <div class="empty">
              {{ t().noHits }} <b>{{ term() }}</b>.
              <span>{{ t().noHitsTip }}</span>
            </div>
          }

          @if (hits().length > 0) {
            <div class="count">{{ t().hits(hits().length, found().length) }}</div>
            <ul class="res">
              @for (h of hits(); track h.slug + '-' + h.idx; let i = $index) {
                <li>
                  <button
                    class="row"
                    [class.sel]="i === cursor()"
                    [style.--c]="h.color"
                    (click)="go(h)"
                    (focus)="cursor.set(i)"
                    (mousemove)="onMouse($event, i)"
                  >
                    <span class="rsec"><span class="rico">{{ h.icon }}</span>{{ h.secShort }}</span>
                    <span class="rtit">{{ h.title }}</span>
                    <span class="rsnip">
                      @for (p of h.snippet; track $index) {
                        @if (p.hit) { <mark>{{ p.txt }}</mark> } @else { <span>{{ p.txt }}</span> }
                      }
                    </span>
                  </button>
                </li>
              }
            </ul>
          }

          @if (term().length === 0) {
            <div class="hintbox">
              <div class="hh">{{ t().keys }}</div>
              <div class="hl"><kbd>↑</kbd><kbd>↓</kbd> {{ t().move }} · <kbd>Enter</kbd> {{ t().open }} · <kbd>Esc</kbd> {{ t().close }}</div>
              <div class="hh">{{ t().tryThese }}</div>
              <div class="chips">
                @for (e of t().examples; track e) {
                  <button class="chip" (click)="term.set(e); cursor.set(0); focusBox()">{{ e }}</button>
                }
              </div>
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: `
    .opener {
      display: flex; align-items: center; gap: 8px; width: 100%;
      background: var(--panel-2); color: var(--text-dim);
      border: 1px solid var(--border); border-radius: 9px;
      padding: 8px 10px; cursor: pointer; font: inherit; font-size: 0.82rem;
      transition: border-color 0.15s, color 0.15s;
    }
    .opener:hover { border-color: var(--accent); color: var(--text); }
    .oi { font-size: 0.9rem; }
    .ot { flex: 1; text-align: left; }
    kbd {
      font-family: Consolas, monospace; font-size: 0.62rem; color: var(--text-dim);
      background: var(--panel); border: 1px solid var(--border);
      border-radius: 4px; padding: 1px 5px; white-space: nowrap;
    }

    .ov {
      visibility: visible; /* con Ctrl+K se abre aunque el menú del celular, donde vive, esté cerrado */
      position: fixed; inset: 0; z-index: 200;
      background: rgba(3, 6, 14, 0.72);
      backdrop-filter: blur(3px);
      display: flex; justify-content: center;
      padding: 8vh 16px 16px;
      animation: fade 0.12s ease;
    }
    @keyframes fade { from { opacity: 0; } to { opacity: 1; } }

    .panel {
      width: 100%; max-width: 680px; max-height: 76vh;
      display: flex; flex-direction: column;
      background: var(--panel); border: 1px solid var(--border);
      border-radius: 14px; overflow: hidden;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.6);
      animation: pop 0.14s ease;
    }
    @keyframes pop { from { transform: translateY(-8px); opacity: 0; } to { transform: none; opacity: 1; } }

    .ibar { display: flex; align-items: center; gap: 9px; padding: 12px 14px; border-bottom: 1px solid var(--border); flex-shrink: 0; }
    .ii { font-size: 1rem; }
    .ibar input {
      flex: 1; min-width: 0; background: transparent; border: none; outline: none;
      color: var(--text); font: inherit; font-size: 1rem;
    }
    .ibar input::placeholder { color: var(--text-dim); }
    .clr { background: none; border: none; color: var(--text-dim); cursor: pointer; font-size: 0.8rem; padding: 2px 6px; border-radius: 5px; }
    .clr:hover { background: var(--panel-2); color: var(--text); }

    .count { padding: 8px 14px 4px; font-size: 0.66rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 0.04em; }
    .res { list-style: none; margin: 0; padding: 0 8px 8px; overflow-y: auto; }

    .row {
      display: grid; gap: 3px; width: 100%; text-align: left;
      background: transparent; border: 1px solid transparent; border-radius: 9px;
      padding: 9px 11px; cursor: pointer; font: inherit;
      border-left: 3px solid transparent;
    }
    .row.sel { background: var(--panel-2); border-color: var(--border); border-left-color: var(--c); }
    .rsec { display: flex; align-items: center; gap: 5px; font-size: 0.64rem; color: var(--c); font-weight: 700; text-transform: uppercase; letter-spacing: 0.03em; }
    .rico { font-size: 0.78rem; }
    .rtit { font-size: 0.9rem; font-weight: 600; color: #fff; }
    .rsnip { font-size: 0.74rem; color: var(--text-dim); line-height: 1.45; }
    .rsnip mark { background: rgba(255, 213, 79, 0.22); color: #ffd54f; border-radius: 3px; padding: 0 2px; font-weight: 600; }

    .empty { padding: 22px 16px; color: var(--text-dim); font-size: 0.86rem; text-align: center; }
    .empty b { color: var(--text); }
    .empty span { display: block; margin-top: 5px; font-size: 0.76rem; }

    .hintbox { padding: 14px 16px 18px; }
    .hh { font-size: 0.62rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-dim); font-weight: 700; margin-bottom: 7px; }
    .hl { display: flex; align-items: center; gap: 5px; font-size: 0.74rem; color: var(--text-dim); margin-bottom: 16px; flex-wrap: wrap; }
    .chips { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip {
      background: var(--panel-2); border: 1px solid var(--border); border-radius: 14px;
      color: var(--text-dim); font: inherit; font-size: 0.74rem; padding: 4px 11px; cursor: pointer;
      transition: color 0.15s, border-color 0.15s;
    }
    .chip:hover { color: var(--accent); border-color: var(--accent); }

    @media (max-width: 640px) {
      .ov { padding: 64px 10px 10px; } /* debajo del botón ✕ del menú, que es fijo */
      .opener kbd, .esc { display: none; }
    }
  `,
})
export class Search {
  private readonly router = inject(Router);
  private readonly scroller = inject(PageScroller);
  private readonly boxRef = viewChild<ElementRef<HTMLInputElement>>('box');
  private readonly panelRef = viewChild<ElementRef<HTMLElement>>('panel');
  /** lo que tenía el foco antes de abrir */
  private back: Element | null = null;

  readonly isOpen = signal(false);
  readonly term = signal('');
  readonly cursor = signal(0);

  private readonly i18n = inject(I18n);
  readonly t = computed(() => (this.i18n.lang() === 'en' ? EN : ES));
  readonly topicCount = computed(() => this.i18n.sections().reduce((n, s) => n + s.topics.length, 0));

  constructor() {
    // al abrir, enfocar el input
    effect(() => {
      if (this.isOpen()) queueMicrotask(() => this.focusBox());
    });
  }

  onGlobalKey(e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      this.isOpen() ? this.close() : this.open();
    } else if (this.isOpen()) {
      this.onKey(e);
    }
  }

  /** las palabras que se buscan; ninguna mientras el texto sea muy corto */
  private readonly words = computed(() => {
    const raw = this.term().trim();
    return raw.length < 2 ? [] : norm(raw).split(/\s+/).filter(Boolean);
  });

  /** todos los temas que las tienen, del que más coincide al que menos */
  readonly found = computed<Entry[]>(() => {
    const words = this.words();
    if (!words.length) return [];

    const out: { e: Entry; score: number }[] = [];
    for (const e of buildIndex(this.i18n.sections())) {
      // todas las palabras deben aparecer en algún lado del tema
      if (!words.every((w) => e.hay.includes(w))) continue;

      // puntaje: título pesa mucho más que el cuerpo
      let score = 0;
      // la frase completa ("modelo osi") pesa más que sus palabras sueltas
      const phrase = words.join(' ');
      if (words.length > 1 && e.hay.includes(phrase)) score += 150;
      for (const w of words) {
        if (e.titleNorm.includes(w)) score += 100;
        const n = e.hay.split(w).length - 1;
        score += Math.min(n, MAX_REPEATS);
        // a igual título o frase, primero el tema que lo explica
        if (PRACTICE.includes(e.slug)) score -= MAX_REPEATS;
      }
      out.push({ e, score });
    }
    return out.sort((a, b) => b.score - a.score).map((x) => x.e);
  });

  /** los que entran en la lista */
  readonly hits = computed<Hit[]>(() =>
    this.found()
      .slice(0, MAX_HITS)
      .map((e) => ({ ...e, snippet: this.makeSnippet(e.text, this.words()) })),
  );

  /** fragmento del texto alrededor del primer match, con las palabras resaltadas */
  private makeSnippet(text: string, words: string[]): { txt: string; hit: boolean }[] {
    const n = norm(text);
    let at = -1;
    for (const w of words) {
      const i = n.indexOf(w);
      if (i >= 0 && (at < 0 || i < at)) at = i;
    }
    if (at < 0) return [{ txt: text.slice(0, 150) + '…', hit: false }];

    const from = Math.max(0, at - 60);
    const to = Math.min(text.length, at + 150);
    let frag = text.slice(from, to);
    if (from > 0) frag = '…' + frag;
    if (to < text.length) frag = frag + '…';

    // partir el fragmento marcando las coincidencias
    const fn = norm(frag);
    const marks: boolean[] = new Array(frag.length).fill(false);
    for (const w of words) {
      let i = fn.indexOf(w);
      while (i >= 0) {
        for (let k = i; k < i + w.length; k++) marks[k] = true;
        i = fn.indexOf(w, i + w.length);
      }
    }
    const parts: { txt: string; hit: boolean }[] = [];
    let cur = marks[0];
    let buf = '';
    for (let i = 0; i < frag.length; i++) {
      if (marks[i] === cur) buf += frag[i];
      else {
        parts.push({ txt: buf, hit: cur });
        buf = frag[i];
        cur = marks[i];
      }
    }
    if (buf) parts.push({ txt: buf, hit: cur });
    return parts;
  }

  open(): void {
    this.back = document.activeElement;
    this.isOpen.set(true);
    this.cursor.set(0);
  }

  /** cierra y devuelve el foco, sin mover la página */
  close(): void {
    this.isOpen.set(false);
    if (this.back instanceof HTMLElement) this.back.focus({ preventScroll: true });
  }

  focusBox(): void {
    this.boxRef()?.nativeElement.focus();
  }

  onInput(e: Event): void {
    this.term.set((e.target as HTMLInputElement).value);
    this.cursor.set(0);
  }

  private onKey(e: KeyboardEvent): void {
    const n = this.hits().length;
    if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
    } else if (e.key === 'Tab') {
      this.keepInside(e);
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) {
      e.preventDefault();
      this.cursor.update((c) => (c + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);
      this.scrollToCursor();
      // si el foco había quedado en un resultado, Enter abriría ese y no el marcado
      this.focusBox();
    } else if (e.key === 'Enter' && n && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      this.go(this.hits()[this.cursor()]);
    }
  }

  /** lo de atrás está tapado: del último control, Tab vuelve al primero */
  private keepInside(e: KeyboardEvent): void {
    const panel = this.panelRef()?.nativeElement;
    if (!panel) return;
    const all = Array.from(panel.querySelectorAll<HTMLElement>('input, button'));
    if (e.shiftKey) all.reverse();
    const at = document.activeElement;
    if (at !== all[all.length - 1] && panel.contains(at)) return;
    e.preventDefault();
    all[0].focus();
  }

  /** solo si se mueve de verdad: con las flechas la lista se desplaza y las filas pasan bajo el mouse quieto */
  onMouse(e: MouseEvent, i: number): void {
    if (e.movementX || e.movementY) this.cursor.set(i);
  }

  private scrollToCursor(): void {
    // por posición y no por .sel: la clase recién cambia de fila en el próximo render
    document.querySelectorAll('app-search .row')[this.cursor()]?.scrollIntoView({ block: 'nearest' });
  }

  go(h: Hit): void {
    this.isOpen.set(false);
    const words = this.words();
    this.scroller.aim('t' + h.idx, (topic) => unfold(topic, words));
    void this.router.navigate(['/s', h.slug], { fragment: 't' + h.idx });
  }
}
