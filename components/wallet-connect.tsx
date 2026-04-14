"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConnectCrossmark } from "@/components/connect-crossmark";
import { ConnectXaman } from "@/components/connect-xaman";
import { useWallet } from "@/components/wallet-provider";

function shortenAddress(address: string) {
  return `${address.slice(0, 8)}...${address.slice(-6)}`;
}

export function WalletConnect() {
  const { address, walletType, clearWallet } = useWallet();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Wallet Connection</CardTitle>
        <CardDescription>Connect with Xaman or Crossmark to sign XRPL transactions.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {address && walletType ? (
          <div className="flex items-center justify-between rounded-md border p-3">
            <p className="text-sm">
              Connected: <span className="font-medium">{shortenAddress(address)}</span> ({walletType})
            </p>
            <Button onClick={clearWallet} type="button" variant="ghost">
              Disconnect
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row">
            <ConnectXaman />
            <ConnectCrossmark />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
