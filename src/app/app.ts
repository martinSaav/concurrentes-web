import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Meta, Title } from '@angular/platform-browser';
import { NavigationEnd, NavigationSkipped, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { InfoTip } from './components/info-tip';
import { LoadError } from './components/load-error';
import { Search } from './components/search';
import { I18n, Lang } from './i18n';

const ES = {
  sub: 'TPC interactivo',
  home: 'Inicio',
  foot: 'Técnicas de Programación Concurrente · FIUBA',
  menu: 'Menú',
  langLabel: 'Idioma',
  homeTitle: 'Concurrentes · TPC interactivo',
  description:
    'Resumen interactivo de Técnicas de Programación Concurrente (FIUBA): hilos, locks, semáforos, redes de Petri, actores, async y sistemas distribuidos en Rust, con simulaciones paso a paso, buscador y quiz.',
};
const EN: typeof ES = {
  sub: 'Interactive TPC',
  home: 'Home',
  foot: 'Concurrent Programming Techniques · FIUBA',
  menu: 'Menu',
  langLabel: 'Language',
  homeTitle: 'Concurrentes · Interactive TPC',
  description:
    'Interactive summary of Concurrent Programming Techniques (FIUBA): threads, locks, semaphores, Petri nets, actors, async and distributed systems in Rust, with step-by-step simulations, search and a quiz.',
};

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Search, InfoTip, LoadError],
  host: { '(document:keydown.escape)': 'escape($event)' },
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);

  readonly lang = this.i18n.lang;
  readonly enFailed = this.i18n.failed;
  /** el botón marcado: lo elegido, aunque todavía esté bajando; si no se pudo, lo que se ve */
  readonly picked = computed(() => (this.enFailed() ? this.lang() : this.i18n.wanted()));
  readonly sections = this.i18n.sections;
  readonly t = computed(() => (this.lang() === 'en' ? EN : ES));
  readonly menuOpen = signal(false);
  private readonly burger = viewChild.required<ElementRef<HTMLElement>>('burger');
  private readonly search = viewChild.required(Search);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );

  constructor() {
    // en móvil, cualquier navegación (por ejemplo, un resultado del buscador) cierra el menú; si es
    // al tema en el que ya se está, el router la saltea
    this.router.events.subscribe((e) => {
      if (e instanceof NavigationEnd || e instanceof NavigationSkipped) this.closeMenu();
    });

    // título de la pestaña y descripción según la sección y el idioma
    const title = inject(Title);
    const meta = inject(Meta);
    effect(() => {
      const slug = /^\/s\/([^/?#]+)/.exec(this.url())?.[1];
      const s = slug ? this.sections().find((x) => x.slug === slug) : undefined;
      title.setTitle(s ? `${s.title} · Concurrentes` : this.t().homeTitle);
      meta.updateTag({ name: 'description', content: this.t().description });
    });
  }

  setLang(l: Lang): void {
    void this.i18n.set(l);
  }

  toggleMenu(): void {
    this.menuOpen.update((v) => !v);
  }

  closeMenu(): void {
    this.menuOpen.set(false);
  }

  /** Escape cierra el menú del celular, salvo que haya cerrado el buscador, que se abre arriba */
  escape(e: Event): void {
    if (!this.menuOpen() || this.search().isOpen() || e.defaultPrevented) return;
    this.closeMenu();
    this.burger().nativeElement.focus();
  }
}
