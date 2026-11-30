import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { POLL_ID } from "@/lib/poll";
import { PollClient } from "@/components/poll-client";
import { AlreadyVoted } from "@/components/already-voted";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ kiosk?: string }>;
}

export default async function PollPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const kiosk = params.kiosk === "1";

  let alreadyVoted = false;
  if (!kiosk) {
    const jar = await cookies();
    const deviceId = jar.get("ratio_device")?.value;
    if (deviceId) {
      const existing = await prisma.pollResponse.findFirst({
        where: { pollId: POLL_ID, deviceId },
        select: { id: true },
      });
      alreadyVoted = !!existing;
    }
  }

  return (
    <div className="ratio-capsule-page">
      <div className="capsule-atmosphere" />
      <div className="capsule-device-stage">
        {alreadyVoted && !kiosk ? <AlreadyVoted /> : <PollClient kiosk={kiosk} />}
      </div>
    </div>
  );
}
