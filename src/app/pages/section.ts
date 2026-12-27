import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
} from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { I18n } from '../i18n';
import { PageScroller } from '../scroll';
import { RaceDetail } from '../components/detail/race-detail';
import { MutexDetail } from '../components/detail/mutex-detail';
import { SemDetail } from '../components/detail/sem-detail';
import { CondvarDetail } from '../components/detail/condvar-detail';
import { DeadlockDetail } from '../components/detail/deadlock-detail';
import { RwlockDetail } from '../components/detail/rwlock-detail';
import { ForkjoinDetail } from '../components/detail/forkjoin-detail';
import { MpscDetail } from '../components/detail/mpsc-detail';
import { ActorsDetail } from '../components/detail/actors-detail';
import { AsyncDetail } from '../components/detail/async-detail';
import { PollDetail } from '../components/detail/poll-detail';
import { LeaderDetail } from '../components/detail/leader-detail';
import { TwophaseDetail } from '../components/detail/twophase-detail';
import { DistmutexDetail } from '../components/detail/distmutex-detail';
import { PetriDetail } from '../components/detail/petri-detail';
import { ReachDetail } from '../components/detail/reach-detail';
import { MemoryDetail } from '../components/detail/memory-detail';
import { TimelineDetail } from '../components/detail/timeline-detail';
import { SocketsDetail } from '../components/detail/sockets-detail';
import { WaitgraphDetail } from '../components/detail/waitgraph-detail';
import { BarrierDetail } from '../components/detail/barrier-detail';
import { WorkstealingDetail } from '../components/detail/workstealing-detail';
import { ArcDetail } from '../components/detail/arc-detail';
import { TwoplDetail } from '../components/detail/twopl-detail';
import { OptimisticDetail } from '../components/detail/optimistic-detail';
import { LamportDetail } from '../components/detail/lamport-detail';
import { RicartDetail } from '../components/detail/ricart-detail';
import { WaitdieDetail } from '../components/detail/waitdie-detail';
import { SimdDetail } from '../components/detail/simd-detail';
import { GpuDetail } from '../components/detail/gpu-detail';
import { QuizDetail } from '../components/detail/quiz-detail';
import { LoadError } from '../components/load-error';
import { Refs } from '../components/refs';

