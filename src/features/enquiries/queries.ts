import 'server-only';
import { readProject } from '@/features/projects/read-project';
export async function getProjectEnquiries(id: string, page = 1) {
  const start = (page - 1) * 30;
  const context = await readProject(id, async (supabase, access) => {
    const leadsTask = Promise.resolve(
      supabase
        .from('enquiries')
        .select('*', { count: 'exact' })
        .eq('project_id', id)
        .order('created_at', { ascending: false })
        .order('id')
        .range(start, start + 29),
    );
    const countsTask = access.then(async (context) => {
      if (!context.canManage) return {};
      const counts = await supabase.rpc('project_notification_counts', { target_project: id });
      if (!counts.error)
        return Object.fromEntries(counts.data.map((job) => [job.status, job.total]));
      if (counts.error.code !== 'PGRST202') throw new Error('Notification queue unavailable.');
      const jobs = await supabase
        .from('enquiry_notifications')
        .select('status')
        .eq('project_id', id);
      if (jobs.error) throw new Error('Notification queue unavailable.');
      const totals: Record<string, number> = {};
      for (const job of jobs.data) totals[job.status] = (totals[job.status] ?? 0) + 1;
      return totals;
    });
    const labelsTask = leadsTask.then(async (leads) => {
      if (leads.error) throw new Error('Enquiries could not be loaded. Check the database setup.');
      const plotIds = [
        ...new Set(leads.data.flatMap((lead) => (lead.plot_id ? [lead.plot_id] : []))),
      ];
      // Only load labels for this page, including the exact historical revision used by each lead.
      const plots = plotIds.length
        ? await supabase
            .from('plot_geometries')
            .select('plot_id,label,layout_revision_id')
            .eq('project_id', id)
            .in('plot_id', plotIds)
            .in('layout_revision_id', [...new Set(leads.data.map((lead) => lead.revision_id))])
        : { data: [], error: null };
      if (plots.error) throw new Error('Enquiry plot labels could not be loaded.');
      return plots.data;
    });
    const [leads, labels, notificationCounts] = await Promise.all([
      leadsTask,
      labelsTask,
      countsTask,
    ]);
    return { leads: leads.data!, total: leads.count ?? 0, labels, notificationCounts };
  });
  return { ...context, ...context.result };
}
