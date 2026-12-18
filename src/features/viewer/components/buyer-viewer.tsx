'use client';
import { useLiveInventory } from './use-live-inventory';
import { InventoryFreshness } from './inventory-freshness';
import { useEnquiryPrompt } from '@/features/enquiries/use-enquiry-prompt';
import { buyerViewShareUrl } from '@/features/publishing/buyer-share-url';
import enquiryStyles from '@/features/enquiries/enquiries.module.css';
import type { InventoryStatus } from '@/features/inventory/model';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowUpRight, Layers3, X } from 'lucide-react';
import { BrandLogo } from '@/components/brand-logo';
import { PUBLIC_SITE_ORIGIN } from '@/lib/public-site';
import { freePreviewUrl } from '@/features/landing/content';
import type { ViewerData } from '../model';
import { confirmedNetAreaSqFt, projectDisplayAreaUnit } from '../project-plot-areas';
import type { ViewerMapAccess } from '../map-access';
import { ProjectInformation } from './project-information';
import { PlotDetails } from './plot-details';
import { PlotCard } from './plot-card';
import { ViewerHeader, ViewerActions } from './viewer-controls';
import { PlotBrowser } from './plot-browser';
import { ContactPanel } from './contact-panel';
import { contactLinks, matchingPlots, siteGoogleMapsUrl, validAreaRange } from '../model';
import { plotSizePresets } from '../plot-size-presets';
import styles from '../viewer.module.css';
import chrome from '../viewer-chrome.module.css';
import mobile from '../mobile-interactions.module.css';
import { useDialogViewport } from './use-dialog-viewport';
import { previewBounds } from '@/features/maps/preview-model';
import { mappedNearbyPlaces, type NearbySelection } from '../nearby';
import { getSiteContext } from '../site-context';
import { useBuyerAnalytics } from './use-buyer-analytics';
import { supportsPhaseTwo, type PhaseTwoPlacement } from '../phase-two-placement';
import { usePhaseTwoAdjustment } from './use-phase-two-adjustment';
import { plotStatusPalettes, type PlotStatusPalette } from '../palette';
import type { LayoutDecoration } from '../layout-decoration';
import type { ViewerMapProps } from './viewer-map';
const ViewerMap = dynamic(() => import('./buyer-map'), {
  ssr: false,
  loading: () => (
    <div className={styles.loading} role="status">
      <Layers3 size={28} />
      <p>Preparing the layout…</p>
    </div>
  ),
});
const palettePreferenceKey = 'clearsquare:crystal-city:plot-colours';
type Overlay = 'search' | 'filters' | 'project' | 'contact' | 'plot' | null;
export default function BuyerViewer({
  data: initialData,
  mapAccess = null,
  phaseTwoPlacement,
  canAdjustPhaseTwo = false,
  decoration,
  placementEdit,
  onPlacementPin,
  assetSelection,
  previewIntro = false,
  managementMap = false,
}: {
  data: ViewerData;
  mapAccess?: ViewerMapAccess | null;
  phaseTwoPlacement?: PhaseTwoPlacement;
  canAdjustPhaseTwo?: boolean;
  decoration?: LayoutDecoration;
  placementEdit?: ViewerMapProps['placementEdit'];
  onPlacementPin?: ViewerMapProps['onPlacementPin'];
  assetSelection?: ViewerMapProps['assetSelection'];
  previewIntro?: boolean;
  managementMap?: boolean;
}) {
  const live = useLiveInventory(initialData);
  const statusVisible = !initialData.publication || initialData.buyerVisibility?.status !== false;
  const enquiriesVisible = initialData.buyerVisibility?.enquiries !== false;
  const data = live.data;
  const { project, plots } = data;
  const displayAreaUnit = projectDisplayAreaUnit(data);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const [storageReady, setStorageReady] = useState(false);
  const [overlay, setOverlay] = useState<Overlay>(null);
  const [choosingEnquiryPlot, setChoosingEnquiryPlot] = useState(false);
  const choiceNotice = useRef<HTMLDivElement>(null);
  const [projectSection, setProjectSection] = useState<'menu' | 'amenities' | 'nearby'>('menu');
  const enquiryPrompt = useEnquiryPrompt(project.id, Boolean(overlay) || choosingEnquiryPlot);
  const recordBuyerStep = useBuyerAnalytics(data.publication);
  const dismissEnquiryPrompt = enquiryPrompt.dismiss;
  const enquirySaved = useCallback(
    (reference?: string) => {
      dismissEnquiryPrompt();
      if (reference) recordBuyerStep('enquiry_saved', reference);
    },
    [dismissEnquiryPrompt, recordBuyerStep],
  );
  const [query, setQuery] = useState('');
  const [sizeChoice, setSizeChoice] = useState('any');
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [savedOnly, setSavedOnly] = useState(false);
  const [showStatus, setShowStatus] = useState(managementMap);
  const [statuses, setStatuses] = useState<InventoryStatus[]>([]);
  const [showPlotCard, setShowPlotCard] = useState(false);
  const [nearbySelection, setNearbySelection] = useState<NearbySelection | null>(null);
  const phaseTwoAdjustment = usePhaseTwoAdjustment({
    supported: supportsPhaseTwo(initialData),
    canEdit: canAdjustPhaseTwo,
    published: phaseTwoPlacement,
    publication: data.publication,
  });
  const siteContext = useMemo(
    () => getSiteContext(initialData, phaseTwoAdjustment.saved),
    [initialData, phaseTwoAdjustment.saved],
  );
  const paletteTrial = Boolean(siteContext);
  const [plotPalette, setPlotPalette] = useState<PlotStatusPalette>('sageClay');
  const statusColors = plotStatusPalettes[paletteTrial ? plotPalette : 'original'];
  useEffect(() => {
    if (!paletteTrial) return;
    try {
      if (localStorage.getItem(palettePreferenceKey) === 'original') setPlotPalette('original');
    } catch {
      // The preview still works when browser storage is unavailable.
    }
  }, [paletteTrial]);
  const [toast, setToast] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  useDialogViewport(dialog, Boolean(overlay));
  const returnFocus = useRef<HTMLElement | null>(null);
  const storageKey = `apexplot:shortlist:${project.id}`;
  const selected = plots.find((p) => p.id === selectedId) ?? null;
  const whatsappHref = contactLinks(data, selected).whatsapp;
  const sizePresets = useMemo(() => plotSizePresets(plots, displayAreaUnit), [plots, displayAreaUnit]);
  const sizePreset = sizePresets.find(({ id }) => id === sizeChoice);
  const minimum = sizeChoice === 'custom' ? min : sizePreset?.min ?? '';
  const maximum = sizeChoice === 'custom' ? max : sizePreset?.max ?? '';
  const filtered = useMemo(
    () => matchingPlots(plots, query, minimum, maximum, savedOnly, saved, displayAreaUnit, statuses),
    [plots, query, minimum, maximum, savedOnly, saved, displayAreaUnit, statuses],
  );
  const isFiltering = Boolean(query.trim() || minimum || maximum || savedOnly || statuses.length);
  const invalidRange = !validAreaRange(minimum, maximum);
  const nearbyMapBounds = useMemo(
    () =>
      mapAccess
        ? previewBounds(mapAccess.placement.latitude, mapAccess.placement.longitude)
        : undefined,
    [mapAccess],
  );
  const hasNearbyMap = Boolean(
    nearbyMapBounds && mappedNearbyPlaces(data.nearby, nearbyMapBounds).length,
  );
  function showNearby(id: string | null) {
    setOverlay(null);
    setShowPlotCard(false);
    setNearbySelection((previous) => ({ id, request: (previous?.request ?? 0) + 1 }));
  }
  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(stored))
        setSaved([
          ...new Set(
            stored.filter(
              (id): id is string => typeof id === 'string' && plots.some((p) => p.id === id),
            ),
          ),
        ]);
    } catch {
      /* In-memory shortlist remains usable when storage is unavailable. */
    }
    const readUrl = () => {
      const url = new URL(window.location.href);
      if (!initialData.sampleInventory && url.searchParams.has('sample')) {
        url.searchParams.delete('sample');
        window.history.replaceState(null, '', url);
      }
      setShowPlotCard(false);
      setSelectedId(
        plots.find((p) => p.id === new URLSearchParams(window.location.search).get('plot'))?.id ??
          null,
      );
    };
    readUrl();
    setStorageReady(true);
    window.addEventListener('popstate', readUrl);
    return () => window.removeEventListener('popstate', readUrl);
  }, [storageKey, initialData.plots]);
  useEffect(() => {
    if (storageReady)
      try {
        localStorage.setItem(storageKey, JSON.stringify(saved));
      } catch {
        /* In-memory fallback. */
      }
  }, [saved, storageReady, storageKey]);
  useEffect(() => {
    if (!overlay) {
      dialog.current?.close();
      if (choosingEnquiryPlot) choiceNotice.current?.focus({ preventScroll: true });
      else if (returnFocus.current?.isConnected) returnFocus.current.focus({ preventScroll: true });
      return;
    }
    if (!dialog.current?.open) {
      returnFocus.current = document.activeElement as HTMLElement;
      dialog.current?.showModal();
    }
  }, [overlay, choosingEnquiryPlot]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(t);
  }, [toast]);
  function updateSelection(id: string | null) {
    setNearbySelection(null);
    setSelectedId(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('plot', id);
    else url.searchParams.delete('plot');
    window.history.replaceState(null, '', url);
  }
  function select(id: string | null) {
    updateSelection(id);
    if (id) recordBuyerStep('plot_opened');
    if (choosingEnquiryPlot) {
      openContact();
      return;
    }
    setShowPlotCard(Boolean(id));
    setOverlay(null);
  }
  function openContact() {
    recordBuyerStep('enquiry_opened');
    enquiryPrompt.dismiss();
    setChoosingEnquiryPlot(false);
    setShowPlotCard(false);
    if (enquiriesVisible) setOverlay('contact');
  }
  function chooseEnquiryPlot() {
    setChoosingEnquiryPlot(true);
    setShowPlotCard(false);
    setOverlay(null);
  }
  function toggleSaved(id: string) {
    setSaved((previous) =>
      previous.includes(id) ? previous.filter((v) => v !== id) : [...previous, id],
    );
  }
  function choosePlotPalette(palette: PlotStatusPalette) {
    setPlotPalette(palette);
    setShowStatus(true);
    try {
      localStorage.setItem(palettePreferenceKey, palette);
    } catch {
      // Keep the preference for the current view.
    }
  }
  async function share() {
    try {
      await navigator.clipboard.writeText(
        data.publication
          ? buyerViewShareUrl(data.publication.publicId, window.location.href)
          : window.location.href,
      );
      setToast(
        data.publication
          ? 'Buyer link copied.'
          : 'Private preview link copied. Sign-in is required.',
      );
    } catch {
      setToast('Copy this preview’s address from your browser.');
    }
  }
  const heading =
    overlay === 'search'
      ? 'Find your plot'
      : overlay === 'filters'
        ? 'Refine your selection'
        : overlay === 'project'
          ? project.name
          : overlay === 'plot' && selected
            ? `Plot ${selected.label}`
            : selected
              ? `Enquire about plot ${selected.label}`
              : 'Speak with the developer';
  const mapSelected = selected?.id ?? null;
  return (
    <main
      className={`${styles.viewer} ${chrome.viewer} ${mobile.interactions}`}
      data-nearby={Boolean(nearbySelection)}
      data-public={Boolean(data.publication)}
      data-buyer-edition={data.publication?.editionId}
      data-buyer-plots={data.publication ? data.plots.length : undefined}
      style={{ '--project-accent': project.accent_color } as CSSProperties}
    >
      <ViewerMap
        data={data}
        adminMap={managementMap}
        decoration={decoration}
        placementEdit={placementEdit}
        onPlacementPin={onPlacementPin}
        assetSelection={assetSelection}
        previewIntro={previewIntro}
        phaseTwoAdjustment={phaseTwoAdjustment}
        mapAccess={mapAccess}
        bottomInset={190}
        onAmenities={
          data.amenities.length
            ? () => {
                setProjectSection('amenities');
                setOverlay('project');
              }
            : undefined
        }
        showStatus={statusVisible && showStatus}
        statusColors={statusColors}
        paletteTrial={
          paletteTrial ? { value: plotPalette, onChange: choosePlotPalette } : undefined
        }
        nearbySelection={nearbySelection}
        onNearbySelect={showNearby}
        onNearbyClose={() => setNearbySelection(null)}
        selectedCard={
          !overlay && showPlotCard && selected ? (
            <PlotCard
              yAxis={data.coordinates.yAxis}
              plot={selected}
              unit={displayAreaUnit}
              statusVisible={statusVisible}
              onClose={() => setShowPlotCard(false)}
              onDetails={() => setOverlay('plot')}
            />
          ) : null
        }
        selected={mapSelected}
        saved={saved}
        matches={isFiltering && !invalidRange ? filtered.map((p) => p.id) : null}
        onSelect={(id) => select(id)}
        onExplore={() => setShowPlotCard(false)}
      />
      <div
        className={
          data.publication ? `${styles.previewBar} ${styles.publicBrandBar}` : styles.previewBar
        }
      >
        {!data.publication && (
          <Link href={`/dashboard/projects/${project.id}/layout/${data.revision.id}`}>
            <ArrowLeft size={13} /> Workspace
          </Link>
        )}
        {data.publication ? (
          <>
            <a href={PUBLIC_SITE_ORIGIN} target="_blank" rel="noopener noreferrer">
              <BrandLogo compact /> Powered by ClearSquare
            </a>
            <a
              href={freePreviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.layoutEnquiry}
              aria-label="Get your own layout on WhatsApp"
            >
              Get your own layout <ArrowUpRight size={13} aria-hidden="true" />
            </a>
          </>
        ) : data.sampleInventory ? (
          <Link
            href={`/preview/projects/${project.id}/${data.revision.id}`}
            className={chrome.sampleNotice}
          >
            Demo data · Not live · Use real data
          </Link>
        ) : (
          <span>
            Private preview <i /> Revision {data.revision.number} ·{' '}
            {data.revision.status === 'reviewed' ? 'Plan reviewed' : 'Awaiting plan review'}
          </span>
        )}
      </div>
      <ViewerHeader
        publicPage={Boolean(data.publication)}
        project={project}
        onShare={share}
        onProject={() => {
          setProjectSection('menu');
          setOverlay('project');
        }}
        onSearch={() => setOverlay('search')}
        onFilter={() => setOverlay('filters')}
        locationHref={siteGoogleMapsUrl(project.directionsUrl, mapAccess?.placement)}
        filtering={isFiltering}
        matches={filtered.length}
      />
      {statusVisible && (
        <InventoryFreshness
          publicPage={Boolean(data.publication)}
          live={live}
          sample={Boolean(data.sampleInventory)}
        />
      )}
      {(enquiriesVisible || whatsappHref) && enquiryPrompt.visible && !assetSelection && !placementEdit?.onMove && (
        <aside className={enquiryStyles.prompt} aria-label="Enquiry invitation">
          {enquiriesVisible ? (
            <button onClick={openContact}>Interested in a site visit? Enquire ↗</button>
          ) : whatsappHref ? (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                recordBuyerStep('whatsapp_opened');
                enquiryPrompt.dismiss();
              }}
            >
              Interested in a site visit? Enquire ↗
            </a>
          ) : null}
          <button onClick={enquiryPrompt.dismiss} aria-label="Dismiss enquiry invitation">
            <X size={16} />
          </button>
        </aside>
      )}
      <ViewerActions
        statusVisible={statusVisible}
        enquiriesVisible={enquiriesVisible}
        plots={plots}
        showStatus={statusVisible && showStatus}
        statusColors={statusColors}
        onStatus={() => setShowStatus((current) => !current)}
        onProject={() => {
          setProjectSection('menu');
          setOverlay('project');
        }}
        onEnquire={openContact}
        whatsappHref={whatsappHref}
        onWhatsApp={() => recordBuyerStep('whatsapp_opened')}
        selectedLabel={selected?.label}
        nearbyActive={Boolean(nearbySelection)}
        onNearby={
          data.nearby.length && !choosingEnquiryPlot
            ? () => {
                if (!hasNearbyMap) {
                  setProjectSection('nearby');
                  setOverlay('project');
                } else if (nearbySelection) setNearbySelection(null);
                else showNearby(null);
              }
            : undefined
        }
      />
      {choosingEnquiryPlot && !overlay && (
        <div
          ref={choiceNotice}
          tabIndex={-1}
          className={enquiryStyles.mapChoice}
          role="region"
          aria-label="Choose enquiry plot on map"
        >
          <span>Tap a plot to enquire</span>
          <button type="button" onClick={openContact}>
            Cancel
          </button>
        </div>
      )}
      {toast && (
        <p className={styles.toast} role="status">
          {toast}
        </p>
      )}
      <dialog
        ref={dialog}
        className={`${styles.dialog} ${mobile.dialog}`}
        onCancel={() => setOverlay(null)}
        onClose={() => {
          if (overlay) setOverlay(null);
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) setOverlay(null);
        }}
        aria-labelledby="viewer-dialog-title"
      >
        <div className={styles.dialogHeader}>
          <div>
            <p>{overlay === 'project' ? 'PROJECT INFORMATION' : 'EXPLORE THE PROJECT'}</p>
            <h2 id="viewer-dialog-title">{heading}</h2>
          </div>
          <button
            className={styles.iconButton}
            aria-label="Close panel"
            onClick={() => setOverlay(null)}
          >
            <X size={20} />
          </button>
        </div>
        <div className={styles.dialogBody}>
          {(overlay === 'search' || overlay === 'filters') && (
            <PlotBrowser
              statusVisible={statusVisible}
              mode={overlay}
              unit={displayAreaUnit}
              sizePresets={sizePresets}
              sizeChoice={sizePreset?.id ?? (sizeChoice === "custom" ? "custom" : "any")}
              setSizeChoice={setSizeChoice}
              filtered={filtered}
              query={query}
              min={min}
              max={max}
              savedOnly={savedOnly}
              invalidRange={invalidRange}
              statuses={statuses}
              statusColors={statusColors}
              setStatuses={setStatuses}
              setQuery={setQuery}
              setMin={setMin}
              setMax={setMax}
              setSavedOnly={setSavedOnly}
              onSelect={select}
              onMode={setOverlay}
              onApply={() => setOverlay(null)}
            />
          )}
          {overlay === 'project' && (
            <ProjectInformation
              data={data}
              initialSection={projectSection}
              nearbyMapBounds={nearbyMapBounds}
              onShowNearby={mapAccess ? showNearby : undefined}
            />
          )}
          {enquiriesVisible && (overlay === 'contact' || choosingEnquiryPlot) && (
            <div hidden={overlay !== 'contact'}>
              <ContactPanel
                data={data}
                selected={selected}
                onChoosePlot={chooseEnquiryPlot}
                onClearPlot={() => updateSelection(null)}
                onSaved={enquirySaved}
              />
            </div>
          )}
          {overlay === 'plot' && selected && (
            <PlotDetails
              yAxis={data.coordinates.yAxis}
              statusVisible={statusVisible}
              enquiriesVisible={enquiriesVisible}
              plot={selected}
              sampleInventory={Boolean(data.sampleInventory)}
              unit={displayAreaUnit}
              netAreaSqFt={confirmedNetAreaSqFt(data, selected)}
              saved={saved.includes(selected.id)}
              outsideFilter={isFiltering && !filtered.some((p) => p.id === selected.id)}
              onSave={() => toggleSaved(selected.id)}
              onEnquire={openContact}
            />
          )}
        </div>
      </dialog>
    </main>
  );
}
