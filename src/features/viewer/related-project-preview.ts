import 'server-only';
import type { PublicSnapshot } from '@/features/publishing/model';
import { readPublicSnapshot } from '@/features/publishing/queries';
import type { RelatedBuyerProject } from './related-project';

const shivShrusti = '39fda00f-39c2-47a5-a77d-4c5b87b52d19';
const sahyadri = '3223359e-d19b-4133-8e20-82a5b642d7b6';

export async function previewRelatedProject(
  sourceId: string,
  developerName: string,
  savedPublicId?: string,
): Promise<RelatedBuyerProject | undefined> {
  const publicId = savedPublicId ??
    (process.env.NODE_ENV === 'development' && sourceId === shivShrusti ? sahyadri : undefined);
  if (!publicId) return;
  const snapshot: PublicSnapshot | null = await readPublicSnapshot(publicId).catch(() => null);
  if (!snapshot) return;
  return {
    publicId: snapshot.publicId,
    name: snapshot.data.project.name,
    location: snapshot.data.project.location_label,
    developerName: !savedPublicId && sourceId === shivShrusti ? "Shubhlaxmi Developers" : developerName,
    photoId: snapshot.data.assets.find(({ kind }) => kind === 'photo')?.id ?? null,
  };
}
