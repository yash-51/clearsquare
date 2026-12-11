import type { Membership } from '@/lib/supabase/database.types';

export type Access = { isPlatformAdmin: boolean; memberships: Membership[] };

export function canManageOrganisation(access: Access, organisationId: string): boolean {
  return (
    access.isPlatformAdmin ||
    access.memberships.some(
      (membership) => membership.organisation_id === organisationId && membership.role === 'owner',
    )
  );
}

export function canInviteRole(
  access: Access,
  organisationId: string,
  role: 'owner' | 'sales',
): boolean {
  return (
    canManageOrganisation(access, organisationId) && (role === 'sales' || access.isPlatformAdmin)
  );
}
