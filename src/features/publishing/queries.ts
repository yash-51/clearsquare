import 'server-only';
import { z } from 'zod';
import { createPublicSupabaseClient } from '@/lib/supabase/public';
import { publicSnapshotSchema } from './model';
import { inventorySnapshotSchema, mergeInventory } from '@/features/viewer/live-inventory-model';
import type { ViewerData } from '@/features/viewer/model';
import { shivShrustiDecoration } from '@/features/viewer/shivshrusti-landscaping';
import { phaseTwoPlacementSchema, supportsPhaseTwo } from '@/features/viewer/phase-two-placement';
import { observeOperation } from '@/features/operations/observations';
export async function readPublicSnapshot(publicId: string) {
  if (!z.uuid().safeParse(publicId).success) return null;
  const result = await createPublicSupabaseClient().rpc('published_project', {
    public_key: publicId,
  });
  if (result.error) throw new Error('Buyer page temporarily unavailable.');
  if (!result.data) return null;
  return publicSnapshotSchema.parse(result.data);
}
export async function getPublicViewer(publicId: string, recordAvailability: boolean) {
  const snapshot = await readPublicSnapshot(publicId);
  if (!snapshot) return null;
  const placement = snapshot.data.buyerVisibility?.mapDisabledForTesting
    ? null
    : snapshot.placement;
  const client = createPublicSupabaseClient();
  const edition = {
    public_key: publicId,
    edition_id: snapshot.publicationId,
  };
  const [result, phaseTwo] = await Promise.all([
    client.rpc('published_inventory', edition),
    placement && supportsPhaseTwo(snapshot.data)
      ? client.rpc('published_phase_two_placement', edition)
      : null,
  ]);
  let data: ViewerData;
  try {
    if (result.error) throw new Error('Availability temporarily unavailable.');
    const inventory = inventorySnapshotSchema.parse(result.data);
    data = mergeInventory(
      {
        ...snapshot.data,
        publication: { publicId, editionId: snapshot.publicationId },
        inventoryCheckedAt: inventory.checked_at,
      },
      inventory,
    );
  } catch (error) {
    if (recordAvailability && result.error?.code !== '42501')
      observeOperation(publicId, snapshot.publicationId, 'availability', 'unavailable');
    throw error;
  }
  if (process.env.NODE_ENV === 'development' && data.relatedProject === undefined) {
    const { previewRelatedProject } = await import('@/features/viewer/related-project-preview');
    data.relatedProject = await previewRelatedProject(data.project.id, data.project.contact_name);
  }
  data.layoutDecoration = shivShrustiDecoration(data);
  if (recordAvailability) observeOperation(publicId, snapshot.publicationId, 'availability', 'ok');
  return {
    data,
    phaseTwoPlacement: phaseTwoPlacementSchema.safeParse(phaseTwo?.data).data,
    mapAccess: placement
      ? { placement, budget: null, publicId, editionId: snapshot.publicationId }
      : null,
  };
}
