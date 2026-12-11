import 'server-only';
import QRCode from 'qrcode';
import { buyerShareUrl } from './buyer-share-url';
import styles from './buyer-qr.module.css';

export async function BuyerQr({ publicId }: { publicId: string }) {
  const url = buyerShareUrl(publicId);
  if (!url) {
    return <p>Configure a public HTTPS buyer address to enable the shareable QR code.</p>;
  }
  const image = await QRCode.toDataURL(url, { errorCorrectionLevel: 'M', margin: 4, scale: 24 });
  return (
    <div className={styles.share}>
      <img src={image} width={152} height={152} alt="QR code for the public buyer page" />
      <div className={styles.details}>
        <p>Scan to open the buyer page. Use the same QR code after publishing an update.</p>
        <div className={styles.actions}>
          <a href={image} download={`buyer-qr-${publicId}.png`}>
            Download QR PNG
          </a>
          <a href={url} target="_blank" rel="noopener noreferrer">
            Open buyer page ↗
          </a>
        </div>
      </div>
    </div>
  );
}
