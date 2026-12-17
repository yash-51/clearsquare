import { z } from 'zod';
export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const fileKindSchema = z.enum(['source', 'photo', 'document']);
export type FileKind = z.infer<typeof fileKindSchema>;
export const fileRequestSchema = z.object({
  projectId: z.uuid(),
  kind: fileKindSchema,
  name: z
    .string()
    .min(1)
    .max(180)
    .refine((v) => !/[\x00-\x1f/\\]/.test(v), 'Use a simple filename without folders.'),
  size: z.number().int().min(1).max(MAX_FILE_BYTES),
});
export function fileMime(name: string, kind: z.infer<typeof fileKindSchema>): string | null {
  const extension = name.split('.').pop()?.toLowerCase();
  if (extension === 'pdf' && kind !== 'photo') return 'application/pdf';
  if (kind === 'photo' || kind === 'document')
    return (
      (
        { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' } as Record<
          string,
          string
        >
      )[extension ?? ''] ?? null
    );
  if (kind === 'source' && extension === 'dwg') return 'application/octet-stream';
  if (kind === 'source' && extension === 'dxf') return 'application/dxf';
  return null;
}
export function fileSelectionError(file: { name: string; size: number }, kind: FileKind) {
  if (!file.size || file.size > MAX_FILE_BYTES) return 'Choose a file between 1 byte and 20 MB.';
  if (!fileMime(file.name, kind))
    return kind === 'source'
      ? 'Choose a source plan in PDF, DWG or DXF format.'
      : kind === 'document'
        ? 'Choose a PDF, JPG, PNG or WebP document or brochure.'
        : 'Choose a JPG, PNG or WebP photo.';
  return null;
}
export function matchesFileSignature(name: string, bytes: Uint8Array): boolean {
  const ext = name.split('.').pop()?.toLowerCase();
  const text = new TextDecoder().decode(bytes.slice(0, 256));
  if (ext === 'pdf') return text.startsWith('%PDF-');
  if (ext === 'dwg') return /^AC10\d{2}/.test(text);
  if (ext === 'dxf') return text.startsWith('AutoCAD Binary DXF') || /\b0\s+SECTION\b/.test(text);
  if (ext === 'png') return [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v);
  if (ext === 'jpg' || ext === 'jpeg')
    return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (ext === 'webp') return text.startsWith('RIFF') && text.slice(8, 12) === 'WEBP';
  return false;
}
