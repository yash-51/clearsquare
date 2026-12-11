import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';

export const size = { width: 64, height: 64 };
export const contentType = 'image/png';

export default async function Icon() {
  const logo = await readFile(path.join(process.cwd(), 'public/brand/clearsquare-logo.png'));

  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        borderRadius: 10,
        background: '#f5f6f2',
      }}
    >
      <img
        src={`data:image/png;base64,${logo.toString('base64')}`}
        alt=""
        width={106}
        height={106}
        style={{ flexShrink: 0 }}
      />
    </div>,
    size,
  );
}
