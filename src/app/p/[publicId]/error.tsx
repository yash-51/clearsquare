'use client';
export default function BuyerError({ reset }: { reset: () => void }) {
  return (
    <main style={{ padding: '4rem 1.5rem' }}>
      <h1>The buyer page could not load</h1>
      <p>Check your connection and try again.</p>
      <button onClick={reset}>Try again</button>
    </main>
  );
}
