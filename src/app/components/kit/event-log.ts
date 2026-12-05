import { ChangeDetectionStrategy, Component, ElementRef, afterRenderEffect, computed, input, viewChild } from '@angular/core';

/**
 * Registro de eventos de los widgets: alto fijo con scroll, guarda todo y sigue solo a lo
 * último, salvo que hayas subido a leer. Dos formas de usarlo:
 *  - [entries]: una lista de líneas en HTML, y el registro las dibuja;
 *  - [count] + filas propias proyectadas (clase .evlog-row), cuando cada fila lleva marcado
 *    con estilos del widget. count tiene que cambiar con cada fila nueva.
 * Lo que va con el atributo "empty" se muestra mientras no hay nada.
 */
@Component({
  selector: 'app-event-log',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="evlog" [class.status]="framed()" [class.idle]="size() === 0" [class.done]="done()">
      <div class="evlog-box" #box role="log" aria-live="polite" (scroll)="onScroll()">
        @if (size() === 0) {
          <div class="evlog-empty"><ng-content select="[empty]" /></div>
        } @else if (entries()) {
          @for (e of entries(); track $index; let last = $last) {
            <div class="evlog-row" [class.now]="last" [innerHTML]="e"></div>
          }
        } @else {
          <ng-content />
        }
      </div>
    </div>
  `,
})
export class EventLog {
  readonly entries = input<string[] | null>(null);
  readonly count = input(0);
  /** con caja (el pie de los widgets) o sin ella (adentro de un panel) */
  readonly framed = input(true);
  /** terminó bien: la caja se pinta de verde */
  readonly done = input(false);

  readonly size = computed(() => this.entries()?.length ?? this.count());

  private readonly box = viewChild.required<ElementRef<HTMLDivElement>>('box');
  private stick = true;

  constructor() {
    afterRenderEffect(() => {
      // entries cambia de referencia con cada línea, aunque la lista ya esté en su tope
      this.entries();
      this.count();
      const el = this.box().nativeElement;
      // vacío de nuevo (reiniciar): vuelve a seguir lo último
      if (this.size() === 0) this.stick = true;
      if (this.stick) el.scrollTop = el.scrollHeight;
    });
  }

  onScroll(): void {
    const el = this.box().nativeElement;
    this.stick = el.scrollTop + el.clientHeight >= el.scrollHeight - 6;
  }
}
