import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';
import { injectText } from '../i18n';

const ES = {
  msg: 'Esta parte no se pudo cargar. Revisá tu conexión y recargá la página.',
  reload: 'Recargar',
};
const EN: typeof ES = {
  msg: 'This part could not be loaded. Check your connection and reload the page.',
  reload: 'Reload',
};
/** falló la versión en inglés: lo lee quien la pidió, aunque lo que se ve haya quedado en castellano */
const NO_ENGLISH: typeof ES = {
  msg: 'The English version could not be loaded, so this is the Spanish one. Check your connection and reload the page.',
  reload: 'Reload',
};

/**
 * Aviso de que algo no se pudo bajar: se cortó la conexión, o se publicó una versión nueva y el
 * archivo que pide esta página ya no existe. Las dos cosas se arreglan recargando. Va en el
 * bundle principal: si lo que falla son las descargas, esta no puede ser una más.
 */
@Component({
  selector: 'app-load-error',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'alert', '[attr.lang]': "english() ? 'en' : null" },
  template: `
    <span>{{ t().msg }}</span>
    <button type="button" (click)="reload()">{{ t().reload }}</button>
  `,
  styles: `
    :host {
      display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px;
      margin: 18px 0; padding: 14px 16px;
      background: var(--st-wait-bg); border: 1px solid var(--st-wait); border-radius: var(--radius);
      color: var(--st-wait-fg); font-size: 0.88rem; line-height: 1.45;
    }
    span { flex: 1 1 180px; }
    button {
      padding: 7px 14px; background: var(--panel-2); color: var(--text);
      border: 1px solid var(--border); border-radius: 8px;
      font: inherit; font-weight: 600; cursor: pointer;
    }
    button:hover { border-color: var(--st-wait); }
    button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  `,
})
export class LoadError {
  /** lo que falló es el contenido en inglés */
  readonly english = input(false, { transform: booleanAttribute });

  private readonly own = injectText(ES, EN);
  readonly t = computed(() => (this.english() ? NO_ENGLISH : this.own()));

  reload(): void {
    location.reload();
  }
}
