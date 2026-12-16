import type { ComponentProps } from 'react';
import { requireAccess } from '@/features/auth/session';
import { ProjectNavLinks } from './project-nav-links';

export async function ProjectNav(
  props: Omit<ComponentProps<typeof ProjectNavLinks>, 'showControls'>,
) {
  const { isPlatformAdmin } = await requireAccess();
  return <ProjectNavLinks {...props} showControls={isPlatformAdmin} />;
}
