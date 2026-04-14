import { NextResponse } from "next/server";
import { dropsToXrp, isValidClassicAddress } from "xrpl";

import { logError } from "@/lib/server-log";
import { createXrplClient } from "@/lib/xrpl";

export const runtime = "nodejs";

type AccountData = {
  Account: string;
  Balance: string;
  Sequence: number;
  OwnerCount?: number;
};

type TrustLine = {
  currency: string;
  account: string;
  balance: string;
};

export async function GET(_: Request, { params }: { params: Promise<{ address: string }> }) {
  const { address } = await params;

  if (!isValidClassicAddress(address)) {
    return NextResponse.json({ error: "Invalid XRPL address" }, { status: 400 });
  }

  const client = createXrplClient();

  try {
    await client.connect();

    const [accountInfo, accountLines] = await Promise.all([
      client.request({
        command: "account_info",
        account: address,
        ledger_index: "validated",
      }),
      client.request({
        command: "account_lines",
        account: address,
        ledger_index: "validated",
      }),
    ]);

    const accountData = accountInfo.result.account_data as AccountData;
    const lines = accountLines.result.lines as TrustLine[];

    const tokenBalances = lines.map((line) => ({
      currency: line.currency,
      issuer: line.account,
      balance: line.balance,
    }));

    return NextResponse.json({
      address: accountData.Account,
      xrpBalance: dropsToXrp(accountData.Balance),
      sequence: accountData.Sequence,
      ownerCount: accountData.OwnerCount ?? 0,
      tokenBalances,
    });
  } catch (error) {
    logError("xrpl_account_fetch_failed", {
      address,
      error: error instanceof Error ? error.message : "Unknown error",
    });

    return NextResponse.json({ error: "Unable to fetch XRPL account data" }, { status: 500 });
  } finally {
    if (client.isConnected()) {
      await client.disconnect();
    }
  }
}
