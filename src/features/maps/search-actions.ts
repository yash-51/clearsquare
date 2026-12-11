'use server';
import { requireAccess } from '@/features/auth/session';
import { coordinateQuery, locationQuerySchema, type LocationSearchState } from './search-model';
import { focusSchema } from './preview-model';
import { guardMapRequest, mapPreviewBudget } from './budget';
import { getGooglePlacesClient } from './server';
import { GoogleConnectionError } from './google-session';
import { allowanceFeedback } from './request-errors';
export async function searchLocations(form: FormData): Promise<LocationSearchState> {
  const context = await requireAccess();
  const empty = { query: '', results: [] };
  if (!context.isPlatformAdmin)
    return { ...empty, status: 'error', message: 'Platform admin access is required.' };
  const parsed = locationQuerySchema.safeParse(form.get('query'));
  if (!parsed.success)
    return {
      ...empty,
      status: 'error',
      message: 'Enter a place or address between 3 and 200 characters.',
    };
  const query = parsed.data;
  try {
    const coordinates = coordinateQuery(query);
    if (coordinates)
      return {
        status: 'success',
        message: 'Select these coordinates to open the map.',
        query,
        source: 'coordinates',
        results: [
          {
            id: 'coordinates',
            name: 'Entered coordinates',
            address: `${coordinates.latitude}, ${coordinates.longitude}`,
            ...coordinates,
            attributions: [],
          },
        ],
      };
  } catch (error) {
    return {
      ...empty,
      query,
      status: 'error',
      message: error instanceof Error ? error.message : 'Check these coordinates.',
    };
  }
  const client = getGooglePlacesClient();
  if (!client)
    return {
      ...empty,
      query,
      status: 'error',
      message:
        'Place search needs the server Google Maps key configured first. You can still enter coordinates below.',
    };
  const latitude = String(form.get('latitude') ?? '').trim(),
    longitude = String(form.get('longitude') ?? '').trim();
  const bias = latitude && longitude ? focusSchema.safeParse({ latitude, longitude }) : null;
  try {
    const results = await client.search(
      query,
      bias?.success ? bias.data : undefined,
      guardMapRequest(context.supabase, 'search'),
    );
    return {
      status: 'success',
      message: results.length
        ? 'Choose a result to view it on the map.'
        : 'No matching places found. Add the area or city and try again.',
      query,
      source: 'google',
      results,
      budget: await mapPreviewBudget(context.supabase, 'status'),
    };
  } catch (error) {
    const code = error instanceof GoogleConnectionError ? error.code : 'unavailable';
    const allowance = allowanceFeedback(error);
    if (allowance) return { ...empty, query, status: 'error', ...allowance };
    return {
      ...empty,
      query,
      status: 'error',
      message:
        code === 'denied'
          ? 'Google place search is not available with this key yet. Enable Places API (New) and allow it on the restricted server key. Coordinates below still work.'
          : code === 'quota'
            ? 'Google reported a search usage limit. Check the Places API quota before trying again.'
            : 'Place search could not be reached. Try again or use coordinates below.',
    };
  }
}
