import { useState } from 'react';
import { CheckCircle2, Layers3, Mail, MessageCircle, Phone } from 'lucide-react';
import type { Enquiry } from '@/lib/supabase/database.types';
import { inventoryTime } from '@/features/inventory/model';
import { leadContactLinks } from './dashboard-model';
import { enquiryStatusLabels } from './model';
import { LeadStatusForm } from './lead-status-form';
import styles from './lead-dashboard.module.css';

export function LeadCard({
  lead,
  plotLabel,
  projectName,
}: {
  lead: Enquiry;
  plotLabel: string;
  projectName: string;
}) {
  const [receipt, setReceipt] = useState('');
  const contact = leadContactLinks(lead, plotLabel, projectName);
  const initials = lead.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
  return (
    <article className={styles.card} aria-label={`Enquiry from ${lead.name}`}>
      <header className={styles.cardHeader}>
        <span className={styles.avatar} aria-hidden="true">
          {initials}
        </span>
        <div className={styles.identity}>
          <h2>{lead.name}</h2>
          <time dateTime={lead.created_at}>{inventoryTime(lead.created_at)}</time>
        </div>
        <span className={styles.badge} data-status={lead.status}>
          {enquiryStatusLabels[lead.status]}
        </span>
      </header>
      <div className={styles.context}>
        <span>
          <Layers3 size={14} />
          {plotLabel}
        </span>
        <small>{lead.source === 'public_buyer' ? 'Buyer page' : 'Private preview'}</small>
      </div>
      <p className={styles.phone}>{lead.phone}</p>
      {lead.message && (
        <p className={styles.message}>
          {lead.message.length > 140 ? `${lead.message.slice(0, 140)}…` : lead.message}
        </p>
      )}
      <div className={styles.contactActions}>
        {contact.phone && (
          <a href={contact.phone}>
            <Phone size={16} />
            Call
          </a>
        )}
        {contact.whatsapp && (
          <a href={contact.whatsapp} target="_blank" rel="noopener noreferrer">
            <MessageCircle size={16} />
            WhatsApp<span className={styles.srOnly}> (opens in a new tab)</span>
          </a>
        )}
        {contact.email && (
          <a href={contact.email}>
            <Mail size={16} />
            Email
          </a>
        )}
      </div>
      <LeadStatusForm key={`${lead.id}:${lead.version}`} lead={lead} onSaved={setReceipt} />
      {receipt && (
        <p className={styles.receipt} role="status">
          <CheckCircle2 size={15} />
          {receipt}
        </p>
      )}
      <details className={styles.details}>
        <summary>
          Enquiry details <span>#{lead.id.slice(0, 8).toUpperCase()}</span>
        </summary>
        <dl>
          {lead.email && (
            <>
              <dt>Email</dt>
              <dd>{lead.email}</dd>
            </>
          )}
          {lead.message && (
            <>
              <dt>Message</dt>
              <dd className={styles.fullMessage}>{lead.message}</dd>
            </>
          )}
          <dt>Contact permission recorded</dt>
          <dd>{inventoryTime(lead.consent_at)}</dd>
          <dt>Last updated</dt>
          <dd>{inventoryTime(lead.updated_at)}</dd>
        </dl>
      </details>
    </article>
  );
}
