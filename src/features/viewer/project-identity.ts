export function projectIdentity(name: string) {
  const match = name.match(/^(.*?)\s*(?:[—–-]\s*)?(Phase\s+(?:\d+|[IVX]+))$/i);
  return match ? { name: match[1].trim(), phase: match[2] } : { name, phase: null };
}
