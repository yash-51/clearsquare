import Link from 'next/link';
import { requireProject } from '@/features/projects/access';
import { getPrivateViewer } from '@/features/viewer/queries';
import BuyerViewer from '@/features/viewer/components/buyer-viewer';
import { ProjectMapUnavailable } from '@/features/viewer/components/project-map-unavailable';

export default async function AdminMapPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireProject(id, true);
  const { data: revision, error } = await supabase
    .from('layout_revisions')
    .select('id')
    .eq('project_id', id)
    .in('status', ['ready_for_review', 'reviewed'])
    .filter('validation_report->errors', 'eq', '[]')
    .order('revision_number', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error('The admin map could not be loaded.');
  if (!revision)
    return (
      <p>
        Prepare a valid layout first.{' '}
        <Link href={`/dashboard/projects/${id}/layout`}>Open Layout</Link>
      </p>
    );
  const { data, mapAccess, mapDisabledForTesting } = await getPrivateViewer(id, revision.id);
  if (mapDisabledForTesting) return <ProjectMapUnavailable name={data.project.name} />;
  return <BuyerViewer managementMap data={data} mapAccess={mapAccess} />;
}
