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
import { layoutDecorationSchema } from './layout-decoration';
export async function getPrivateViewer(
  projectId: string,
  revisionId: string,
  includeEditor = false,
) {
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
  const mapDisabledForTesting = project.map_disabled_for_testing === true;
  const configured = !mapDisabledForTesting && isGoogleMapsConfigured();
  const editorEnabled = !mapDisabledForTesting && isPlatformAdmin && includeEditor;
  const [decoration, visual, budget, latest] = await Promise.all([
    supabase
      .from('layout_decorations')
      .select('version,decoration')
      .eq('revision_id', revisionId)
      .maybeSingle(),
    isPlatformAdmin && (configured || editorEnabled)
      ? supabase
          .from('layout_alignment_drafts')
          .select('evidence')
          .eq('project_id', projectId)
          .eq('layout_revision_id', revisionId)
          .eq('evidence->>format', 'apexplot-visual-placement-v1')
          .order('version', { ascending: false })
          .limit(1)
          .maybeSingle()
      : null,
    isPlatformAdmin && configured ? mapPreviewBudget(supabase, 'status').catch(() => null) : null,
    editorEnabled
      ? supabase
          .from('layout_alignment_drafts')
          .select('id')
          .eq('project_id', projectId)
          .eq('layout_revision_id', revisionId)
          .order('version', { ascending: false })
          .limit(1)
          .maybeSingle()
      : null,
  ]);
  if (editorEnabled && (latest?.error || visual?.error))
    throw new Error('Could not load the existing placement.');
  const decorationUnavailable =
    decoration.error?.code === 'PGRST205' || decoration.error?.code === '42P01';
  if (decoration.error && !decorationUnavailable)
    throw new Error('Could not load the layout assets.');
  const parsedDecoration = layoutDecorationSchema.safeParse(decoration.data?.decoration);
  const evidence = visualEvidenceSchema.safeParse(visual?.data?.evidence);
  const mapAccess: ViewerMapAccess | null =
    configured && !visual?.error && evidence.success
      ? { placement: evidence.data.transform, budget }
      : null;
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
  if (parsedDecoration.success) data.layoutDecoration = parsedDecoration.data;
  const editor = editorEnabled
    ? {
        projectId,
        revisionId,
        layout: revision.data.local_features,
        configured,
        initialBudget: budget,
        requestKey: crypto.randomUUID(),
        expectedDraftId: latest?.data?.id ?? null,
        saved: evidence.data ?? null,
        initialFocus:
          project.entrance_latitude !== null && project.entrance_longitude !== null
            ? { latitude: project.entrance_latitude, longitude: project.entrance_longitude }
            : null,
      }
    : null;
  return {
    mapDisabledForTesting,
    data,
    mapAccess,
    editor,
    isPlatformAdmin,
    decorationVersion: decoration.data?.version ?? null,
    decorationUnavailable,
  };
}
