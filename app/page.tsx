import { AccountBalance } from "@/components/account-balance";
import { SendXrpForm } from "@/components/send-xrp-form";
import { WalletConnect } from "@/components/wallet-connect";
import { WalletProvider } from "@/components/wallet-provider";

export default function Home() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl px-4 py-10 sm:px-6">
      <WalletProvider>
        <section className="mb-8 space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">XRPL Wallet PoC</h1>
          <p className="text-sm text-muted-foreground">
            Connect a wallet (Xaman or Crossmark), inspect balances, and sign XRP payments.
          </p>
        </section>

        <div className="space-y-6">
          <WalletConnect />
          <AccountBalance />
          <SendXrpForm />
        </div>
      </WalletProvider>
    </main>
  );
}
