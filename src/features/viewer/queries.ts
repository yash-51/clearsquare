import 'server-only';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { readQuery } from '@/lib/supabase/read-query';
import { readProject } from '@/features/projects/read-project';
import { buildViewerData } from './model';
import { visualEvidenceSchema } from '@/features/alignment/visual-model';
import { mapPreviewBudget } from '@/features/maps/budget';
import { isGoogleMapsConfigured } from '@/features/maps/server';
import type { ViewerMapAccess } from './map-access';
export async function getPrivateViewer(projectId: string, revisionId: string) {
  if (!z.uuid().safeParse(revisionId).success) notFound();
  const {
    supabase,
    project,
    isPlatformAdmin,
    result: results,
  } = await readProject(projectId, async (supabase) => {
    const [revision, plots, amenities, nearby, files, inventory, prices] = await Promise.all([
      readQuery(() =>
        supabase
          .from('layout_revisions')
          .select('*')
          .eq('project_id', projectId)
          .eq('id', revisionId)
          .maybeSingle(),
      ),
      readQuery(() =>
        supabase
          .from('plot_geometries')
          .select('*')
          .eq('project_id', projectId)
          .eq('layout_revision_id', revisionId),
      ),
      readQuery(() =>
        supabase
          .from('amenities')
          .select('*')
          .eq('project_id', projectId)
          .eq('is_active', true)
          .order('name'),
      ),
      readQuery(() =>
        supabase
          .from('nearby_places')
          .select('*')
          .eq('project_id', projectId)
          .eq('is_active', true)
          .order('name'),
      ),
      readQuery(() =>
        supabase
          .from('project_files')
          .select('*')
          .eq('project_id', projectId)
          .neq('kind', 'source')
          .eq('publish_requested', true)
          .eq('upload_status', 'ready')
          .is('archived_at', null),
      ),
      readQuery(() => supabase.from('plot_inventory').select('*').eq('project_id', projectId)),
      readQuery(() => supabase.from('plot_prices').select('*').eq('project_id', projectId)),
    ]);
    return { revision, plots, amenities, nearby, files, inventory, prices };
  });
  const { revision, plots, amenities, nearby, files, inventory, prices } = results;
  const failures = Object.entries(results).flatMap(([query, result]) =>
    result.error ? [{ query, code: result.error.code, status: result.status }] : [],
  );
  if (failures.length) {
    console.error('private_viewer_query_failed', JSON.stringify({ failures }));
    throw new Error('The project preview could not be loaded.');
  }
  if (
    !revision.data ||
    !['ready_for_review', 'reviewed'].includes(revision.data.status) ||
    revision.data.validation_report.errors.length
  )
    notFound();
  let mapAccess: ViewerMapAccess | null = null;
  if (isPlatformAdmin && isGoogleMapsConfigured()) {
    const [draft, budget] = await Promise.all([
      supabase
        .from('layout_alignment_drafts')
        .select('evidence')
        .eq('project_id', projectId)
        .eq('layout_revision_id', revisionId)
        .eq('evidence->>format', 'apexplot-visual-placement-v1')
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle(),
      mapPreviewBudget(supabase, 'status').catch(() => null),
    ]);
    const evidence = visualEvidenceSchema.safeParse(draft.data?.evidence);
    if (!draft.error && evidence.success)
      mapAccess = { placement: evidence.data.transform, budget };
  }
  const data = buildViewerData(
    project,
    revision.data,
    plots.data!,
    amenities.data!,
    nearby.data!,
    files.data!,
    inventory.data!,
    prices.data!,
  );
  return { data, mapAccess };
}
