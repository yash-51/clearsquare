import type { Metadata } from 'next';
import { getPrivateViewer } from '@/features/viewer/queries';
import BuyerViewer from '@/features/viewer/components/buyer-viewer';
import { previewInventory } from '@/features/viewer/sample-inventory';
export const metadata: Metadata = {
  title: 'Private project preview · ClearSquare',
  description: 'Private preview of a prepared project layout.',
  robots: { index: false, follow: false },
};
export default async function PreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; revisionId: string }>;
  searchParams: Promise<{ sample?: string }>;
}) {
  const { id, revisionId } = await params;
  const { data, mapAccess } = await getPrivateViewer(id, revisionId);
  const preview = previewInventory(data, process.env.NODE_ENV, (await searchParams).sample === '1');
  return (
    <BuyerViewer
      key={`${id}:${revisionId}:${Boolean(preview.sampleInventory)}`}
      data={preview}
      mapAccess={mapAccess}
    />
  );
}
