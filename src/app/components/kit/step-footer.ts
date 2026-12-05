import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SteppedAnim } from '../detail/stepped';
import { injectText } from '../../i18n';
import { COMMON_EN, COMMON_ES } from './text';

/**
 * Pie de las animaciones paso a paso: la explicación del paso actual y un punto por
 * paso (clickeable). La caja de texto tiene alto mínimo para que el widget no salte
 * de tamaño entre un paso corto y uno largo.
 */
@Component({
  selector: 'app-step-footer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="status step" [class.done]="anim().finished() && !bad()" [class.bad]="bad()" [class.idle]="anim().index() < 0" aria-live="polite">
      @if (anim().index() >= 0 && !anim().finished()) {
        <span class="stepno">{{ anim().index() + 1 }}/{{ total() }}</span>
      }
      @if (anim().finished()) {
        <span class="stepno" [class.ok]="!bad()" [class.fail]="bad()">{{ t().end }}</span>
      }
      <span class="status-text" [innerHTML]="msg()"></span>
    </div>
    <div class="dots">
      @for (i of range(); track i) {
        <button type="button" class="dot" [attr.aria-label]="t().goToStep(i + 1)"
                [class.past]="i < anim().index() || anim().finished()"
                [class.now]="i === anim().index() && !anim().finished()"
                (click)="anim().jump(i)"></button>
      }
    </div>
  `,
})
export class StepFooter {
  readonly anim = input.required<SteppedAnim>();
  readonly total = input.required<number>();
  readonly msg = input.required<string>();
  /** el escenario terminó mal (por ejemplo, nadie pudo entrar): el pie se pinta de rojo */
  readonly bad = input(false);
  readonly t = injectText(COMMON_ES, COMMON_EN);

  readonly range = computed(() => Array.from({ length: this.total() }, (_, i) => i));
}
