export default function PageSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-8" aria-busy="true">
      <span className="sr-only" role="status">Loading…</span>
      <div className="h-8 w-56 animate-pulse rounded bg-muted" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-muted" />)}
      </div>
      <div className="h-64 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
