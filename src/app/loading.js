export default function Loading() {
  return (
    <div className="route-loader" role="status" aria-label="Loading page">
      <span className="route-loader__spinner" aria-hidden="true" />
      <span>Loading…</span>
    </div>
  );
}
