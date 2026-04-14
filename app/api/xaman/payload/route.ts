import { NextRequest, NextResponse } from "next/server";

import { logError, logInfo, logWarn } from "@/lib/server-log";
import { createXamanPayload, getXamanPayload } from "@/lib/xaman";

export const runtime = "nodejs";

type TxJsonPayload = {
  TransactionType: string;
  [key: string]:
    | string
    | number
    | boolean
    | null
    | undefined
    | Record<string, string | number | boolean | null | undefined>;
};

type CreatePayloadRequest = {
  txjson?: TxJsonPayload;
};

function isValidTxJson(value: unknown): value is TxJsonPayload {
  if (!value || typeof value !== "object") {
    return false;
  }

  const txJson = value as Record<string, unknown>;
  return typeof txJson.TransactionType === "string" && txJson.TransactionType.length > 0;
}

export async function POST(request: NextRequest) {
  let txType = "unknown";
  try {
    const body = (await request.json()) as CreatePayloadRequest;

    if (!isValidTxJson(body.txjson)) {
      return NextResponse.json({ error: "Invalid txjson payload" }, { status: 400 });
    }
    txType = body.txjson.TransactionType;

    const created = await createXamanPayload(body.txjson, "xrp-test-send-xrp");

    if (!created) {
      logWarn("xaman_payload_create_returned_null", { txType: body.txjson.TransactionType });
      return NextResponse.json({ error: "Failed to create Xaman payload" }, { status: 502 });
    }

    logInfo("xaman_payload_created", { uuid: created.uuid, txType: body.txjson.TransactionType });

    return NextResponse.json({
      uuid: created.uuid,
      next: created.next,
      refs: created.refs,
      pushed: created.pushed,
    });
  } catch (error) {
    logError("xaman_payload_create_failed", {
      txType,
      error: error instanceof Error ? error.message : "Unknown error",
    });

    return NextResponse.json(
      {
        error:
          error instanceof Error ? `Unable to create payload: ${error.message}` : "Unable to create payload",
      },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const uuid = request.nextUrl.searchParams.get("uuid");
    if (!uuid) {
      return NextResponse.json({ error: "Missing uuid query parameter" }, { status: 400 });
    }

    const payload = await getXamanPayload(uuid);
    if (!payload) {
      return NextResponse.json({ error: "Payload not found" }, { status: 404 });
    }

    return NextResponse.json({
      uuid: payload.meta.uuid,
      resolved: payload.meta.resolved,
      signed: payload.meta.signed,
      cancelled: payload.meta.cancelled,
      expired: payload.meta.expired,
      account: payload.response.account ?? null,
      txid: payload.response.txid ?? null,
      txblob: payload.response.hex ?? null,
    });
  } catch (error) {
    logError("xaman_payload_fetch_failed", {
      error: error instanceof Error ? error.message : "Unknown error",
    });

    return NextResponse.json({ error: "Unable to fetch payload status" }, { status: 500 });
  }
}
