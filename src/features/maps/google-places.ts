import { z } from 'zod';
import { GoogleConnectionError, readGoogleJson } from './google-session';
import { focusSchema } from './preview-model';
import { locationQuerySchema, type LocationResult } from './search-model';
const placesSchema = z.object({
  places: z
    .array(
      z.object({
        id: z.string().min(1).max(512),
        displayName: z.object({ text: z.string().min(1).max(1000) }),
        formattedAddress: z.string().max(2000).optional(),
        location: z
          .object({
            latitude: z.number().finite().min(-90).max(90),
            longitude: z.number().finite().min(-180).max(180),
          })
          .optional(),
        attributions: z
          .array(
            z.object({
              provider: z.string().max(1000).optional(),
              providerUri: z.string().max(2048).optional(),
            }),
          )
          .max(20)
          .optional(),
      }),
    )
    .max(20)
    .default([]),
});
/** Only explicit searches; no autocomplete, prefetch, result cache or database storage. */
export function createGooglePlacesClient({
  apiKey,
  fetcher = fetch,
  timeoutMs = 8000,
}: {
  apiKey: string;
  fetcher?: typeof fetch;
  timeoutMs?: number;
}) {
  return {
    async search(
      query: string,
      bias: { latitude: number; longitude: number } | undefined,
      guard: () => Promise<void>,
    ): Promise<LocationResult[]> {
      const textQuery = locationQuerySchema.parse(query);
      const focus = bias ? focusSchema.parse(bias) : undefined;
      await guard();
      const controller = new AbortController(),
        timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetcher('https://places.googleapis.com/v1/places:searchText', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask':
              'places.id,places.displayName,places.formattedAddress,places.location,places.attributions',
          },
          body: JSON.stringify({
            textQuery,
            pageSize: 5,
            languageCode: 'en',
            regionCode: 'IN',
            ...(focus ? { locationBias: { circle: { center: focus, radius: 25000 } } } : {}),
          }),
          cache: 'no-store',
          redirect: 'error',
          signal: controller.signal,
        });
        if (!response.ok) {
          await response.body?.cancel();
          throw new GoogleConnectionError(
            response.status === 429
              ? 'quota'
              : [400, 401, 403].includes(response.status)
                ? 'denied'
                : 'unavailable',
          );
        }
        const parsed = placesSchema.safeParse(await readGoogleJson(response, 131072));
        if (!parsed.success) throw new GoogleConnectionError('invalid_response');
        return parsed.data.places
          .filter((place) => place.location && focusSchema.safeParse(place.location).success)
          .slice(0, 5)
          .map((place) => ({
            id: place.id,
            name: place.displayName.text,
            address: place.formattedAddress ?? '',
            latitude: place.location!.latitude,
            longitude: place.location!.longitude,
            attributions: (place.attributions ?? []).flatMap((a) => {
              if (!a.provider) return [];
              let url: string | undefined;
              try {
                if (a.providerUri && new URL(a.providerUri).protocol === 'https:')
                  url = a.providerUri;
              } catch {
                /* Render a provider's name as plain text if its link is unsafe. */
              }
              return [{ name: a.provider, url }];
            }),
          }));
      } catch (error) {
        if (error instanceof GoogleConnectionError) throw error;
        throw new GoogleConnectionError('unavailable');
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
