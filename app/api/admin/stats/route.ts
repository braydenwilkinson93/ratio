import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { POLL_ID, QUESTIONS } from "@/lib/poll";

export const dynamic = "force-dynamic";

function authorized(req: Request): boolean {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) return false;
  const url = new URL(req.url);
  return url.searchParams.get("key") === secret;
}

export async function GET(req: Request) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const url = new URL(req.url);
    const secret = url.searchParams.get("key") ?? "";

    if (url.searchParams.get("format") === "csv") {
      const rows = await prisma.pollResponse.findMany({
        where: { pollId: POLL_ID },
        orderBy: { createdAt: "asc" },
      });
      const qLabel = (id: number) => QUESTIONS.find((q) => q.id === id)?.question ?? `Q${id}`;
      const esc = (v: string | null) => `"${(v ?? "").replace(/"/g, '""')}"`;
      const csv = [
        "created_at,respondent_id,question_id,question,option,zip,device_id",
        ...rows.map((r) =>
          [
            r.createdAt.toISOString(),
            r.respondentId,
            r.questionId,
            esc(qLabel(r.questionId)),
            esc(r.option),
            r.zip ?? "",
            r.deviceId,
          ].join(",")
        ),
      ].join("\n");
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv",
          "Content-Disposition": `attachment; filename="ratio-${POLL_ID}-responses.csv"`,
        },
      });
    }

    const respondents = await prisma.pollResponse.findMany({
      where: { pollId: POLL_ID },
      select: { respondentId: true, zip: true, createdAt: true },
    });
    const seen = new Map<string, { zip: string | null; createdAt: Date }>();
    for (const r of respondents) {
      if (!seen.has(r.respondentId)) {
        seen.set(r.respondentId, { zip: r.zip, createdAt: r.createdAt });
      }
    }
    const total = seen.size;

    const byZip = new Map<string, number>();
    for (const { zip } of seen.values()) {
      const z = zip && zip.length === 5 ? zip : "(none)";
      byZip.set(z, (byZip.get(z) ?? 0) + 1);
    }

    const byDay = new Map<string, number>();
    for (const { createdAt } of seen.values()) {
      const d = createdAt.toISOString().slice(0, 10);
      byDay.set(d, (byDay.get(d) ?? 0) + 1);
    }

    return NextResponse.json({
      pollId: POLL_ID,
      total,
      byZip: [...byZip.entries()]
        .map(([zip, count]) => ({ zip, count }))
        .sort((a, b) => b.count - a.count),
      byDay: [...byDay.entries()]
        .map(([day, count]) => ({ day, count }))
        .sort((a, b) => a.day.localeCompare(b.day)),
      exportUrl: `/api/admin/stats?format=csv&key=${encodeURIComponent(secret)}`,
    });
  } catch (err) {
    console.error("admin error", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
