import test from 'node:test';
import assert from 'node:assert/strict';
import { readPreparedLayoutFile } from '../src/features/layouts/prepared-file';
import { crystalCityImport } from '../src/features/layouts/sample';

test('source PDFs are rejected without being read into the geometry editor', async () => {
  let read = false;
  await assert.rejects(
    readPreparedLayoutFile({
      name: 'source.pdf',
      size: 100,
      text: async () => {
        read = true;
        return '%PDF-1.7';
      },
    }),
    /Upload PDF\/CAD files under Source plan/,
  );
  assert.equal(read, false);
});

test('prepared JSON works without a MIME type from a mobile file provider', async () => {
  const text = JSON.stringify(crystalCityImport());
  const selected = await readPreparedLayoutFile(new File([text], 'LAYOUT.JSON'));
  assert.equal(selected.text, text);
  assert.equal(selected.plotCount, 35);
});

test('empty, oversized, malformed and non-layout JSON cannot be imported as a prepared file', async () => {
  for (const size of [0, 750001]) {
    await assert.rejects(
      readPreparedLayoutFile({
        name: 'layout.json',
        size,
        text: async () => assert.fail('must not read'),
      }),
      /between 1 byte and 750 KB/,
    );
  }
  await assert.rejects(
    readPreparedLayoutFile(new File(['bad json'], 'layout.json')),
    /valid prepared layout JSON/,
  );
  await assert.rejects(readPreparedLayoutFile(new File(['{}'], 'layout.json')), /format:/);
});

test('unavailable provider files produce an actionable read error', async () => {
  await assert.rejects(
    readPreparedLayoutFile({
      name: 'layout.json',
      size: 123,
      text: async () => {
        throw new Error('provider unavailable');
      },
    }),
    /Download it to your phone and select it again/,
  );
});
