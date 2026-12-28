import { ViewportScroller } from '@angular/common';
import { Injectable } from '@angular/core';

/**
 * Los bloques de una sección, en orden: encabezado, índice y, en cada tema, título, texto, widget y
 * referencias. Un tema puede ser muy largo, así que su texto va además por renglón: los dos idiomas
 * tienen los mismos.
 */
const BLOCKS = '.page > :not(article), .page > article > *, .topic-body :is(p, li, pre, tr, summary)';
const DETAILS = '.topic-body details';
/** lo que no se ve de una respuesta plegada */
export const FOLDED = 'details:not([open]) > :not(summary)';

/** lo que se estaba viendo al salir de una página */
interface Place {
  /** la sección, o null si no era una (Inicio) */
  slug: string | null;
  /** el bloque de referencia y a qué altura de la ventana estaba; -1 si la página no tiene */
  block: number;
  top: number;
  /** pistas y respuestas que estaban abiertas */
  open: number[];
}

/**
 * Dónde queda la página después de navegar. El router decide cuándo y esta clase cómo, porque un
 * solo salto no alcanza: los widgets se montan recién al entrar en pantalla y no miden lo mismo
 * que el lugar que tenían reservado, así que la página cambia de alto después de llegar.
 *
 * Por lo mismo, para Atrás y Adelante no sirve recordar solo los píxeles: la sección se rearma con
 * los widgets sin montar y las respuestas plegadas. Se guarda también qué bloque se estaba viendo.
 */
@Injectable()
export class PageScroller extends ViewportScroller {
  /** corta el seguimiento del último salto */
  private stop = (): void => {};
  /** el router guarda la posición de cada página y la devuelve tal cual: sirve de clave */
  private readonly places = new WeakMap<[number, number], Place>();
  /** qué mostrar en el próximo salto a un tema */
  private aimed: { id: string; find: (topic: Element) => Element | null } | null = null;

  /** el router la llama al salir de una página */
  override getScrollPosition(): [number, number] {
    this.stop();
    const pos: [number, number] = [window.scrollX, window.scrollY];
    this.places.set(pos, this.place());
    return pos;
  }

  override scrollToPosition(pos: [number, number]): void {
    const place = this.places.get(pos);
    // una página nueva empieza arriba. También una posición que no es de esta sección: al recargar,
    // el router vuelve a numerar las páginas desde 1 y con Atrás puede dar la de otra
    if (!place || place.slug !== this.slug()) {
      this.stop();
      window.scrollTo(0, 0);
      return;
    }
    const details = document.querySelectorAll<HTMLDetailsElement>(DETAILS);
    for (const i of place.open) if (details[i]) details[i].open = true;
    this.settle(() => {
      const block = document.querySelectorAll(BLOCKS)[place.block];
      if (block) window.scrollBy(0, block.getBoundingClientRect().top - place.top);
      else window.scrollTo(...pos);
    });
  }

  override scrollToAnchor(id: string): void {
    const topic = document.getElementById(id);
    const target = topic && this.aimed?.id === id ? this.aimed.find(topic) : null;
    this.aimed = null;
    this.settle(() => {
      if (target?.isConnected) target.scrollIntoView({ block: 'center' });
      else document.getElementById(id)?.scrollIntoView();
    });
  }

  /** el próximo salto al tema `id` va a lo que devuelva `find` adentro de él; si es null, al comienzo */
  aim(id: string, find: (topic: Element) => Element | null): void {
    this.aimed = { id, find };
  }

  /** para cuando la página se rearma sin navegar: anota lo que se está viendo y devuelve cómo volver ahí */
  hold(): () => void {
    const pos = this.getScrollPosition();
    return () => this.scrollToPosition(pos);
  }

  override setHistoryScrollRestoration(mode: 'auto' | 'manual'): void {
    history.scrollRestoration = mode;
  }

  /** no hay encabezado fijo que compensar: el margen de cada tema es su scroll-margin */
  override setOffset(): void {}

  private slug(): string | null {
    return document.querySelector('.page')?.getAttribute('data-scope') ?? null;
  }

  private place(): Place {
    // el primer bloque que empieza dentro de la ventana: lo que cambie de alto más arriba no lo
    // mueve. Si no empieza ninguno, el anterior, que la ocupa entera
    let block = -1;
    let top = 0;
    for (const [i, b] of document.querySelectorAll(BLOCKS).entries()) {
      if (b.closest(FOLDED)) continue;
      const y = b.getBoundingClientRect().top;
      if (y >= window.innerHeight) break;
      block = i;
      top = y;
      if (y >= 0) break;
    }
    const open = Array.from(document.querySelectorAll<HTMLDetailsElement>(DETAILS), (d, i) =>
      d.open ? i : -1,
    );
    return { slug: this.slug(), block, top, open: open.filter((i) => i >= 0) };
  }

  /** salta, y vuelve a saltar cada vez que la página cambia de alto, hasta que la persona scrollee o toque algo */
  private settle(jump: () => void): void {
    this.stop();
    let at = 0;
    const go = () => {
      jump();
      at = window.scrollY;
    };
    const size = new ResizeObserver(go);
    const off = new AbortController();
    this.stop = () => {
      size.disconnect();
      off.abort();
    };
    const opts = { signal: off.signal, capture: true, passive: true };
    // si no quedó donde la dejó el último salto, la movió la persona
    window.addEventListener('scroll', () => Math.abs(window.scrollY - at) > 1 && this.stop(), opts);
    window.addEventListener('pointerdown', () => this.stop(), opts);
    window.addEventListener('keydown', () => this.stop(), opts);
    go();
    size.observe(document.body);
  }
}
