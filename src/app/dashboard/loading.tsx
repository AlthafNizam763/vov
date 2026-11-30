export default function DashboardLoading() {
  return (
    <div className="route-loader" role="status" aria-label="Loading dashboard">
      <span className="route-loader__spinner" aria-hidden="true" />
      <span>Loading dashboard…</span>
    </div>
  );
}
