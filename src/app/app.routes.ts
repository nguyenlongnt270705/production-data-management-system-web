import { Routes } from '@angular/router';

import { authGuard } from './core/guards/auth.guard';
import { Home } from './pages/home/home';
import { Login } from './pages/login/login';
import { UserCreate } from './pages/user/user-create/user-create';
import { UserDetail } from './pages/user/user-detail/user-detail';
import { UserList } from './pages/user/user-list/user-list';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', component: Login },
  { path: 'home', component: Home, canActivate: [authGuard] },
  { path: 'user/create', component: UserCreate, canActivate: [authGuard] },
  { path: 'user/:id', component: UserDetail, canActivate: [authGuard] },
  { path: 'user', component: UserList, canActivate: [authGuard] },
  { path: '**', redirectTo: 'login' },
];
