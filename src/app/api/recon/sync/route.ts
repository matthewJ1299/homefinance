import { readableError } from "@/lib/utils/readable-error";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { setRequestContextFromSession } from "@/lib/auth/set-session-request-context";
import { featureDeniedResponse } from "@/lib/api/feature-gate";
import { ReconService } from "@/lib/services/recon/recon.service";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  setRequestContextFromSession(session);
  const blocked = featureDeniedResponse("recon");
  if (blocked) return blocked;
  const userId = Number(session.user.id);
  try {
    const body = (await request.json().catch(() => ({}))) as {
      since?: string;
      debug?: boolean;
      top?: number;
      skip?: number;
      mode?: string;
    };
    const service = new ReconService();

    // The connection bar's one-click syncs. `new` pages everything since the
    // last check; `older` backfills further into the mailbox.
    if (body.mode === "new" || body.mode === "older") {
      const result = await service.syncNewOrOlder(userId, body.mode);
      return NextResponse.json(result);
    }

    // The super-admin parser console's explicit since/top/skip controls.
    const since = typeof body.since === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.since) ? body.since : undefined;
    const debug = body.debug === true;
    const topRaw = typeof body.top === "number" ? body.top : Number.NaN;
    const top = Number.isFinite(topRaw) ? Math.floor(topRaw) : undefined;
    const safeTop = top != null && top > 0 ? Math.min(top, 1000) : undefined;
    const skipRaw = typeof body.skip === "number" ? body.skip : Number.NaN;
    const skip = Number.isFinite(skipRaw) ? Math.max(0, Math.min(Math.floor(skipRaw), 10_000)) : undefined;
    const result = await service.syncFromGraph(userId, since, debug, safeTop, skip);
    return NextResponse.json(result);
  } catch (e) {
    const msg = readableError(e, "sync_failed");
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
