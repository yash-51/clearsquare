import localFont from 'next/font/local';

export const landingFont = localFont({
  src: './fonts/instrument-sans.woff2',
  weight: '400 700',
  display: 'swap',
  variable: '--landing-sans',
});
