"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { isValidClassicAddress, xrpToDrops } from "xrpl";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useWallet } from "@/components/wallet-provider";

type TokenBalance = {
  currency: string;
  issuer: string;
  balance: string;
};

type AccountData = {
  tokenBalances: TokenBalance[];
};

type XamanCreateResponse = {
  uuid: string;
  next?: {
    always?: string;
  };
  refs?: {
    qr_png?: string;
  };
};

type XamanStatusResponse = {
  resolved: boolean;
  signed: boolean;
  txid: string | null;
};

type CrossmarkSubmitResponse = {
  response?: {
    data?: {
      resp?: {
        hash?: string;
        result?: {
          hash?: string;
        };
      };
    };
  };
};

type PaymentAmount = string | { currency: string; value: string; issuer: string };

type CrossmarkSdk = {
  methods: {
    signAndSubmitAndWait: (tx: Record<string, string | number | PaymentAmount>) => Promise<CrossmarkSubmitResponse>;
  };
};

const MAX_UINT32 = 4_294_967_295;

async function getCrossmarkSdk() {
  const mod = await import("@crossmarkio/sdk");
  return mod.default as CrossmarkSdk;
}

function tokenId(t: TokenBalance) {
  return `${t.currency}|${t.issuer}`;
}

export function SendXrpForm() {
  const { address, walletType } = useWallet();
  const [destination, setDestination] = useState("");
  const [amount, setAmount] = useState("");
  const [destinationTag, setDestinationTag] = useState("");
  const [assetKind, setAssetKind] = useState<"xrp" | "token">("xrp");
  const [selectedTokenId, setSelectedTokenId] = useState<string>("");
  const [tokenBalances, setTokenBalances] = useState<TokenBalance[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successHash, setSuccessHash] = useState<string | null>(null);
  const [xamanDialogOpen, setXamanDialogOpen] = useState(false);
  const [xamanPayload, setXamanPayload] = useState<XamanCreateResponse | null>(null);

  const fetchAccountData = useCallback(async () => {
    if (!address) {
      setTokenBalances([]);
      return;
    }
    try {
      const res = await fetch(`/api/xrpl/account/${address}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as AccountData;
      setTokenBalances(data.tokenBalances ?? []);
      if (selectedTokenId && !(data.tokenBalances ?? []).some((t) => tokenId(t) === selectedTokenId)) {
        setSelectedTokenId("");
      }
    } catch {
      setTokenBalances([]);
    }
  }, [address, selectedTokenId]);

  useEffect(() => {
    void fetchAccountData();
  }, [fetchAccountData]);

  useEffect(() => {
    const onTxSubmitted = () => {
      void fetchAccountData();
    };
    window.addEventListener("xrpl:tx-submitted", onTxSubmitted);
    return () => window.removeEventListener("xrpl:tx-submitted", onTxSubmitted);
  }, [fetchAccountData]);

  const selectedToken = useMemo(
    () => tokenBalances.find((t) => tokenId(t) === selectedTokenId) ?? null,
    [tokenBalances, selectedTokenId]
  );

  const destinationId = useId();
  const tokenSelectId = useId();
  const amountId = useId();
  const destTagId = useId();

  const parsedDestinationTag = useMemo(() => {
    const value = destinationTag.trim();
    if (!value) {
      return null;
    }
    if (!/^\d+$/.test(value)) {
      return Number.NaN;
    }
    const tag = Number(value);
    if (!Number.isInteger(tag) || tag < 0 || tag > MAX_UINT32) {
      return Number.NaN;
    }
    return tag;
  }, [destinationTag]);

  const amountValid = useMemo(() => {
    const num = Number(amount);
    return Number.isFinite(num) && num > 0;
  }, [amount]);

  const canSubmit = useMemo(() => {
    if (!walletType || !address) return false;
    if (!isValidClassicAddress(destination)) return false;
    if (!amountValid) return false;
    if (destinationTag.trim() && Number.isNaN(parsedDestinationTag)) return false;
    if (assetKind === "token") {
      if (!selectedTokenId || !selectedToken) return false;
    }
    return true;
  }, [
    address,
    amountValid,
    assetKind,
    destination,
    destinationTag,
    parsedDestinationTag,
    selectedToken,
    selectedTokenId,
    walletType,
  ]);

  useEffect(() => {
    if (!xamanDialogOpen || !xamanPayload?.uuid) {
      return;
    }

    const intervalId = window.setInterval(async () => {
      const statusResponse = await fetch(`/api/xaman/payload?uuid=${xamanPayload.uuid}`, {
        cache: "no-store",
      });
      if (!statusResponse.ok) {
        return;
      }
      const status = (await statusResponse.json()) as XamanStatusResponse;
      if (status.resolved) {
        window.clearInterval(intervalId);
        setXamanDialogOpen(false);

        if (status.signed && status.txid) {
          setSuccessHash(status.txid);
          setError(null);
          window.dispatchEvent(new Event("xrpl:tx-submitted"));
        } else {
          setError("Xaman request was resolved without a signed transaction.");
        }
      }
    }, 2000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [xamanDialogOpen, xamanPayload?.uuid]);

  function buildPaymentAmount(): PaymentAmount {
    if (assetKind === "xrp") {
      return xrpToDrops(amount);
    }
    if (!selectedToken) {
      throw new Error("No token selected");
    }
    return {
      currency: selectedToken.currency,
      value: amount,
      issuer: selectedToken.issuer,
    };
  }

  async function submitViaXaman() {
    if (!address) {
      throw new Error("Missing connected Xaman address");
    }

    const txjson: Record<string, string | number | PaymentAmount> = {
      TransactionType: "Payment",
      Account: address,
      Destination: destination,
      Amount: buildPaymentAmount(),
    };

    if (parsedDestinationTag !== null) {
      if (Number.isNaN(parsedDestinationTag)) {
        throw new Error("Destination tag must be a whole number between 0 and 4294967295");
      }
      txjson.DestinationTag = parsedDestinationTag;
    }

    const payloadResponse = await fetch("/api/xaman/payload", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ txjson }),
    });

    if (!payloadResponse.ok) {
      throw new Error("Failed to create Xaman payment payload");
    }

    const payload = (await payloadResponse.json()) as XamanCreateResponse;
    setXamanPayload(payload);
    setXamanDialogOpen(true);
  }

  async function submitViaCrossmark() {
    if (!address) {
      throw new Error("Missing connected Crossmark address");
    }

    const tx: Record<string, string | number | PaymentAmount> = {
      TransactionType: "Payment",
      Account: address,
      Destination: destination,
      Amount: buildPaymentAmount(),
    };

    if (parsedDestinationTag !== null) {
      if (Number.isNaN(parsedDestinationTag)) {
        throw new Error("Destination tag must be a whole number between 0 and 4294967295");
      }
      tx.DestinationTag = parsedDestinationTag;
    }

    const sdk = await getCrossmarkSdk();
    const result = await sdk.methods.signAndSubmitAndWait(tx);
    const hash = result.response?.data?.resp?.hash ?? result.response?.data?.resp?.result?.hash ?? null;

    if (!hash) {
      throw new Error("Crossmark did not return a transaction hash");
    }

    setSuccessHash(hash);
    window.dispatchEvent(new Event("xrpl:tx-submitted"));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit || !walletType) {
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      setSuccessHash(null);

      if (walletType === "xaman") {
        await submitViaXaman();
      } else {
        await submitViaCrossmark();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Send XRP or token</CardTitle>
          <CardDescription>
            Send XRP or an issued token (from your trust lines) to any address.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label htmlFor={destinationId}>Destination address</Label>
              <Input
                id={destinationId}
                onChange={(event) => setDestination(event.target.value.trim())}
                placeholder="r..."
                value={destination}
              />
            </div>

            <div className="space-y-2">
              <Label>Asset</Label>
              <div className="flex flex-wrap gap-4">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    checked={assetKind === "xrp"}
                    className="h-4 w-4"
                    name="asset"
                    onChange={() => {
                      setAssetKind("xrp");
                      setSelectedTokenId("");
                    }}
                    type="radio"
                  />
                  <span>XRP</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    checked={assetKind === "token"}
                    className="h-4 w-4"
                    name="asset"
                    onChange={() => setAssetKind("token")}
                    type="radio"
                  />
                  <span>Issued token</span>
                </label>
              </div>
            </div>

            {assetKind === "token" ? (
              <div className="space-y-2">
                <Label htmlFor={tokenSelectId}>Token</Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
                  id={tokenSelectId}
                  onChange={(event) => setSelectedTokenId(event.target.value)}
                  value={selectedTokenId}
                >
                  <option value="">Select a token</option>
                  {tokenBalances.map((t) => (
                    <option key={tokenId(t)} value={tokenId(t)}>
                      {t.currency} ({t.issuer.slice(0, 8)}…) — balance: {t.balance}
                    </option>
                  ))}
                </select>
                {tokenBalances.length === 0 && address ? (
                  <p className="text-xs text-muted-foreground">No trust lines. Create one to send tokens.</p>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor={amountId}>
                Amount {assetKind === "xrp" ? "(XRP)" : selectedToken ? `(${selectedToken.currency})` : ""}
              </Label>
              <Input
                id={amountId}
                inputMode="decimal"
                onChange={(event) => setAmount(event.target.value)}
                placeholder={assetKind === "xrp" ? "10" : "0"}
                value={amount}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor={destTagId}>Destination tag (optional)</Label>
              <Input
                id={destTagId}
                inputMode="numeric"
                onChange={(event) => setDestinationTag(event.target.value)}
                placeholder="12345"
                value={destinationTag}
              />
              {destinationTag.trim() && Number.isNaN(parsedDestinationTag) ? (
                <p className="text-xs text-destructive">Use an integer from 0 to 4294967295.</p>
              ) : null}
            </div>

            <Button disabled={!canSubmit || submitting} type="submit">
              {submitting ? "Submitting..." : `Send with ${walletType ?? "wallet"}`}
            </Button>
          </form>

          {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
          {successHash ? (
            <p className="mt-3 text-sm text-green-600">
              Transaction submitted:{" "}
              <a
                className="underline"
                href={`https://testnet.xrpl.org/transactions/${successHash}`}
                rel="noopener noreferrer"
                target="_blank"
              >
                {successHash}
              </a>
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Dialog onOpenChange={setXamanDialogOpen} open={xamanDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sign transaction in Xaman</DialogTitle>
            <DialogDescription>
              Scan the QR code in Xaman or open the deeplink to sign this payment.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {xamanPayload?.refs?.qr_png ? (
              <>
                {/* Xaman QR URLs are dynamic external assets. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt="Xaman payment QR code"
                  className="mx-auto h-56 w-56 rounded-md border"
                  src={xamanPayload.refs.qr_png}
                />
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Loading QR code...</p>
            )}
            {xamanPayload?.next?.always ? (
              <a
                className="inline-flex text-sm font-medium text-primary underline"
                href={xamanPayload.next.always}
                rel="noopener noreferrer"
                target="_blank"
              >
                Open Xaman deeplink
              </a>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
