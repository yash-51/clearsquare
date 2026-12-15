import 'server-only';

import { cache } from 'react';
import { requireSession } from '@/features/auth/session';

export async function getProjects(start: number, pageSize: number) {
  const { supabase } = await requireSession();
  const { data, error } = await supabase
    .from('projects')
    .select('id,organisation_id,name')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .range(start, start + pageSize);
  if (error) throw new Error('Projects could not be loaded. Please try again.');
  return data;
}

// Request-only memoization: never share private project data across users or requests.
export const getProject = cache(async (id: string) => {
  const { supabase } = await requireSession();
  const { data, error } = await supabase
    .from('projects')
    .select(
      'id,organisation_id,public_id,name,status,created_by,created_at,updated_at,description,location_label,entrance_latitude,entrance_longitude,contact_name,contact_phone,contact_email,whatsapp_phone,highlights,accent_color,area_unit,show_prices,perspective_enabled,buyer_show_status,buyer_show_enquiries',
    )
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error('Project could not be loaded. Please try again.');
  return data;
});
