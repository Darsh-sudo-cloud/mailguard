import { useEffect, useState } from "react";

type Row = { verdict: string; times_seen: number };

export default function Extras({ refresh }: { refresh: unknown }) {
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    fetch("/api/flagged?q=").then(r => r.json()).then(setRows).catch(() => setRows([]));
  }, [refresh]);

  const stats = [
    ["Flagged senders", rows.length],
    ["Confirmed fake", rows.filter(r => r.verdict === "fake").length],
    ["Total sightings", rows.reduce((sum, r) => sum + r.times_seen, 0)],
  ];

  return (
    <div className="mt-6 grid grid-cols-3 gap-3 text-center">
      {stats.map(([label, value]) => (
        <div key={label} className="border-2 border-black bg-white p-3">
          <p className="text-3xl font-bold">{value}</p>
          <p className="text-sm">{label}</p>
        </div>
      ))}
    </div>
  );
}