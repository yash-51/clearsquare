import {
  ArrowUpRight,
  ChevronUp,
  ClipboardPenLine,
  Layers3,
  MapPin,
  MapPinned,
  MapPinHouse,
  MessageCircle,
  Search,
  Share2,
  SlidersHorizontal,
} from 'lucide-react';
import { inventoryLabels, inventoryStatuses } from '@/features/inventory/model';
import type { ViewerData, ViewerPlot } from '../model';
import styles from '../viewer-chrome.module.css';
import { projectIdentity } from '../project-identity';
import type { PlotStatusColors } from '../palette';

export function ViewerHeader({
  project,
  publicPage = false,
  filtering,
  matches,
  onShare,
  onProject,
  onSearch,
  onFilter,
  locationHref,
}: {
  project: ViewerData['project'];
  publicPage?: boolean;
  filtering: boolean;
  matches: number;
  onShare: () => void;
  onProject: () => void;
  onSearch: () => void;
  onFilter: () => void;
  locationHref: string | null;
}) {
  const identity = projectIdentity(project.name);
  return (
    <>
      <header className={styles.header}>
        <div className={styles.identity}>
          <span className={styles.brandIcon}>
            <Layers3 size={27} />
          </span>
          <div className={styles.identityText}>
            <h1 title={project.name}>
              <button onClick={onProject} aria-label={`About ${project.name}`}>
                {identity.name}
              </button>
            </h1>
            {identity.phase && <small className={styles.phase}>{identity.phase}</small>}
            {project.location_label && (
              <span>
                <MapPin size={12} />
                {project.location_label}
              </span>
            )}
          </div>
        </div>
        <div className={styles.headerButtons}>
          <button
            aria-label={publicPage ? 'Copy buyer link' : 'Copy private preview link'}
            onClick={onShare}
          >
            <Share2 size={20} />
          </button>
        </div>
      </header>
      <div className={styles.searchBar}>
        <button
          onClick={onSearch}
          aria-label={filtering ? `Find plots, ${matches} matches` : 'Find a plot number'}
        >
          <Search size={20} />
          <span>
            {filtering
              ? `${matches} matching ${matches === 1 ? 'plot' : 'plots'}`
              : 'Find a plot number'}
          </span>
        </button>
        <button onClick={onFilter} aria-label="Filter plots" aria-pressed={filtering}>
          <SlidersHorizontal size={20} />
          {filtering && <i />}
        </button>
      </div>
      {locationHref && (
        <a
          className={styles.locationButton}
          href={locationHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Locate on Google Maps (opens in new tab)"
        >
          <MapPinned size={19} /> <span>Locate</span>
        </a>
      )}
    </>
  );
}

export function ViewerActions({
  statusVisible = true,
  enquiriesVisible = true,
  plots,
  showStatus,
  statusColors,
  onStatus,
  onProject,
  onEnquire,
  whatsappHref,
  onWhatsApp,
  selectedLabel,
  onNearby,
  nearbyActive = false,
}: {
  plots: ViewerPlot[];
  statusVisible?: boolean;
  enquiriesVisible?: boolean;
  showStatus: boolean;
  statusColors: PlotStatusColors;
  onStatus: () => void;
  onProject: () => void;
  onEnquire: () => void;
  whatsappHref?: string | null;
  onWhatsApp?: () => void;
  selectedLabel?: string;
  onNearby?: () => void;
  nearbyActive?: boolean;
}) {
  return (
    <>
      <span className={styles.plotCount}>{plots.length} plots</span>
      {statusVisible && (
        <div className={styles.statusControl}>
          <button
            role="switch"
            aria-checked={showStatus}
            aria-label="Show plot status colours"
            onClick={onStatus}
          >
            <span>Status</span>
            <span className={styles.switchTrack} aria-hidden="true">
              <i />
            </span>
          </button>
          {showStatus && (
            <div className={styles.legend} aria-label="Availability colour legend">
              {[...inventoryStatuses]
                .sort(
                  (a, b) =>
                    ['available', 'hold', 'sold', 'unknown'].indexOf(a) -
                    ['available', 'hold', 'sold', 'unknown'].indexOf(b),
                )
                .map((status) => (
                  <span key={status}>
                    <i style={{ background: statusColors[status] }} />
                    {inventoryLabels[status]}
                  </span>
                ))}
            </div>
          )}
        </div>
      )}
      <nav
        className={styles.actionDock}
        data-has-nearby={Boolean(onNearby)}
        data-has-whatsapp={Boolean(whatsappHref)}
        aria-label="Project actions"
      >
        <button className={styles.projectButton} onClick={onProject}>
          <Layers3 size={21} />
          <span>Project</span>
          {!onNearby && !whatsappHref && <ChevronUp size={17} />}
        </button>
        {onNearby && (
          <button className={styles.nearbyButton} onClick={onNearby} aria-pressed={nearbyActive}>
            <MapPinHouse size={19} />
            <span>Nearby</span>
          </button>
        )}
        {enquiriesVisible && (
          <button
            className={styles.enquireButton}
            onClick={onEnquire}
            aria-label={
              selectedLabel ? `Enquire about plot ${selectedLabel}` : 'Enquire about project'
            }
          >
            <ClipboardPenLine size={19} />
            <span>Enquire</span>
            {!onNearby && !whatsappHref && <ArrowUpRight size={18} />}
          </button>
        )}
        {whatsappHref && (
          <a
            className={styles.whatsappButton}
            href={whatsappHref}
            onClick={onWhatsApp}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={
              selectedLabel ? `WhatsApp about plot ${selectedLabel}` : 'WhatsApp about project'
            }
          >
            <MessageCircle size={19} />
            <span>WhatsApp</span>
          </a>
        )}
      </nav>
    </>
  );
}
