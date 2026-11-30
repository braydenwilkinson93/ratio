import { prisma } from "@/lib/db";
import { POLL_ID, QUESTIONS } from "@/lib/poll";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ratio admin", robots: "noindex, nofollow" };

interface PageProps {
  searchParams: Promise<{ key?: string }>;
}

function bar(pct: number) {
  const filled = Math.round(pct / 5);
  return "█".repeat(filled) + "░".repeat(20 - filled);
}

export default async function AdminPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const secret = process.env.ADMIN_SECRET;

  if (!secret || params.key !== secret) {
    return (
      <main style={{ padding: "48px 20px", fontFamily: "system-ui", maxWidth: 560, margin: "0 auto" }}>
        <h1>Restricted</h1>
        <p>This dashboard requires an admin key.</p>
      </main>
    );
  }

  const rows = await prisma.pollResponse.findMany({
    where: { pollId: POLL_ID },
    select: { respondentId: true, questionId: true, option: true, zip: true, createdAt: true },
  });

  const respondents = new Map<string, { zip: string | null; createdAt: Date }>();
  for (const r of rows) {
    if (!respondents.has(r.respondentId)) {
      respondents.set(r.respondentId, { zip: r.zip, createdAt: r.createdAt });
    }
  }
  const total = respondents.size;

  const byQ = QUESTIONS.map((q) => {
    const counts = new Map<string, number>();
    let qTotal = 0;
    for (const r of rows) {
      if (r.questionId !== q.id) continue;
      qTotal++;
      const opt = r.option === "" ? "(skipped)" : r.option;
      counts.set(opt, (counts.get(opt) ?? 0) + 1);
    }
    return {
      q,
      total: qTotal,
      options: [...counts.entries()]
        .map(([option, count]) => ({
          option,
          count,
          pct: qTotal ? Math.round((count / qTotal) * 100) : 0,
        }))
        .sort((a, b) => b.count - a.count),
    };
  });

  const byZip = new Map<string, number>();
  for (const { zip } of respondents.values()) {
    const z = zip && zip.length === 5 ? zip : "(none)";
    byZip.set(z, (byZip.get(z) ?? 0) + 1);
  }
  const zipRows = [...byZip.entries()].sort((a, b) => b[1] - a[1]);

  const byDay = new Map<string, number>();
  for (const { createdAt } of respondents.values()) {
    const d = createdAt.toISOString().slice(0, 10);
    byDay.set(d, (byDay.get(d) ?? 0) + 1);
  }
  const dayRows = [...byDay.entries()].sort((a, b) => a[0].localeCompare(b[0]));

  const exportHref = `/api/admin/stats?format=csv&key=${encodeURIComponent(params.key!)}`;

  return (
    <main style={{ padding: "32px 20px", fontFamily: "system-ui", maxWidth: 760, margin: "0 auto" }}>
      <h1 style={{ fontSize: 28 }}>Ratio poll — Spencer County / CenterPoint</h1>
      <p style={{ fontSize: 20 }}>
        <strong>{total.toLocaleString()}</strong> responses
      </p>
      <p>
        <a href={exportHref} style={{ color: "#0b6" }}>
          Download CSV
        </a>
      </p>

      <h2>Per question</h2>
      {byQ.map(({ q, total: qt, options }) => (
        <section key={q.id} style={{ marginBottom: 24 }}>
          <h3 style={{ fontSize: 16 }}>
            Q{q.id} — {q.question}
          </h3>
          <p style={{ opacity: 0.7, fontSize: 13 }}>{qt} answers</p>
          {options.map((o) => (
            <div key={o.option} style={{ fontFamily: "monospace", fontSize: 14, margin: "4px 0" }}>
              {bar(o.pct)} {String(o.pct).padStart(3)}% · {o.count} — {o.option}
            </div>
          ))}
        </section>
      ))}

      <h2>By ZIP</h2>
      <ul>
        {zipRows.map(([zip, count]) => (
          <li key={zip}>
            {zip}: {count}
          </li>
        ))}
      </ul>

      <h2>By day</h2>
      <ul>
        {dayRows.map(([day, count]) => (
          <li key={day}>
            {day}: {count}
          </li>
        ))}
      </ul>
    </main>
  );
}
