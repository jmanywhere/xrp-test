import { NextResponse } from "next/server";

import { logError, logInfo } from "@/lib/server-log";
import { createXamanPayload } from "@/lib/xaman";

export const runtime = "nodejs";

export async function POST() {
  try {
    const created = await createXamanPayload(
      {
        TransactionType: "SignIn",
      },
      "xrp-test-connect"
    );

    if (!created) {
      return NextResponse.json({ error: "Failed to create connect payload" }, { status: 502 });
    }

    logInfo("xaman_connect_payload_created", { uuid: created.uuid });

    return NextResponse.json({
      uuid: created.uuid,
      next: created.next,
      refs: created.refs,
      pushed: created.pushed,
    });
  } catch (error) {
    logError("xaman_connect_create_failed", {
      error: error instanceof Error ? error.message : "Unknown error",
    });

    return NextResponse.json({ error: "Unable to create connect payload" }, { status: 500 });
  }
}
