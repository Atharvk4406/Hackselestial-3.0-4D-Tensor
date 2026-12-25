// Compact strip at the bottom of Privacy & Consent: what is stored (nothing) and what is held in memory.
import { STORAGE_FACTS } from "@/lib/privacy";
import { useLiveSessions } from "@/lib/session-store";

export function TelemetryBar() {
  const sessions = useLiveSessions();
  const readings = sessions.reduce((total, session) => total + session.attention.length, 0);

  const items = [
    { label: "Video Storage", value: `${STORAGE_FACTS.videoBytesStored} Bytes` },
    { label: "Face Embeddings Saved", value: String(STORAGE_FACTS.faceEmbeddingsSaved) },
    { label: "Active Retention Policy", value: STORAGE_FACTS.retentionPolicy },
    {
      label: "Held in RAM now",
      value: `${sessions.length} session ${sessions.length === 1 ? "report" : "reports"} · ${readings} readings`,
    },
  ];

  return (
    <section aria-label="Live telemetry inspector" className="rounded-md border bg-card">
      <dl className="flex flex-wrap items-center gap-x-6 gap-y-1.5 px-4 py-2">
        <div className="flex items-center gap-1.5">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
          <span className="label-caps">Telemetry</span>
        </div>
        {items.map((item) => (
          <div key={item.label} className="flex items-baseline gap-1.5 text-xs">
            <dt className="text-muted-foreground">{item.label}:</dt>
            <dd className="font-mono font-medium tabular-nums">{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
