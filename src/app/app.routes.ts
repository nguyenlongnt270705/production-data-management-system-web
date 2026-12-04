import { Routes } from '@angular/router';

import { ROLE_PAGE_PERMISSIONS, USER_PAGE_PERMISSIONS } from './core/auth/page-permissions';
import { authGuard } from './core/guards/auth.guard';
import { permissionGuard } from './core/guards/permission.guard';
import { Home } from './pages/home/home';
import { Login } from './pages/login/login';
import { RoleCreate } from './pages/role/role-create/role-create';
import { RoleDetail } from './pages/role/role-detail/role-detail';
import { RoleEdit } from './pages/role/role-edit/role-edit';
import { RoleList } from './pages/role/role-list/role-list';
import { UserCreate } from './pages/user/user-create/user-create';
import { UserDetail } from './pages/user/user-detail/user-detail';
import { UserEdit } from './pages/user/user-edit/user-edit';
import { UserList } from './pages/user/user-list/user-list';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  { path: 'login', component: Login },
  { path: 'home', component: Home, canActivate: [authGuard] },
  {
    path: 'user/create',
    component: UserCreate,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...USER_PAGE_PERMISSIONS] },
  },
  {
    path: 'user/:id/edit',
    component: UserEdit,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...USER_PAGE_PERMISSIONS] },
  },
  {
    path: 'user/:id',
    component: UserDetail,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...USER_PAGE_PERMISSIONS] },
  },
  {
    path: 'user',
    component: UserList,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...USER_PAGE_PERMISSIONS] },
  },
  {
    path: 'role/create',
    component: RoleCreate,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...ROLE_PAGE_PERMISSIONS] },
  },
  {
    path: 'role/:id/edit',
    component: RoleEdit,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...ROLE_PAGE_PERMISSIONS] },
  },
  {
    path: 'role/:id',
    component: RoleDetail,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...ROLE_PAGE_PERMISSIONS] },
  },
  {
    path: 'role',
    component: RoleList,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...ROLE_PAGE_PERMISSIONS] },
  },
  { path: '**', redirectTo: 'login' },
];
