"use client";

import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useWallet } from "@/components/wallet-provider";

type XamanCreateResponse = {
  uuid: string;
  next?: {
    always?: string;
    no_push_msg_received?: string;
  };
  refs?: {
    qr_png?: string;
    websocket_status?: string;
  };
};

type XamanStatusResponse = {
  resolved: boolean;
  signed: boolean;
  account: string | null;
  txid: string | null;
};

export function ConnectXaman() {
  const { setConnectedWallet } = useWallet();
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [payload, setPayload] = useState<XamanCreateResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !payload?.uuid) {
      return;
    }

    const intervalId = window.setInterval(async () => {
      const res = await fetch(`/api/xaman/payload?uuid=${payload.uuid}`, {
        cache: "no-store",
      });

      if (!res.ok) {
        return;
      }

      const status = (await res.json()) as XamanStatusResponse;
      if (status.resolved && status.signed && status.account) {
        setConnectedWallet({
          address: status.account,
          walletType: "xaman",
          userToken: null,
        });
        window.clearInterval(intervalId);
        setOpen(false);
      }
    }, 2000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [open, payload?.uuid, setConnectedWallet]);

  async function handleConnect() {
    try {
      setError(null);
      setLoading(true);
      const response = await fetch("/api/xaman/connect", { method: "POST" });
      if (!response.ok) {
        throw new Error("Unable to create Xaman connect payload");
      }

      const data = (await response.json()) as XamanCreateResponse;
      setPayload(data);
      setOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button onClick={handleConnect} disabled={loading} type="button" variant="outline">
        {loading ? "Preparing Xaman..." : "Connect with Xaman"}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Connect with Xaman</DialogTitle>
            <DialogDescription>
              Scan the QR code with Xaman or open the deeplink from this browser.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {payload?.refs?.qr_png ? (
              <>
                {/* Xaman QR URLs are dynamic external assets. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img alt="Xaman QR code" className="mx-auto h-56 w-56 rounded-md border" src={payload.refs.qr_png} />
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Loading QR code...</p>
            )}

            {payload?.next?.always ? (
              <a
                className="inline-flex text-sm font-medium text-primary underline"
                href={payload.next.always}
                rel="noopener noreferrer"
                target="_blank"
              >
                Open Xaman deeplink
              </a>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </>
  );
}
