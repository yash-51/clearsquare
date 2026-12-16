import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getPublicViewer } from '@/features/publishing/queries';
import BuyerViewer from '@/features/viewer/components/buyer-viewer';
import { ProjectMapUnavailable } from '@/features/viewer/components/project-map-unavailable';
import { requireAccess } from '@/features/auth/session';
import { supportsPhaseTwo } from '@/features/viewer/phase-two-placement';
import { observeOperation } from '@/features/operations/observations';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Explore the property · ClearSquare',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};
export default async function PublicBuyerPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicId: string }>;
  searchParams: Promise<{ editPhase2?: string }>;
}) {
  const started = performance.now();
  const { publicId } = await params;
  const editing = (await searchParams).editPhase2 === '1';
  const viewer = await getPublicViewer(publicId, !editing).catch((error: unknown) => {
    if (!editing)
      observeOperation(publicId, null, 'buyer_link', 'unavailable', performance.now() - started);
    throw error;
  });
  if (!viewer) notFound();
  if (viewer.data.buyerVisibility?.mapDisabledForTesting)
    return <ProjectMapUnavailable name={viewer.data.project.name} />;
  let canAdjustPhaseTwo = false;
  if (editing) {
    const { isPlatformAdmin } = await requireAccess();
    if (!isPlatformAdmin || !viewer.mapAccess || !supportsPhaseTwo(viewer.data)) notFound();
    canAdjustPhaseTwo = true;
  }
  if (!editing)
    observeOperation(
      publicId,
      viewer.data.publication!.editionId,
      'buyer_link',
      'ok',
      performance.now() - started,
    );
  return (
    <BuyerViewer
      key={viewer.data.publication!.editionId}
      {...viewer}
      canAdjustPhaseTwo={canAdjustPhaseTwo}
    />
  );
}
