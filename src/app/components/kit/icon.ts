import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type IconName = 'play' | 'pause' | 'next' | 'prev' | 'reset' | 'plus' | 'power';

/**
 * Íconos de los controles de los widgets: trazos SVG de 14px que toman el color del
 * texto del botón. Reemplazan a los emoji (▶ ⏸ ⏭ ↺), que cada sistema dibuja distinto.
 */
@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', class: 'icon' },
  template: `
    @switch (name()) {
      @case ('play') {
        <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><path d="M3 1.5 L12 7 L3 12.5 Z" /></svg>
      }
      @case ('pause') {
        <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor"><rect x="3" y="2" width="3" height="10" rx="1" /><rect x="8" y="2" width="3" height="10" rx="1" /></svg>
      }
      @case ('next') {
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2 L9 7 L3 12" /><path d="M11.5 2 L11.5 12" /></svg>
      }
      @case ('prev') {
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11 2 L5 7 L11 12" /><path d="M2.5 2 L2.5 12" /></svg>
      }
      @case ('reset') {
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 7 A4.5 4.5 0 1 0 4 3.6" /><path d="M2.5 1.5 L2.5 4.5 L5.5 4.5" /></svg>
      }
      @case ('plus') {
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7 2.5 L7 11.5" /><path d="M2.5 7 L11.5 7" /></svg>
      }
      @case ('power') {
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M7 1.5 L7 6.5" /><path d="M4 3.6 A4.6 4.6 0 1 0 10 3.6" /></svg>
      }
    }
  `,
})
export class Icon {
  readonly name = input.required<IconName>();
}
