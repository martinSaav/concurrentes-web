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
  /** el idioma elegido: el que se guarda y se intenta mostrar */
  readonly wanted = signal<Lang>(storedLang());
  /** el que se ve: pasa a inglés recién con el contenido ya bajado, para no mezclar los dos */
  readonly lang = signal<Lang>('es');
  /** se eligió inglés y no se pudo bajar: la página sigue en castellano y lo avisa */
  readonly failed = signal(false);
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
      document.documentElement.lang = this.lang();
      try {
        localStorage.setItem(KEY, this.wanted());
      } catch {
        /* modo privado sin storage: el idioma dura lo que la pestaña */
      }
    });
  }

  /** elige un idioma y lo muestra en cuanto su contenido está listo; si no se puede bajar no rechaza */
  async set(l: Lang): Promise<void> {
    this.wanted.set(l);
    this.failed.set(false);
    if (l === 'en' && !this.en()) {
      try {
        this.en.set((await import('./data/content.en')).SECTIONS_EN);
      } catch (e) {
        console.error(e);
        this.failed.set(this.wanted() === 'en');
        return;
      }
    }
    // mientras bajaba pudo haber elegido el otro
    if (this.wanted() === l) this.lang.set(l);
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
