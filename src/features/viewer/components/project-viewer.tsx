'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Layers,
  MapPin,
  Navigation,
  Search,
  Share2,
  SlidersHorizontal,
  X,
  Info,
  TreePine,
  Droplets,
  Route,
  CheckCheck,
} from 'lucide-react';
import { findPlot, formatArea, plots, project, type Parcel } from '@/fixtures/crystal-city';
import { PUBLIC_SITE_ORIGIN } from '@/lib/public-site';

const PlotMap = dynamic(() => import('./plot-map'), {
  ssr: false,
  loading: () => (
    <div className="map-loading">
      <span className="loader" />
      <p>Preparing your project layout…</p>
    </div>
  ),
});
type Tab = 'explore' | 'project' | 'documents';
type Filter = 'all' | 'compact' | 'large' | 'saved';
const STORAGE_KEY = 'crystal-city-phase-iii-shortlist';

export default function ProjectViewer() {
  const [tab, setTab] = useState<Tab>('explore');
  const [selected, setSelected] = useState<Parcel | null>(null);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [shortlisted, setShortlisted] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [toast, setToast] = useState('');
  const [satelliteInfo, setSatelliteInfo] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  useEffect(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (Array.isArray(saved))
        setShortlisted(
          saved.filter((v): v is string => typeof v === 'string' && plots.some((p) => p.id === v)),
        );
    } catch {
      /* Shortlisting still works in memory if storage is unavailable. */
    }
    const fromUrl = new URLSearchParams(window.location.search).get('plot');
    if (fromUrl) setSelected(plots.find((p) => p.id === fromUrl) || null);
    const onPopState = () =>
      setSelected(
        plots.find((p) => p.id === new URLSearchParams(window.location.search).get('plot')) || null,
      );
    window.addEventListener('popstate', onPopState);
    setLoaded(true);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(shortlisted));
    } catch {
      /* memory fallback */
    }
  }, [loaded, shortlisted]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4200);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (satelliteInfo) {
      previousFocus.current = document.activeElement as HTMLElement;
      dialog.current?.showModal();
    } else {
      dialog.current?.close();
      previousFocus.current?.focus();
    }
  }, [satelliteInfo]);
  const select = (plot: Parcel | null) => {
    setSelected(plot);
    setListOpen(false);
    const url = new URL(window.location.href);
    if (plot) url.searchParams.set('plot', plot.id);
    else url.searchParams.delete('plot');
    window.history.replaceState(null, '', url);
  };
  const toggleSaved = (plot: Parcel) => {
    setShortlisted((current) =>
      current.includes(plot.id) ? current.filter((id) => id !== plot.id) : [...current, plot.id],
    );
  };
  const candidates = findPlot(query).filter(
    (p) =>
      filter === 'all' ||
      (filter === 'compact' && p.area <= 900) ||
      (filter === 'large' && p.area > 900) ||
      (filter === 'saved' && shortlisted.includes(p.id)),
  );
  const filtering = query.trim() !== '' || filter !== 'all';
  const selectNext = (step: number) => {
    if (!selected) return;
    const position = plots.findIndex((p) => p.id === selected.id);
    select(plots[(position + step + plots.length) % plots.length]);
  };
  const share = async () => {
    try {
      const url = new URL(window.location.href);
      const shared = new URL(`${url.pathname}${url.search}${url.hash}`, PUBLIC_SITE_ORIGIN);
      await navigator.clipboard.writeText(shared.href);
      setToast(selected ? `Link to plot ${selected.label} copied` : 'Project link copied');
    } catch {
      setToast('Copy the address from your browser to share this view.');
    }
  };
  return (
    <div className="app-shell">
      <header className="site-header">
        <a className="brand" href="/" aria-label="Crystal City home">
          <span className="brand-mark">
            <span />
            <span />
            <span />
          </span>
          <span>
            CRYSTAL CITY<small>A PLACE TO CALL YOUR OWN</small>
          </span>
        </a>
        <nav className="main-nav" aria-label="Project sections">
          <button className={tab === 'explore' ? 'active' : ''} onClick={() => setTab('explore')}>
            Explore layout
          </button>
          <button className={tab === 'project' ? 'active' : ''} onClick={() => setTab('project')}>
            The project
          </button>
          <button
            className={tab === 'documents' ? 'active' : ''}
            onClick={() => setTab('documents')}
          >
            Documents
          </button>
        </nav>
        <div className="header-actions">
          <button
            className="icon-button shortlist-header"
            aria-label={`View ${shortlisted.length} shortlisted parcels`}
            onClick={() => {
              setTab('explore');
              setFilter('saved');
              setListOpen(true);
            }}
          >
            <Bookmark size={18} />
            <span>{shortlisted.length}</span>
          </button>
          <button className="share-button" aria-label="Share project" onClick={share}>
            <Share2 size={15} />
            <span>Share project</span>
          </button>
        </div>
      </header>
      <main>
        <div className="project-heading">
          <div>
            <div className="eyebrow">
              <span className="tiny-line" /> PLOT EXPLORER{' '}
              <span className="eyebrow-separator">/</span> PHASE III
            </div>
            <h1>Your space. Your possibility.</h1>
            <p>
              <MapPin size={14} /> {project.locality}
              <span className="heading-dot">·</span>Survey No. {project.survey}
            </p>
          </div>
          <div className="project-heading-right">
            <span className="preview-badge">
              <span /> Layout preview
            </span>
            <p>Based on the supplied measurement plan</p>
          </div>
        </div>
        {tab === 'explore' ? (
          <section className="explorer" aria-label="Explore project plots">
            <div className="map-column">
              <div className="explorer-toolbar">
                <div className="search-wrap">
                  <Search size={17} />
                  <input
                    aria-label="Search plot number"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setListOpen(true);
                    }}
                    placeholder="Find a plot, e.g. 120"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && candidates.length) select(candidates[0]);
                    }}
                  />
                  {query && (
                    <button
                      aria-label="Clear search"
                      onClick={() => {
                        setQuery('');
                        setListOpen(false);
                      }}
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
                <button
                  className={`filter-button ${filter !== 'all' ? 'applied' : ''}`}
                  aria-label="Filters"
                  aria-expanded={showFilters}
                  onClick={() => setShowFilters(!showFilters)}
                >
                  <SlidersHorizontal size={16} />
                  <span>Filters</span>
                  {filter !== 'all' && <i />}
                </button>
                <button
                  className="parcel-count"
                  onClick={() => setListOpen(!listOpen)}
                  aria-expanded={listOpen}
                >
                  {filtering ? candidates.length : plots.length} parcels{' '}
                  <span>{listOpen ? 'Hide list' : 'View list'}</span>
                </button>
              </div>
              {showFilters && (
                <div className="filter-row" aria-label="Parcel filters">
                  {(
                    [
                      ['all', 'All sizes'],
                      ['compact', 'Up to 900 sq ft'],
                      ['large', 'Above 900 sq ft'],
                      ['saved', 'Shortlisted'],
                    ] as [Filter, string][]
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      className={filter === key ? 'active' : ''}
                      aria-pressed={filter === key}
                      onClick={() => {
                        setFilter(key);
                        setListOpen(true);
                      }}
                    >
                      {filter === key && <Check size={13} />}
                      {label}
                    </button>
                  ))}
                </div>
              )}
              <div className="map-stage">
                <PlotMap
                  selected={selected}
                  shortlisted={shortlisted}
                  matches={filtering ? candidates.map((p) => p.id) : null}
                  onSelect={select}
                  onSatellite={() => setSatelliteInfo(true)}
                />
                {listOpen && (
                  <div className="search-results">
                    <div className="result-heading">
                      <span>
                        {filter === 'saved' ? 'Your shortlist' : 'Plots in this layout'}{' '}
                        <small>({candidates.length})</small>
                      </span>
                      <button aria-label="Close plot list" onClick={() => setListOpen(false)}>
                        <X size={17} />
                      </button>
                    </div>
                    <div className="result-items">
                      {candidates.length ? (
                        candidates.map((p) => (
                          <button
                            key={p.id}
                            className={selected?.id === p.id ? 'active' : ''}
                            onClick={() => select(p)}
                          >
                            <span>
                              Plot {p.label}
                              {shortlisted.includes(p.id) && <Bookmark size={12} />}
                            </span>
                            <small>
                              {formatArea(p.area)} sq ft <ChevronRight size={14} />
                            </small>
                          </button>
                        ))
                      ) : (
                        <p className="empty-state">
                          {filter === 'saved'
                            ? 'Select a plot and save it to start your shortlist.'
                            : 'No matching plots. Try another number or clear your filters.'}
                        </p>
                      )}
                    </div>
                    {filtering && (
                      <button
                        className="clear-filters"
                        onClick={() => {
                          setQuery('');
                          setFilter('all');
                        }}
                      >
                        Clear search & filters
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
            <aside
              className={`detail-panel ${selected ? 'has-selection' : ''}`}
              aria-label={selected ? `Plot ${selected.label} details` : 'Project overview'}
            >
              {selected ? (
                <>
                  <div className="mobile-sheet-handle" />
                  <div className="panel-top">
                    <span className="eyebrow">YOUR SELECTED PARCEL</span>
                    <button
                      className="icon-button"
                      aria-label="Close plot details"
                      onClick={() => select(null)}
                    >
                      <X size={18} />
                    </button>
                  </div>
                  <div className="plot-title">
                    <div>
                      <small>
                        {selected.kind === 'group' ? 'COMBINED BLOCK' : 'RESIDENTIAL PLOT'}
                      </small>
                      <h2>{selected.label}</h2>
                    </div>
                    <button
                      className={`bookmark-button ${shortlisted.includes(selected.id) ? 'saved' : ''}`}
                      aria-label={
                        shortlisted.includes(selected.id)
                          ? 'Remove from shortlist'
                          : 'Save to shortlist'
                      }
                      onClick={() => toggleSaved(selected)}
                    >
                      <Bookmark
                        size={21}
                        fill={shortlisted.includes(selected.id) ? 'currentColor' : 'none'}
                      />
                    </button>
                  </div>
                  <span className="availability">
                    <i /> Availability not yet confirmed
                  </span>
                  <div className="area-box">
                    <span>
                      {selected.kind === 'group'
                        ? 'COMBINED PLAN AREA'
                        : 'AREA IN MEASUREMENT PLAN'}
                    </span>
                    <strong>
                      {formatArea(selected.area)} <small>sq ft</small>
                    </strong>
                    <p>≈ {formatArea(Math.round(selected.area * 0.092903))} sq m</p>
                  </div>
                  <dl className="plot-specs">
                    <div>
                      <dt>Project</dt>
                      <dd>Crystal City · III</dd>
                    </div>
                    {selected.dimensions && (
                      <div>
                        <dt>Plan dimensions</dt>
                        <dd>{selected.dimensions}</dd>
                      </div>
                    )}
                    <div>
                      <dt>Price</dt>
                      <dd>To be provided</dd>
                    </div>
                    <div>
                      <dt>Source</dt>
                      <dd>Measurement plan</dd>
                    </div>
                  </dl>
                  {selected.note && (
                    <p className="parcel-note">
                      <Info size={15} />
                      <span>{selected.note}</span>
                    </p>
                  )}
                  <div className="detail-actions">
                    <button className="primary-button" onClick={() => toggleSaved(selected)}>
                      {shortlisted.includes(selected.id) ? (
                        <CheckCheck size={17} />
                      ) : (
                        <Bookmark size={17} />
                      )}
                      {shortlisted.includes(selected.id)
                        ? 'Saved to your shortlist'
                        : 'Shortlist this plot'}
                    </button>
                    <button className="text-button" onClick={share}>
                      <Share2 size={14} /> Copy plot link
                    </button>
                  </div>
                  <div className="plot-pagination">
                    <button onClick={() => selectNext(-1)}>
                      <ChevronLeft size={17} /> Previous
                    </button>
                    <span>
                      {plots.findIndex((p) => p.id === selected.id) + 1} / {plots.length}
                    </span>
                    <button onClick={() => selectNext(1)}>
                      Next <ChevronRight size={17} />
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="panel-top">
                    <span className="eyebrow">WELCOME TO</span>
                    <span className="phase-tag">PHASE III</span>
                  </div>
                  <h2 className="project-name">
                    Crystal City
                    <span>
                      Make room for
                      <br />
                      your next chapter.
                    </span>
                  </h2>
                  <p className="overview-copy">
                    A closer look at every parcel. Explore the plan, compare areas, and save the
                    plots you want to revisit.
                  </p>
                  <div className="overview-stats">
                    <div>
                      <strong>39</strong>
                      <span>plot references</span>
                    </div>
                    <div>
                      <strong>18′ / 30′</strong>
                      <span>roads on plan</span>
                    </div>
                  </div>
                  <div className="explore-instruction">
                    <span>
                      <Layers size={21} />
                    </span>
                    <div>
                      <strong>Start with a plot</strong>
                      <p>Tap a number on the map to explore its details.</p>
                    </div>
                    <ArrowLeft size={17} />
                  </div>
                  <div className="plan-highlights">
                    <span>
                      <TreePine size={16} /> Amenity space
                    </span>
                    <span>
                      <Droplets size={16} /> Well on plan
                    </span>
                    <span>
                      <Route size={16} /> Internal road network
                    </span>
                  </div>
                  <p className="quiet-note">
                    35 selectable parcels. Plots 101–105 are shown as one combined block.
                  </p>
                  <a className="outline-button" href="/dashboard/projects">
                    <FileText size={16} /> Open private workspace <ArrowUpRight size={16} />
                  </a>
                </>
              )}
              <div className="panel-disclaimer">
                <Info size={14} />
                <span>
                  Plan-based preview. Availability, amenity status and site alignment await
                  developer verification.
                </span>
              </div>
            </aside>
          </section>
        ) : tab === 'project' ? (
          <section className="content-page">
            <div className="content-title">
              <span className="eyebrow">THE PROJECT</span>
              <h2>A clear picture of the plan.</h2>
              <p>Crystal City, Phase III · Uruli Dewachi, Taluka Haveli, District Pune.</p>
            </div>
            <div className="info-grid">
              <article>
                <Route size={26} />
                <h3>Connected within</h3>
                <p>
                  The supplied drawing shows two 18-foot internal roads and 30-foot access roads.
                </p>
                <span className="source-tag">Shown in plan · completion unverified</span>
              </article>
              <article>
                <TreePine size={26} />
                <h3>Space for community</h3>
                <p>An amenity space with a clubhouse is marked alongside the southern plots.</p>
                <span className="source-tag">Shown in plan · completion unverified</span>
              </article>
              <article>
                <Droplets size={26} />
                <h3>A well on the layout</h3>
                <p>
                  A well is marked beside plot 112A. Its condition and access are yet to be
                  confirmed.
                </p>
                <span className="source-tag">Shown in plan · condition unverified</span>
              </article>
            </div>
            <div className="location-card">
              <div>
                <span className="eyebrow">LOCATION REFERENCE</span>
                <h3>Opposite Magical Foods</h3>
                <p>
                  The developer-provided landmark locates the vicinity. The project boundary and
                  entrance still need geographic verification.
                </p>
              </div>
              <a
                href={project.locationUrl}
                target="_blank"
                rel="noreferrer"
                className="primary-button"
              >
                <Navigation size={17} /> Open landmark <ArrowUpRight size={17} />
              </a>
            </div>
          </section>
        ) : (
          <section className="content-page documents-page">
            <div className="content-title">
              <span className="eyebrow">PROJECT DOCUMENTS</span>
              <h2>The details, in one place.</h2>
              <p>Source plans stay in the private project workspace.</p>
            </div>
            <article className="document-card">
              <div className="pdf-icon">
                <FileText size={30} />
                <span>PDF</span>
              </div>
              <div>
                <h3>Phase III · Measurement plan</h3>
                <p>Survey No. 255 / Part · 1 page · 408 KB</p>
                <span>Drawing dated {project.planDate}</span>
              </div>
              <a className="outline-button" href="/dashboard/projects">
                Open private workspace <ArrowUpRight size={16} />
              </a>
            </article>
            <p className="document-note">
              <Info size={15} /> This is a supplied measurement drawing, not a verification of title
              or approval status.
            </p>
          </section>
        )}
        <footer className="site-footer">
          <span>
            CRYSTAL CITY <i /> PHASE III
          </span>
          <p>Explore thoughtfully. Build confidently.</p>
          <span>Private development preview</span>
        </footer>
      </main>
      {toast && (
        <div className="toast" role="status">
          <Check size={17} />
          {toast}
        </div>
      )}
      <dialog
        ref={dialog}
        className="setup-dialog"
        onCancel={() => setSatelliteInfo(false)}
        onClick={(e) => {
          if (e.target === dialog.current) setSatelliteInfo(false);
        }}
      >
        <button
          className="dialog-close icon-button"
          aria-label="Close satellite information"
          onClick={() => setSatelliteInfo(false)}
        >
          <X size={19} />
        </button>
        <div className="dialog-icon">
          <Layers size={26} />
        </div>
        <span className="eyebrow">NEXT STEP</span>
        <h2>Your layout, on the real map.</h2>
        <p>
          The interactive plan is ready to explore. Live Google satellite imagery will be connected
          after Google Maps setup and site alignment.
        </p>
        <div className="setup-check">
          <Check size={16} /> Plot layout and perspective view ready
        </div>
        <div className="setup-check pending">
          <span /> Google satellite imagery awaiting setup
        </div>
        <div className="setup-check pending">
          <span /> Geographic alignment awaiting review
        </div>
        <button className="primary-button" onClick={() => setSatelliteInfo(false)}>
          Continue exploring <ArrowRight size={17} />
        </button>
      </dialog>
    </div>
  );
}
