import { ViewportScroller } from '@angular/common';
import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router';

import { routes } from './app.routes';
import { I18n } from './i18n';
import { PageScroller } from './scroll';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // si el idioma guardado es inglés, el contenido llega antes del primer render (sin parpadeo en castellano)
    provideAppInitializer(() => {
      const i18n = inject(I18n);
      return i18n.set(i18n.wanted());
    }),
    PageScroller,
    { provide: ViewportScroller, useExisting: PageScroller },
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
    ),
  ],
};