@Component({
  selector: 'app-section',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    RaceDetail,
    MutexDetail,
    SemDetail,
    CondvarDetail,
    DeadlockDetail,
    RwlockDetail,
    ForkjoinDetail,
    MpscDetail,
    ActorsDetail,
    AsyncDetail,
    PollDetail,
    LeaderDetail,
    TwophaseDetail,
    DistmutexDetail,
    PetriDetail,
    ReachDetail,
    MemoryDetail,
    TimelineDetail,
    SocketsDetail,
    WaitgraphDetail,
    BarrierDetail,
    WorkstealingDetail,
    ArcDetail,
    TwoplDetail,
    OptimisticDetail,
    LamportDetail,
    RicartDetail,
    WaitdieDetail,
    SimdDetail,
    GpuDetail,
    QuizDetail,
    LoadError,
    Refs,
  ],
  template: `
    @if (section(); as sec) {
      <div class="page" [style.--c]="sec.color" [attr.data-scope]="sec.slug">
        <header class="sec-head">
          <div class="chip">{{ sec.tag }}</div>
          <h1><span class="icon">{{ sec.icon }}</span> {{ sec.title }}</h1>
          <p class="tagline">{{ sec.tagline }}</p>
        </header>

        <nav class="toc">
          @for (t of sec.topics; track $index; let i = $index) {
            <a [routerLink]="['/s', sec.slug]" [fragment]="'t' + i" class="toc-item">{{ i + 1 }}. {{ t.title }}</a>
          }
        </nav>

        @for (t of sec.topics; track $index; let i = $index) {
          <article class="topic" [id]="'t' + i">
            <h2><span class="num">{{ i + 1 }}</span> {{ t.title }}</h2>
            <div class="topic-body" [innerHTML]="bodies()[i]" (click)="follow($event)"></div>
            @switch (t.widget) {
              @case ('race-detail') {
                @defer (on viewport; prefetch on idle) { <app-race-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('mutex-detail') {
                @defer (on viewport; prefetch on idle) { <app-mutex-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('sem-detail') {
                @defer (on viewport; prefetch on idle) { <app-sem-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('condvar-detail') {
                @defer (on viewport; prefetch on idle) { <app-condvar-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('deadlock-detail') {
                @defer (on viewport; prefetch on idle) { <app-deadlock-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('rwlock-detail') {
                @defer (on viewport; prefetch on idle) { <app-rwlock-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('forkjoin-detail') {
                @defer (on viewport; prefetch on idle) { <app-forkjoin-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('mpsc-detail') {
                @defer (on viewport; prefetch on idle) { <app-mpsc-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('actors-detail') {
                @defer (on viewport; prefetch on idle) { <app-actors-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('async-detail') {
                @defer (on viewport; prefetch on idle) { <app-async-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('poll-detail') {
                @defer (on viewport; prefetch on idle) { <app-poll-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('leader-detail') {
                @defer (on viewport; prefetch on idle) { <app-leader-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('twophase-detail') {
                @defer (on viewport; prefetch on idle) { <app-twophase-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('distmutex-detail') {
                @defer (on viewport; prefetch on idle) { <app-distmutex-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('petri-detail') {
                @defer (on viewport; prefetch on idle) { <app-petri-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('reach-detail') {
                @defer (on viewport; prefetch on idle) { <app-reach-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('reach-carga') {
                @defer (on viewport; prefetch on idle) { <app-reach-detail start="carga" /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('memory-detail') {
                @defer (on viewport; prefetch on idle) { <app-memory-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('timeline-detail') {
                @defer (on viewport; prefetch on idle) { <app-timeline-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('sockets-detail') {
                @defer (on viewport; prefetch on idle) { <app-sockets-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('waitgraph-detail') {
                @defer (on viewport; prefetch on idle) { <app-waitgraph-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('barrier-detail') {
                @defer (on viewport; prefetch on idle) { <app-barrier-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('workstealing-detail') {
                @defer (on viewport; prefetch on idle) { <app-workstealing-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('arc-detail') {
                @defer (on viewport; prefetch on idle) { <app-arc-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('twopl-detail') {
                @defer (on viewport; prefetch on idle) { <app-twopl-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('optimistic-detail') {
                @defer (on viewport; prefetch on idle) { <app-optimistic-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('lamport-detail') {
                @defer (on viewport; prefetch on idle) { <app-lamport-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('ricart-detail') {
                @defer (on viewport; prefetch on idle) { <app-ricart-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('waitdie-detail') {
                @defer (on viewport; prefetch on idle) { <app-waitdie-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('simd-detail') {
                @defer (on viewport; prefetch on idle) { <app-simd-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('gpu-detail') {
                @defer (on viewport; prefetch on idle) { <app-gpu-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
              @case ('quiz-detail') {
                <!-- el banco de preguntas pesa: se baja recién al llegar a la sección -->
                @defer (on viewport; prefetch on idle) { <app-quiz-detail /> }
                @placeholder { <div class="wph"></div> }
                @error { <app-load-error /> }
              }
            }
            @if (t.refs; as refs) {
              <app-refs [refs]="refs" />
            }
          </article>
        }

        <nav class="pager">
          @if (prev(); as p) {
            <a class="pg" [routerLink]="['/s', p.slug]">← {{ p.icon }} {{ p.short }}</a>
          } @else {
            <a class="pg" routerLink="/">← 🏠 {{ t().home }}</a>
          }
          @if (next(); as n) {
            <a class="pg next" [routerLink]="['/s', n.slug]">{{ n.icon }} {{ n.short }} →</a>
          } @else {
            <a class="pg next" routerLink="/">🏠 {{ t().home }} →</a>
          }
        </nav>
      </div>
    } @else {
      <div class="page">
        <h1>{{ t().notFound }}</h1>
        <p><a routerLink="/">{{ t().back }}</a></p>
      </div>
    }
  `,
  styles: `
    .page { width: calc(50% + 590px); max-width: 100%; margin: 0 auto; padding: 28px 24px 60px; }
    .sec-head { margin-bottom: 22px; }
    .chip {
      display: inline-block;
      font-size: 0.75rem;
      color: var(--c);
      border: 1px solid var(--c);
      border-radius: 14px;
      padding: 3px 12px;
      margin-bottom: 10px;
    }
    h1 { margin: 0 0 6px; font-size: clamp(1.6rem, 4vw, 2.3rem); }
    .icon { margin-right: 4px; }
    .tagline { color: var(--text-dim); margin: 0; font-size: 1.02rem; }

    .toc {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 18px 0 30px;
    }
    .toc-item {
      font-size: 0.82rem;
      color: var(--text-dim);
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 4px 12px;
      transition: color 0.15s, border-color 0.15s;
    }
    .toc-item:hover { color: var(--c); border-color: var(--c); }

    .topic { margin-bottom: 36px; scroll-margin-top: 20px; }
    /* debajo del botón ☰, que es fijo */
    @media (max-width: 880px) { .topic { scroll-margin-top: 64px; } }
    /* lugar reservado mientras carga un widget diferido, para que el scroll no salte */
    .wph { min-height: 420px; margin: 18px 0; border: 1px solid var(--border); border-radius: var(--radius); background: var(--panel); }
    .topic h2 {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 1.25rem;
      border-bottom: 1px solid var(--border);
      padding-bottom: 10px;
      margin: 0 0 14px;
    }
    .num {
      flex-shrink: 0;
      width: 28px;
      height: 28px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: var(--c);
      color: #0d1117;
      font-size: 0.9rem;
      font-weight: 800;
      border-radius: 8px;
    }

    .pager { display: flex; justify-content: space-between; gap: 12px; margin-top: 44px; }
    .pg {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 12px 18px;
      color: var(--text);
      font-weight: 600;
      transition: border-color 0.15s, transform 0.15s;
    }
    .pg:hover { border-color: var(--c); transform: translateY(-2px); }
  `,
})
export class SectionPage {
  // route param binding (withComponentInputBinding)
  readonly slug = input.required<string>();

  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  readonly t = computed(() =>
    this.i18n.lang() === 'en'
      ? { home: 'Home', notFound: 'Section not found', back: 'Back to home' }
      : { home: 'Inicio', notFound: 'Sección no encontrada', back: 'Volver al inicio' },
  );

