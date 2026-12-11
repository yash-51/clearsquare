import { z } from 'zod';
import { inventorySnapshotSchema } from './live-inventory-model';

export const inventoryVersion = z
  .string()
  .regex(/^[0-9a-f-]{36}:(?:initial|[0-9a-f-]{36}):(true|false)$/);
const pollMetadata = z.object({
  version: inventoryVersion,
  checked_at: inventorySnapshotSchema.shape.checked_at,
});

export function inventoryResponse(
  data: unknown,
  known: string | undefined,
  headers: Record<string, string>,
  legacy: boolean,
) {
  const metadata = legacy ? null : pollMetadata.parse(data);
  if (metadata && metadata.version === known)
    return new Response(null, {
      status: 204,
      headers: {
        ...headers,
        'X-Inventory-Version': metadata.version,
        'X-Inventory-Checked-At': metadata.checked_at,
      },
    });
  return Response.json(inventorySnapshotSchema.parse(data), {
    headers: metadata ? { ...headers, 'X-Inventory-Version': metadata.version } : headers,
  });
}
