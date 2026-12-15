import { ulid } from 'ulid';
import type { OrgNode } from '../types';
import { DEFAULT_ORG_TREE } from '$mock';
import type { ApiResponse, OrganizationAccessOptions, OrganizationDto, OrganizationRequest, OrganizationScopeSettings, OrganizationTypeDto, RoleDto, UserDto } from './contracts';

const ok = <T>(data: T): ApiResponse<T> => ({ code: 0, msg: 'success', data });
const flatten = (nodes: OrgNode[]): OrgNode[] => nodes.flatMap(node => [node, ...flatten(node.children ?? [])]);
const source = flatten(DEFAULT_ORG_TREE);
export const mockOrganizations: OrganizationDto[] = source.map(node => ({
  id: node.id, code: node.code, name: node.name, typeCode: node.type, parentId: node.parentId,
  leaderUserId: null, sortOrder: node.orderNum, description: node.description ?? null, isEnabled: node.status === 'active',
  isEffectivelyEnabled: node.status === 'active', isRoot: !node.parentId, concurrencyStamp: ulid(), memberCount: 0, children: [],
}));
const types: OrganizationTypeDto[] = [...new Set(source.map(node => node.type))]
  .map(code => ({ code, name: code, isEnabled: true }));
const settings = new Map<string, OrganizationScopeSettings>();
const active = (id: string | null): boolean => {
  const visited = new Set<string>();
  while (id) {
    const node = mockOrganizations.find(item => item.id === id);
    if (!node?.isEnabled || visited.has(id)) return false;
    if (node.isRoot) return true;
    visited.add(id); id = node.parentId;
  }
  return false;
};
const descendants = (id: string): Set<string> => {
  const ids = new Set([id]);
  for (const current of ids)
    mockOrganizations.filter(node => node.parentId === current).forEach(node => ids.add(node.id));
  return ids;
};
export const createMockOrganizationApi = (users: UserDto[], roles: RoleDto[], current: () => UserDto | null) => ({
  getOrganizationAccess(): ApiResponse<OrganizationAccessOptions> {
    const user = current();
    if (!user) throw new Error('请先登录');
    const actions = ['organizations.read', 'organizations.create', 'organizations.update', 'organizations.status', 'organizations.delete',
      'users.read', 'users.create', 'users.update', 'users.status', 'users.delete', 'users.password', 'users.transfer', 'users.authorization',
      'roles.create', 'roles.update', 'roles.delete'];
    const permissions: Record<string, string[]> = {};
    for (const action of actions) {
      const assignedRoles = roles.filter(role => user.roles.some(link => link.id === role.id));
      const grants = [...(user.permissions.includes(action) ? settings.get(`users/${user.id}`)?.assignments ?? [] : []),
        ...assignedRoles.filter(role => role.permissions.includes(action)).flatMap(role => settings.get(`roles/${role.id}`)?.assignments ?? [])];
      permissions[action] = user.isAdministrator ? mockOrganizations.map(node => node.id) :
        [...new Set(grants.filter(grant => grant.permissionCode === action).flatMap(grant =>
          grant.scope === 4 ? mockOrganizations.map(node => node.id) :
            grant.scope === 3 ? grant.organizationIds :
              grant.scope === 2 ? [...descendants(user.organizationId!)] : [user.organizationId!]))];
    }
    const visible = new Set(Object.values(permissions).flat());
    return ok({
      organizations: mockOrganizations.filter(node => visible.has(node.id)).map(node => ({
        id: node.id, code: node.code, name: node.name, isRoot: node.isRoot, isEffectivelyEnabled: active(node.id),
      })),
      permissions, globalPermissions: actions.filter(action => mockOrganizations.every(node => permissions[action].includes(node.id))),
    });
  },
  getOrganizations(): ApiResponse<OrganizationDto[]> {
    const allowed = this.getOrganizationAccess().data.permissions['organizations.read'];
    const nodes = mockOrganizations.filter(node => allowed.includes(node.id)).map(node => ({
      ...node, isEffectivelyEnabled: active(node.id), memberCount: users.filter(user => user.organizationId === node.id).length,
      children: [] as OrganizationDto[],
    }));
    nodes.forEach(node => nodes.find(parent => parent.id === node.parentId)?.children.push(node));
    return ok(nodes.filter(node => !nodes.some(parent => parent.id === node.parentId)));
  },
  saveOrganization(id: string | null, body: OrganizationRequest): ApiResponse<OrganizationDto> {
    const existing = mockOrganizations.find(node => node.id === id);
    if (id && (!existing || existing.concurrencyStamp !== body.concurrencyStamp)) throw new Error('机构版本已变化，请刷新');
    if (mockOrganizations.some(node => node.id !== id && node.code.toLowerCase() === body.code.toLowerCase())) throw new Error('机构编码重复');
    if (existing?.isRoot ? body.parentId !== null : !body.parentId) throw new Error('根机构不可移动，普通机构必须选择上级');
    if (id && body.parentId && descendants(id).has(body.parentId)) throw new Error('不能形成组织环');
    const node: OrganizationDto = { id: id ?? ulid(), isEnabled: true, isEffectivelyEnabled: true, isRoot: false, memberCount: 0, children: [], ...existing, ...body, concurrencyStamp: ulid() };
    if (existing) Object.assign(existing, node); else mockOrganizations.push(node);
    users.filter(user => user.organizationId === node.id).forEach(user => { user.organizationName = node.name; });
    return ok(node);
  },
  setOrganizationStatus(node: OrganizationDto, isEnabled: boolean): ApiResponse<OrganizationDto> {
    const currentNode = mockOrganizations.find(item => item.id === node.id);
    if (!currentNode || currentNode.concurrencyStamp !== node.concurrencyStamp) throw new Error('机构版本已变化');
    if (node.isRoot && !isEnabled) throw new Error('根机构不可停用');
    Object.assign(currentNode, { isEnabled, concurrencyStamp: ulid() });
    return ok(currentNode);
  },
  deleteOrganization(node: OrganizationDto): ApiResponse<unknown> {
    if (node.isRoot || mockOrganizations.some(item => item.parentId === node.id) || users.some(user => user.organizationId === node.id)) throw new Error('不能删除根机构或非空机构');
    const index = mockOrganizations.findIndex(item => item.id === node.id && item.concurrencyStamp === node.concurrencyStamp);
    if (index < 0) throw new Error('机构版本已变化');
    mockOrganizations.splice(index, 1); return ok({ id: node.id });
  },
  getOrganizationTypes: () => ok(types.map(type => ({ ...type }))),
  saveOrganizationType(body: OrganizationTypeDto, create: boolean): ApiResponse<unknown> {
    const existing = types.find(type => type.code.toLowerCase() === body.code.toLowerCase());
    if (create && existing) throw new Error('类型编码重复');
    if (!create && !existing) throw new Error('类型不存在');
    if (existing) Object.assign(existing, body); else types.push({ ...body });
    return ok(body);
  },
  deleteOrganizationType(code: string): ApiResponse<unknown> {
    if (mockOrganizations.some(node => node.typeCode === code)) throw new Error('类型已被机构引用');
    const index = types.findIndex(type => type.code === code);
    if (index < 0) throw new Error('类型不存在');
    types.splice(index, 1); return ok({ code });
  },
  transferUser(id: string, organizationId: string, concurrencyStamp: string): ApiResponse<UserDto> {
    const user = users.find(user => user.id === id);
    const node = mockOrganizations.find(node => node.id === organizationId);
    if (!user || user.concurrencyStamp !== concurrencyStamp) throw new Error('用户版本已变化');
    if (!node || !active(node.id)) throw new Error('目标机构不可用');
    if (user.isAdministrator && !node.isRoot) throw new Error('超级管理员不能调离根机构');
    Object.assign(user, { organizationId, organizationName: node.name, concurrencyStamp: ulid() });
    mockOrganizations.filter(node => node.leaderUserId === id).forEach(node => { node.leaderUserId = null; node.concurrencyStamp = ulid(); });
    return ok(user);
  },
  getOrganizationScopes(subject: 'roles' | 'users', id: string): ApiResponse<OrganizationScopeSettings> {
    const key = `${subject}/${id}`;
    if (!settings.has(key)) settings.set(key, { concurrencyStamp: ulid(), assignments: [] });
    return ok(structuredClone(settings.get(key)!));
  },
  saveOrganizationScopes(subject: 'roles' | 'users', id: string, body: OrganizationScopeSettings): ApiResponse<OrganizationScopeSettings> {
    const key = `${subject}/${id}`;
    if (settings.get(key)?.concurrencyStamp !== body.concurrencyStamp) throw new Error('授权版本已变化');
    const updated = { ...structuredClone(body), concurrencyStamp: ulid() };
    settings.set(key, updated); return ok(updated);
  },
});
