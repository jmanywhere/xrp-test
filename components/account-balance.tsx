"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useWallet } from "@/components/wallet-provider";

type TokenBalance = {
  currency: string;
  issuer: string;
  balance: string;
};

type AccountResponse = {
  xrpBalance: string;
  tokenBalances: TokenBalance[];
};

export function AccountBalance() {
  const { address } = useWallet();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accountData, setAccountData] = useState<AccountResponse | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);

  useEffect(() => {
    if (!address) {
      setAccountData(null);
      setError(null);
      return;
    }

    let active = true;

    async function loadAccountData() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/xrpl/account/${address}`, { cache: "no-store" });
        if (!response.ok) {
          throw new Error("Failed to fetch account balance");
        }

        const data = (await response.json()) as AccountResponse;
        if (active) {
          setAccountData(data);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Unknown error");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadAccountData();

    return () => {
      active = false;
    };
  }, [address, refreshNonce]);

  useEffect(() => {
    const onTxSubmitted = () => {
      setRefreshNonce((prev) => prev + 1);
    };

    window.addEventListener("xrpl:tx-submitted", onTxSubmitted);

    return () => {
      window.removeEventListener("xrpl:tx-submitted", onTxSubmitted);
    };
  }, []);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle>Account Balance</CardTitle>
            <CardDescription>Live XRPL account data for the connected wallet.</CardDescription>
          </div>
          <Button
            disabled={!address || loading}
            onClick={() => setRefreshNonce((prev) => prev + 1)}
            type="button"
            variant="outline"
          >
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {!address ? <p className="text-muted-foreground">Connect a wallet to load balances.</p> : null}

        {loading ? <p>Loading account data...</p> : null}
        {error ? <p className="text-destructive">{error}</p> : null}

        {address && accountData ? (
          <>
            <p>
              XRP Balance: <span className="font-medium">{accountData.xrpBalance}</span>
            </p>
            <div>
              <p className="mb-1 font-medium">Trust Line Tokens</p>
              {accountData.tokenBalances.length === 0 ? (
                <p className="text-muted-foreground">No trust line balances found.</p>
              ) : (
                <ul className="space-y-1">
                  {accountData.tokenBalances.map((token) => (
                    <li key={`${token.currency}-${token.issuer}`} className="rounded-md border p-2">
                      {token.balance} {token.currency} ({token.issuer})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
