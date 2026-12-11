import { parseLayout } from './validation';

/** Source PDFs are uploaded separately; never read binary plans into the JSON editor. */
export async function readPreparedLayoutFile(file: Pick<File, 'name' | 'size' | 'text'>) {
  if (!file.name.toLowerCase().endsWith('.json'))
    throw new Error('Choose a prepared .json layout here. Upload PDF/CAD files under Source plan.');
  if (!file.size || file.size > 750000)
    throw new Error('Choose a prepared JSON file between 1 byte and 750 KB.');
  let text: string;
  try {
    text = await file.text();
  } catch {
    throw new Error('The file could not be read. Download it to your phone and select it again.');
  }
  const layout = parseLayout(text);
  return { text, plotCount: layout.plots.length };
}
