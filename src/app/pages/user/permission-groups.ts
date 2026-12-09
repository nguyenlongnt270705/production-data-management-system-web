import { PermissionDto } from '../../core/models/role.model';

export type PermissionGroup = {
  key: string;
  label: string;
  items: PermissionDto[];
};

const PERMISSION_GROUP_ORDER: { key: string; label: string; match: (code: string) => boolean }[] = [
  { key: 'user', label: 'Người dùng', match: (code) => code.startsWith('USER_') },
  { key: 'role', label: 'Vai trò', match: (code) => code.startsWith('ROLE_') },
  {
    key: 'permission',
    label: 'Quyền',
    match: (code) => code.startsWith('PERMISSION_'),
  },
  {
    key: 'api-rule',
    label: 'Cấu hình API',
    match: (code) => code.startsWith('API_RULE_'),
  },
  {
    key: 'session',
    label: 'Phiên sản xuất',
    match: (code) => code.startsWith('SESSION_'),
  },
  {
    key: 'approval',
    label: 'Phê duyệt',
    match: (code) => code.startsWith('APPROVAL_'),
  },
];

export function groupPermissions(items: PermissionDto[]): PermissionGroup[] {
  const used = new Set<number>();
  const groups: PermissionGroup[] = [];

  for (const group of PERMISSION_GROUP_ORDER) {
    const matched = items.filter((item) => group.match(item.code ?? ''));
    if (matched.length === 0) {
      continue;
    }
    for (const item of matched) {
      used.add(item.id);
    }
    groups.push({ key: group.key, label: group.label, items: matched });
  }

  const other = items.filter((item) => !used.has(item.id));
  if (other.length > 0) {
    groups.push({ key: 'other', label: 'Khác', items: other });
  }
  return groups;
}
