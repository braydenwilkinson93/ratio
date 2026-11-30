import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { createHash, randomUUID } from "crypto";
import { prisma } from "@/lib/db";
import { POLL_ID, QUESTIONS, validateSubmission, ZIP_RE } from "@/lib/poll";

const DEVICE_COOKIE = "ratio_device";
const RATE_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const RATE_MAX = 30; // submissions per IP hash per hour (festival-friendly)

async function ipHash(req: Request): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  const real = h.get("x-real-ip") ?? "";
  const ip = fwd || real || "unknown";
  const salt = process.env.IP_SALT ?? "ratio-dev-salt";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // same-origin form posts / curl have no Origin
  try {
    const o = new URL(origin);
    const host = req.headers.get("host") ?? "";
    return o.host === host;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  try {
    if (!sameOrigin(req)) {
      return NextResponse.json({ error: "Bad origin" }, { status: 403 });
    }

    const raw = await req.text();
    if (raw.length > 10 * 1024) {
      return NextResponse.json({ error: "Body too large" }, { status: 413 });
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const validated = validateSubmission(parsed);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }
    const { answers } = validated;

    const url = new URL(req.url);
    const kiosk = url.searchParams.get("kiosk") === "1";

    const jar = await cookies();
    let deviceId = jar.get(DEVICE_COOKIE)?.value;
    if (!deviceId) {
      deviceId = randomUUID();
    }
    const hash = await ipHash(req);

    // Rate limit per IP hash (always on, incl. kiosk).
    const windowStart = new Date(Math.floor(Date.now() / RATE_WINDOW_MS) * RATE_WINDOW_MS);
    const rl = await prisma.rateLimit.upsert({
      where: { actorHash_window: { actorHash: hash, window: windowStart } },
      update: { count: { increment: 1 } },
      create: { actorHash: hash, window: windowStart, count: 1 },
    });
    if (rl.count > RATE_MAX) {
      return NextResponse.json({ error: "Too many submissions, try again later" }, { status: 429 });
    }

    // One vote per device cookie — skipped in kiosk mode.
    if (!kiosk) {
      const existing = await prisma.pollResponse.findFirst({
        where: { pollId: POLL_ID, deviceId },
        select: { id: true },
      });
      if (existing) {
        return NextResponse.json({ error: "This device has already responded" }, { status: 409 });
      }
    }

    const respondentId = randomUUID();
    const zip = answers[5] && ZIP_RE.test(answers[5]) ? answers[5] : null;

    await prisma.$transaction(
      QUESTIONS.map((q) =>
        prisma.pollResponse.create({
          data: {
            pollId: POLL_ID,
            respondentId,
            questionId: q.id,
            option: answers[q.id],
            zip,
            deviceId,
            ipHash: hash,
          },
        })
      )
    );

    const res = NextResponse.json({ ok: true, respondentId }, { status: 200 });
    res.cookies.set(DEVICE_COOKIE, deviceId, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
      secure: process.env.NODE_ENV === "production",
    });
    return res;
  } catch (err) {
    console.error("vote error", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
