'use client';
import { useState } from 'react';
import { Inbox, RotateCw, Search, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { Enquiry } from '@/lib/supabase/database.types';
import { enquiryStatuses, enquiryStatusLabels } from './model';
import { enquiryPlotLabel, matchesEnquiry, type EnquiryPlotLabel } from './dashboard-model';
import { LeadCard } from './lead-card';
import styles from './lead-dashboard.module.css';

export function EnquiryDashboard({
  leads,
  labels,
  projectName,
  total,
  page,
}: {
  leads: Enquiry[];
  labels: EnquiryPlotLabel[];
  projectName: string;
  total: number;
  page: number;
}) {
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const router = useRouter();
  const matching = leads.filter(
    (lead) =>
      (filter === 'all' || lead.status === filter) &&
      matchesEnquiry(lead, enquiryPlotLabel(lead, labels), query),
  );
  const counts = Object.fromEntries(
    enquiryStatuses.map((s) => [s, leads.filter((l) => l.status === s).length]),
  );
  return (
    <section className={styles.dashboard} aria-label="Lead inbox">
      <div className={styles.inboxHeading}>
        <div>
          <span>LEAD INBOX</span>
          <h2>Every conversation, in one place.</h2>
        </div>
        <button type="button" onClick={() => router.refresh()}>
          <RotateCw size={16} />
          Refresh
        </button>
      </div>
      <div className={styles.summary} role="group" aria-label="Filter enquiries on this page">
        <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
          <span>All enquiries</span>
          <strong>{leads.length}</strong>
        </button>
        {enquiryStatuses.map((s) => (
          <button
            key={s}
            type="button"
            data-status={s}
            aria-pressed={filter === s}
            onClick={() => setFilter(s)}
          >
            <span>
              <i />
              {enquiryStatusLabels[s]}
            </span>
            <strong>{counts[s]}</strong>
          </button>
        ))}
      </div>
      <div className={styles.toolbar}>
        <label>
          <span className={styles.srOnly}>Search enquiries on this page</span>
          <Search size={18} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name, phone, plot or reference"
          />
        </label>
        {(query || filter !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setFilter('all');
            }}
          >
            <X size={14} />
            Clear filters
          </button>
        )}
      </div>
      <p className={styles.resultCount} role="status">
        Showing {matching.length} of {leads.length} on page {page} · {total} total. Search and
        counts apply to this page.
      </p>
      {!matching.length ? (
        <div className={styles.empty}>
          <Inbox size={30} />
          <h3>{leads.length ? 'No enquiries match' : 'Your next conversation starts here'}</h3>
          <p>
            {leads.length
              ? 'Try a different name, plot number or status.'
              : 'Buyer enquiries will appear here with their plot and contact details.'}
          </p>
        </div>
      ) : (
        <div className={styles.cards}>
          {matching.map((lead) => (
            <LeadCard
              key={lead.id}
              lead={lead}
              plotLabel={enquiryPlotLabel(lead, labels)}
              projectName={projectName}
            />
          ))}
        </div>
      )}
    </section>
  );
}
