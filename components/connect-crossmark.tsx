"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useWallet } from "@/components/wallet-provider";

type CrossmarkSignInResponse = {
  response?: {
    data?: {
      address?: string;
    };
  };
};

type CrossmarkSdk = {
  methods: {
    detect: () => Promise<unknown>;
    signInAndWait: () => Promise<CrossmarkSignInResponse>;
  };
};

async function getCrossmarkSdk() {
  const mod = await import("@crossmarkio/sdk");
  return mod.default as CrossmarkSdk;
}

export function ConnectCrossmark() {
  const { setConnectedWallet } = useWallet();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConnect() {
    try {
      setError(null);
      setLoading(true);

      const sdk = await getCrossmarkSdk();
      await sdk.methods.detect();
      const signInResult = await sdk.methods.signInAndWait();
      const address = signInResult.response?.data?.address;

      if (!address) {
        throw new Error("Crossmark did not return an address");
      }

      setConnectedWallet({
        address,
        walletType: "crossmark",
        userToken: null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button onClick={handleConnect} disabled={loading} type="button" variant="outline">
        {loading ? "Connecting Crossmark..." : "Connect with Crossmark"}
      </Button>
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </>
  );
}
