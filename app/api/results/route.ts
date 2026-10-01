import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { POLL_ID, QUESTIONS } from "@/lib/poll";

export const dynamic = "force-dynamic";

interface Row {
  questionId: number;
  option: string;
  count: bigint;
}

export async function GET() {
  try {
    const grouped = (await prisma.$queryRaw`
      SELECT "questionId", "option", COUNT(*)::bigint AS count
      FROM "PollResponse"
      WHERE "pollId" = ${POLL_ID}
      GROUP BY "questionId", "option"
      ORDER BY "questionId", count DESC
    `) as Row[];

    const respondents = await prisma.pollResponse.groupBy({
      by: ["respondentId"],
      where: { pollId: POLL_ID },
      _count: true,
    });
    const total = respondents.length;

    const byQuestion = QUESTIONS.map((q) => {
      const rows = grouped.filter((r) => r.questionId === q.id);
      const qTotal = rows.reduce((s, r) => s + Number(r.count), 0);
      return {
        id: q.id,
        question: q.question,
        total: qTotal,
        options: rows.map((r) => ({
          option: r.option === "" ? "(skipped)" : r.option,
          count: Number(r.count),
          pct: qTotal ? Math.round((Number(r.count) / qTotal) * 100) : 0,
        })),
      };
    });

    return NextResponse.json({ pollId: POLL_ID, total, byQuestion });
  } catch (err) {
    console.error("results error", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
