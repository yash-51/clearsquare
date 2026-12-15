'use client';

import Link from 'next/link';
import { useActionState, useState, type ChangeEvent } from 'react';
import type { Project } from '@/lib/supabase/database.types';
import { INITIAL_FORM_STATE } from '@/features/auth/validation';
import { saveProject } from './actions';
import styles from '@/features/dashboard/workspace.module.css';

export function ProjectForm({
  project,
  organisations,
  initialOrganisationId,
}: {
  project?: Project;
  organisations: { id: string; name: string }[];
  initialOrganisationId?: string;
}) {
  const [state, action, pending] = useActionState(saveProject, INITIAL_FORM_STATE);
  const [version] = useState(project?.updated_at ?? '');
  const [values, setValues] = useState<Record<string, string | boolean>>({
    organisation_id:
      initialOrganisationId ?? (organisations.length === 1 ? organisations[0].id : ''),
    name: project?.name ?? '',
    description: project?.description ?? '',
    location_label: project?.location_label ?? '',
    entrance_latitude: String(project?.entrance_latitude ?? ''),
    entrance_longitude: String(project?.entrance_longitude ?? ''),
    contact_name: project?.contact_name ?? '',
    contact_phone: project?.contact_phone ?? '',
    contact_email: project?.contact_email ?? '',
    whatsapp_phone: project?.whatsapp_phone ?? '',
    highlights: project?.highlights ?? '',
    accent_color: project?.accent_color ?? '#255e4c',
    area_unit: project?.area_unit ?? 'sq_ft',
    show_prices: project?.show_prices ?? false,
    buyer_show_status: project?.buyer_show_status ?? true,
    buyer_show_enquiries: project?.buyer_show_enquiries ?? true,
    perspective_enabled: project?.perspective_enabled ?? true,
  });
  function change(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    const target = event.target;
    setValues((current) => ({
      ...current,
      [target.name]:
        target instanceof HTMLInputElement && target.type === 'checkbox'
          ? target.checked
          : target.value,
    }));
  }
  function field(name: keyof Project, label: string, maxLength: number, type = 'text') {
    return (
      <label className={styles.field}>
        {label}
        <input
          name={name}
          type={type}
          maxLength={maxLength}
          value={String(values[name] ?? '')}
          onChange={change}
        />
      </label>
    );
  }
  return (
    <form
      onReset={(event) => event.preventDefault()}
      action={action}
      className={styles.form}
      aria-busy={pending}
    >
      {project && (
        <>
          <input type="hidden" name="project_id" value={project.id} />
          <input type="hidden" name="updated_at" value={version} />
        </>
      )}
      <section className={styles.panel}>
        <h2>Project details</h2>
        <p>Start with the name and location. You can fill in the remaining details later.</p>
        <div className={styles.form}>
          {!project && (
            <label className={styles.field}>
              Developer workspace
              <select
                name="organisation_id"
                required
                value={String(values.organisation_id)}
                onChange={change}
              >
                <option value="" disabled>
                  Choose a workspace
                </option>
                {organisations.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className={styles.field}>
            Project name
            <input
              name="name"
              required
              minLength={2}
              maxLength={160}
              value={String(values.name)}
              onChange={change}
              autoComplete="off"
            />
          </label>
          {field('location_label', 'Location / address', 200)}
          <label className={styles.field}>
            Description
            <textarea
              name="description"
              maxLength={4000}
              rows={4}
              value={String(values.description)}
              onChange={change}
            />
          </label>
          <label className={styles.field}>
            Project highlights
            <textarea
              name="highlights"
              maxLength={2000}
              rows={4}
              value={String(values.highlights)}
              onChange={change}
              aria-describedby="highlights-help"
            />
            <span id="highlights-help" className={styles.help}>
              One highlight per line. Include only confirmed project information.
            </span>
          </label>
          <fieldset className={styles.fieldset}>
            <legend>Entrance coordinates (optional)</legend>
            <p className={styles.help}>
              Mark the entrance for directions. These coordinates do not align the plot layout.
            </p>
            <div className={styles.twoColumns}>
              <label className={styles.field}>
                Latitude
                <input
                  name="entrance_latitude"
                  type="number"
                  min={-90}
                  max={90}
                  step="any"
                  value={String(values.entrance_latitude)}
                  onChange={change}
                />
              </label>
              <label className={styles.field}>
                Longitude
                <input
                  name="entrance_longitude"
                  type="number"
                  min={-180}
                  max={180}
                  step="any"
                  value={String(values.entrance_longitude)}
                  onChange={change}
                />
              </label>
            </div>
          </fieldset>
        </div>
      </section>
      <section className={styles.panel}>
        <h2>Buyer contact</h2>
        <p>
          Configure the team receiving this project’s enquiries. Enquiries are saved in the
          dashboard even when WhatsApp is blank.
        </p>
        <div className={styles.twoColumns}>
          {field('contact_name', 'Developer / team name', 120)}
          {field('contact_phone', 'Phone (with country code)', 25, 'tel')}
          {field('contact_email', 'Email', 254, 'email')}
          {field('whatsapp_phone', 'WhatsApp number (country code and digits)', 16, 'tel')}
        </div>
      </section>
      <section className={styles.panel}>
        <h2>Display preferences</h2>
        <p>Set the project’s accent colour, area unit and available viewer options.</p>
        <div className={styles.form}>
          <label className={styles.field}>
            Accent colour
            <input
              name="accent_color"
              type="text"
              pattern="#[0-9a-fA-F]{6}"
              required
              maxLength={7}
              value={String(values.accent_color)}
              onChange={change}
            />
          </label>
          <label className={styles.field}>
            Area unit
            <select name="area_unit" value={String(values.area_unit)} onChange={change}>
              <option value="sq_ft">Square feet</option>
              <option value="sq_yd">Square yards</option>
              <option value="sq_m">Square metres</option>
            </select>
          </label>
          <label className={styles.checkField}>
            <input
              type="checkbox"
              name="show_prices"
              checked={Boolean(values.show_prices)}
              onChange={change}
            />
            Show prices when supplied
          </label>
          <label className={styles.checkField}>
            <input
              type="checkbox"
              name="perspective_enabled"
              checked={Boolean(values.perspective_enabled)}
              onChange={change}
            />
            Offer angled map view
          </label>
        </div>
      </section>
      <section className={styles.panel}>
        <h2>Buyer map visibility</h2>
        <p>
          These settings take effect on the public buyer map when saved. The admin map shows both
          tools.
        </p>
        <label className={styles.checkField}>
          <input
            type="checkbox"
            name="buyer_show_status"
            checked={Boolean(values.buyer_show_status)}
            onChange={change}
          />
          Show availability, status colours and status filters to buyers
        </label>
        <label className={styles.checkField}>
          <input
            type="checkbox"
            name="buyer_show_enquiries"
            checked={Boolean(values.buyer_show_enquiries)}
            onChange={change}
          />
          Show enquiry buttons and the enquiry form to buyers
        </label>
      </section>
      <div className={styles.formActions}>
        <p className={styles.help}>Saved as a private draft. Publishing is a separate step.</p>
        {state.message && (
          <p role="alert" className={styles.error}>
            {state.message}
          </p>
        )}
        <div className={styles.inlineAction}>
          <button className={styles.primaryButton} disabled={pending}>
            {pending ? 'Saving…' : project ? 'Save changes' : 'Create project'}
          </button>
          <Link
            className={styles.secondaryButton}
            href={project ? `/dashboard/projects/${project.id}` : '/dashboard/projects'}
          >
            Cancel
          </Link>
        </div>
      </div>
    </form>
  );
}
