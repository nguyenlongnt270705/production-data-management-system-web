import { Routes } from '@angular/router';

import {
  API_RULE_PAGE_PERMISSIONS,
  APPROVAL_PAGE_PERMISSIONS,
  PERMISSION_PAGE_PERMISSIONS,
  ROLE_PAGE_PERMISSIONS,
  SESSION_PAGE_PERMISSIONS,
  USER_PAGE_PERMISSIONS,
} from './core/auth/page-permissions';
import { authGuard } from './core/guards/auth.guard';
import { permissionGuard } from './core/guards/permission.guard';
import { ApiRuleCreate } from './pages/api-rule/api-rule-create/api-rule-create';
import { ApiRuleDetail } from './pages/api-rule/api-rule-detail/api-rule-detail';
import { ApiRuleEdit } from './pages/api-rule/api-rule-edit/api-rule-edit';
import { ApiRuleList } from './pages/api-rule/api-rule-list/api-rule-list';
import { ApprovalDetail } from './pages/approval/approval-detail/approval-detail';
import { ApprovalList } from './pages/approval/approval-list/approval-list';
import { Home } from './pages/home/home';
import { Login } from './pages/login/login';
import { PermissionCreate } from './pages/permission/permission-create/permission-create';
import { PermissionDetail } from './pages/permission/permission-detail/permission-detail';
import { PermissionEdit } from './pages/permission/permission-edit/permission-edit';
import { PermissionList } from './pages/permission/permission-list/permission-list';
import { RoleCreate } from './pages/role/role-create/role-create';
import { RoleDetail } from './pages/role/role-detail/role-detail';
import { RoleEdit } from './pages/role/role-edit/role-edit';
import { RoleList } from './pages/role/role-list/role-list';
import { SessionCreate } from './pages/session/session-create/session-create';
import { SessionDetail } from './pages/session/session-detail/session-detail';
import { SessionEdit } from './pages/session/session-edit/session-edit';
import { SessionList } from './pages/session/session-list/session-list';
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
  {
    path: 'permission/create',
    component: PermissionCreate,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...PERMISSION_PAGE_PERMISSIONS] },
  },
  {
    path: 'permission/:id/edit',
    component: PermissionEdit,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...PERMISSION_PAGE_PERMISSIONS] },
  },
  {
    path: 'permission/:id',
    component: PermissionDetail,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...PERMISSION_PAGE_PERMISSIONS] },
  },
  {
    path: 'permission',
    component: PermissionList,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...PERMISSION_PAGE_PERMISSIONS] },
  },
  {
    path: 'api-rule/create',
    component: ApiRuleCreate,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...API_RULE_PAGE_PERMISSIONS] },
  },
  {
    path: 'api-rule/:id/edit',
    component: ApiRuleEdit,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...API_RULE_PAGE_PERMISSIONS] },
  },
  {
    path: 'api-rule/:id',
    component: ApiRuleDetail,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...API_RULE_PAGE_PERMISSIONS] },
  },
  {
    path: 'api-rule',
    component: ApiRuleList,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...API_RULE_PAGE_PERMISSIONS] },
  },
  {
    path: 'session/create',
    component: SessionCreate,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: ['SESSION_CREATE'] },
  },
  {
    path: 'session/:id/edit',
    component: SessionEdit,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...SESSION_PAGE_PERMISSIONS] },
  },
  {
    path: 'session/:id',
    component: SessionDetail,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...SESSION_PAGE_PERMISSIONS] },
  },
  {
    path: 'session',
    component: SessionList,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...SESSION_PAGE_PERMISSIONS] },
  },
  {
    path: 'approval/:id',
    component: ApprovalDetail,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...APPROVAL_PAGE_PERMISSIONS] },
  },
  {
    path: 'approval',
    component: ApprovalList,
    canActivate: [authGuard, permissionGuard],
    data: { permissions: [...APPROVAL_PAGE_PERMISSIONS] },
  },
  { path: '**', redirectTo: 'login' },
];
