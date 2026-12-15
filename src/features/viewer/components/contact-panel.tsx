import { ArrowUpRight, Mail, MapPinned, Phone } from 'lucide-react';
import { inventoryLabels } from '@/features/inventory/model';
import { areaText, contactLinks, type ViewerData, type ViewerPlot } from '../model';
import { projectDisplayAreaUnit, roadShareAreaLabel } from '../project-plot-areas';
import styles from '../viewer.module.css';
import { EnquiryForm } from '@/features/enquiries/enquiry-form';
import enquiryStyles from '@/features/enquiries/enquiries.module.css';

export function ContactPanel({
  data,
  selected,
  onChoosePlot,
  onClearPlot,
  onSaved,
}: {
  data: ViewerData;
  selected: ViewerPlot | null;
  onChoosePlot: () => void;
  onClearPlot: () => void;
  onSaved: (reference?: string) => void;
}) {
  const { project } = data;
  const contact = contactLinks(data, selected);
  const areaUnit = projectDisplayAreaUnit(data);
  return (
    <div className={styles.contact}>
      <EnquiryForm
        plotSelection={(disabled) => (
          <section className={enquiryStyles.plotSelection} aria-label="Enquiry plot">
            <MapPinned size={22} aria-hidden="true" />
            <div>
              <strong>{selected ? `Plot ${selected.label}` : 'General project enquiry'}</strong>
              {selected && (
                <small>
                  {areaText(selected, areaUnit)}
                  {areaUnit === 'are' && selected.sourceArea != null ? ` · ${roadShareAreaLabel}` : ''}
                  {(!data.publication || data.buyerVisibility?.status !== false) && <> · {inventoryLabels[selected.status]}</>}
                </small>
              )}
              <button type="button" disabled={disabled} onClick={onChoosePlot}>
                {selected ? 'Change plot on map' : 'Choose a plot on map (optional)'}{' '}
                <ArrowUpRight size={14} />
              </button>
              {selected && (
                <button type="button" disabled={disabled} onClick={onClearPlot}>
                  No specific plot
                </button>
              )}
            </div>
          </section>
        )}
        publication={data.publication}
        projectId={project.id}
        revisionId={data.revision.id}
        plotId={selected?.id ?? null}
        teamName={project.contact_name}
        onSaved={onSaved}
      />
      <div className={styles.contactLinks}>
        {contact.phone && (
          <a href={contact.phone}>
            <Phone size={19} />
            Call developer
            <ArrowUpRight size={16} />
          </a>
        )}
        {contact.email && (
          <a href={contact.email}>
            <Mail size={19} />
            Email
            <ArrowUpRight size={16} />
          </a>
        )}
      </div>
    </div>
  );
}