  readonly section = computed(() => this.i18n.sections().find((s) => s.slug === this.slug()));

  /**
   * El HTML de cada tema. Pasa por el sanitizer de Angular, que borra los <svg> en línea;
   * los temas con diagramas (ver data/diagrams.ts) se marcan como confiables, porque el
   * contenido es estático y lo escribimos nosotros, nunca viene del usuario ni de la red.
   */
  private readonly sanitizer = inject(DomSanitizer);
  readonly bodies = computed<(string | SafeHtml)[]>(() =>
    (this.section()?.topics ?? []).map((t) =>
      t.html.includes('<svg') ? this.sanitizer.bypassSecurityTrustHtml(t.html) : t.html,
    ),
  );

  constructor() {
    // otro idioma cambia el HTML de todos los temas, y con él se pliegan las respuestas. El efecto
    // corre antes de que la página se actualice: todavía se puede anotar lo que se estaba viendo
    const scroller = inject(PageScroller);
    const injector = inject(Injector);
    let shown = this.i18n.lang();
    effect(() => {
      const lang = this.i18n.lang();
      if (lang === shown) return;
      shown = lang;
      afterNextRender(scroller.hold(), { injector });
    });
  }

  readonly prev = computed(() => {
    const all = this.i18n.sections();
    const i = all.findIndex((s) => s.slug === this.slug());
    return i > 0 ? all[i - 1] : null;
  });

  /**
   * Los links entre temas que vienen en el HTML del contenido (por ejemplo, de un final
   * resuelto a la teoría) navegan con el router, sin recargar la página.
   */
  follow(e: MouseEvent): void {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const a = e.target instanceof Element ? e.target.closest('a') : null;
    const href = a?.getAttribute('href');
    if (!href?.startsWith('/s/')) return;
    e.preventDefault();
    void this.router.navigateByUrl(href);
  }

  readonly next = computed(() => {
    const all = this.i18n.sections();
    const i = all.findIndex((s) => s.slug === this.slug());
    return i >= 0 && i < all.length - 1 ? all[i + 1] : null;
  });
}
