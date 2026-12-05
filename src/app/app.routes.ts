import { Routes } from '@angular/router';
import { Home } from './pages/home';
import { SectionPage } from './pages/section';

// el título de la pestaña lo pone App según la ruta y el idioma
export const routes: Routes = [
  { path: '', component: Home },
  { path: 's/:slug', component: SectionPage },
  { path: '**', redirectTo: '' },
];
