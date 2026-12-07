import { Injectable, Signal, computed, effect, inject, signal } from '@angular/core';
import { SECTIONS, Section } from './data/content';

export type Lang = 'es' | 'en';

const KEY = 'concurrentes.lang';

function storedLang(): Lang {
  try {
    return localStorage.getItem(KEY) === 'en' ? 'en' : 'es';
  } catch {
    return 'es';
  }
}

/**
 * Idioma del sitio (castellano o inglés). Se guarda en localStorage y se refleja en
 * <html lang>. El contenido en inglés vive en un chunk aparte que se baja recién
 * cuando hace falta: quien lee en castellano no paga por él.
 */
@Injectable({ providedIn: 'root' })
export class I18n {
  readonly lang = signal<Lang>(storedLang());
  private readonly en = signal<Section[] | null>(null);

  /**
   * las secciones en el idioma elegido; en inglés, lo que falte traducir queda en castellano.
   * Las referencias se cargan una sola vez, en los temas en castellano: los temas en inglés
   * las toman del tema en la misma posición.
   */
  readonly sections = computed<Section[]>(() => {
    const en = this.lang() === 'en' ? this.en() : null;
    if (!en) return SECTIONS;
    return SECTIONS.map((s) => {
      const e = en.find((x) => x.slug === s.slug);
      if (!e) return s;
      return { ...e, topics: e.topics.map((t, i) => ({ ...t, refs: s.topics[i]?.refs })) };
    });
  });

  constructor() {
    effect(() => {
      const l = this.lang();
      document.documentElement.lang = l;
      try {
        localStorage.setItem(KEY, l);
      } catch {
        /* modo privado sin storage: el idioma dura lo que la pestaña */
      }
      if (l === 'en') void this.loadEn();
    });
  }

  set(l: Lang): void {
    this.lang.set(l);
  }

  /** baja el contenido en inglés (una sola vez) */
  async loadEn(): Promise<void> {
    if (this.en()) return;
    const m = await import('./data/content.en');
    this.en.set(m.SECTIONS_EN);
  }
}

/**
 * Textos de un componente en el idioma elegido. Se llama al inicializar un campo:
 *   readonly t = injectText(ES, EN);
 * y en el template se usa t().clave.
 */
export function injectText<T>(es: T, en: T): Signal<T> {
  const i18n = inject(I18n);
  return computed(() => (i18n.lang() === 'en' ? en : es));
}

/** el idioma elegido, para lo que no es un texto fijo (formato de números, etc.) */
export function injectLang(): Signal<Lang> {
  return inject(I18n).lang;
}
