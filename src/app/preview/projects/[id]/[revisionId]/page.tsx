import type { Metadata } from 'next';
import Link from 'next/link';
import { getPrivateViewer } from '@/features/viewer/queries';
import BuyerViewer from '@/features/viewer/components/buyer-viewer';
import { previewInventory } from '@/features/viewer/sample-inventory';
import { BuyerLayoutStudio } from '@/features/viewer/components/buyer-layout-studio';
import studio from '@/features/viewer/components/buyer-layout-studio.module.css';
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
  searchParams: Promise<{ sample?: string; editLayout?: string }>;
}) {
  const { id, revisionId } = await params;
  const query = await searchParams;
  const { data, mapAccess, editor, isPlatformAdmin, decorationVersion, decorationUnavailable, mapDisabledForTesting } =
    await getPrivateViewer(id, revisionId, query.editLayout === '1');
  const preview = previewInventory(data, process.env.NODE_ENV, query.sample === '1');
  if (editor)
    return (
      <BuyerLayoutStudio
        key={revisionId}
        data={preview}
        mapAccess={mapAccess}
        editor={editor}
        imageryPaused={mapDisabledForTesting}
        decorationVersion={decorationVersion}
        decorationUnavailable={decorationUnavailable}
      />
    );
  const editorLink = isPlatformAdmin && (
    <Link href={`/preview/projects/${id}/${revisionId}?editLayout=1`}>
      Adjust layout on buyer map
    </Link>
  );
  const previewKey = `${id}:${revisionId}:${Boolean(preview.sampleInventory)}`;
  if (process.env.NODE_ENV === 'development') {
    const { LocalPreviewViewer } = await import(
      '@/features/viewer/components/local-preview-viewer'
    );
    return (
      <LocalPreviewViewer key={previewKey} data={preview} mapAccess={mapAccess} previewIntro>
        {editorLink}
      </LocalPreviewViewer>
    );
  }
  return (
    <>
      <BuyerViewer
        key={previewKey}
        data={preview}
        mapAccess={mapAccess}
        previewIntro
      />
      {editorLink && <div className={studio.tools}>{editorLink}</div>}
    </>
  );
}
