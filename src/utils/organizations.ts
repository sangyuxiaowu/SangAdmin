import type { OrganizationDto, OrganizationOption } from '../api/contracts';

export const flattenOrganizations = (nodes: OrganizationDto[]): OrganizationDto[] =>
  nodes.flatMap(node => [node, ...flattenOrganizations(node.children)]);

export const organizationDescendantIds = (nodes: OrganizationDto[], id: string): Set<string> => {
  const ids = new Set([id]);
  for (const current of ids)
    nodes.filter(node => node.parentId === current).forEach(node => ids.add(node.id));
  return ids;
};

export const transferDestinations = (options: OrganizationOption[], allowed: string[], sourceId: string | null | undefined, administrator: boolean) =>
  options.filter(option => option.id !== sourceId && option.isEffectivelyEnabled && allowed.includes(option.id) && (!administrator || option.isRoot));
