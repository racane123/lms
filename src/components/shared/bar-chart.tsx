export function BarChart({ data, label }: { data: { label: string; value: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const total = data.reduce((s, d) => s + d.value, 0);
  return (
    <figure className="space-y-2">
      <div role="img" aria-label={`${label}: ${total} in total over ${data.length} days`} className="flex h-32 items-end gap-0.5">
        {data.map((d) => (
          <div
            key={d.label} title={`${d.label}: ${d.value}`}
            className="flex-1 rounded-t bg-primary/80"
            style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 3 : 0 }}
          />
        ))}
      </div>
      <figcaption className="flex justify-between text-xs text-muted-foreground">
        <span>{data[0]?.label}</span><span>{data[data.length - 1]?.label}</span>
      </figcaption>
    </figure>
  );
}
