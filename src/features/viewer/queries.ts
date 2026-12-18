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
import { shivShrustiDecoration } from './shivshrusti-landscaping';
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
  const editorEnabled = isPlatformAdmin && includeEditor;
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
  let viewerRevision = revision.data;
  if (
    process.env.NODE_ENV === 'development' &&
    revisionId === '45e8714c-54a6-4ca7-b061-6366660aab07'
  ) {
    // Exercise the manual-import schema locally without editing or publishing the saved layout.
    const [{ default: edgeExample }, { parseLayout }] = await Promise.all([
      import('@/fixtures/sahyadri-edge-examples.json'),
      import('@/features/layouts/validation'),
    ]);
    const examples = new Map(
      parseLayout(JSON.stringify(edgeExample)).plots.map((plot) => [plot.key, plot]),
    );
    const layout = viewerRevision.local_features;
    viewerRevision = {
      ...viewerRevision,
      local_features: {
        ...layout,
        plots: layout.plots.map((plot) => {
          const example = examples.get(plot.key);
          if (
            !example ||
            plot.edge_measurements ||
            JSON.stringify(plot.ring) !== JSON.stringify(example.ring)
          )
            return plot;
          return { ...plot, edge_measurements: example.edge_measurements };
        }),
      },
    };
  }
  const data = buildViewerData(
    project,
    viewerRevision,
    plots.data!,
    amenities.data!,
    nearby.data!,
    files.data!,
    inventory.data!,
    prices.data!,
  );
  data.buyerVisibility = {
    status: project.buyer_show_status !== false,
    enquiries: project.buyer_show_enquiries !== false,
    about: project.buyer_show_about !== false,
    introAnimation: project.buyer_show_intro_animation !== false,
    mapDisabledForTesting,
  };
  if (project.buyer_related_project_id || (process.env.NODE_ENV === 'development' && project.buyer_related_project_id === undefined)) {
    const selected = project.buyer_related_project_id
      ? await supabase.from('projects').select('public_id').eq('id', project.buyer_related_project_id)
          .eq('organisation_id', project.organisation_id).maybeSingle()
      : null;
    if (!project.buyer_related_project_id || selected?.data?.public_id) {
      const { previewRelatedProject } = await import('./related-project-preview');
      data.relatedProject = await previewRelatedProject(
        project.id,
        project.buyer_developer_name ?? project.contact_name,
        selected?.data?.public_id,
      );
    }
  }
  if (parsedDecoration.success) data.layoutDecoration = parsedDecoration.data;
  data.layoutDecoration = shivShrustiDecoration(data);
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
    data,
    mapAccess,
    mapDisabledForTesting,
    editor,
    isPlatformAdmin,
    decorationVersion: decoration.data?.version ?? null,
    decorationUnavailable,
  };
}
