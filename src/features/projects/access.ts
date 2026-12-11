import 'server-only';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requireAccess } from '@/features/auth/session';
import { canManageOrganisation } from '@/features/auth/access';
import { getProject } from './queries';
export async function requireProject(id: string, manage = false) {
  if (!z.uuid().safeParse(id).success) notFound();
  // Both reads use the verified session and RLS. Neither needs to wait for the other.
  const [context, project] = await Promise.all([requireAccess(), getProject(id)]);
  if (!project || (manage && !canManageOrganisation(context, project.organisation_id))) notFound();
  return {
    ...context,
    project,
    canManage: canManageOrganisation(context, project.organisation_id),
  };
}
