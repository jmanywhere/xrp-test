"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type WalletType = "xaman" | "crossmark";

type WalletState = {
  address: string | null;
  walletType: WalletType | null;
  userToken: string | null;
};

type WalletContextValue = WalletState & {
  setConnectedWallet: (nextState: WalletState) => void;
  clearWallet: () => void;
};

const STORAGE_KEY = "xrp-wallet-session-v1";

const WalletContext = createContext<WalletContextValue | null>(null);

function readWalletState(): WalletState {
  if (typeof window === "undefined") {
    return { address: null, walletType: null, userToken: null };
  }

  const raw = window.sessionStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return { address: null, walletType: null, userToken: null };
  }

  try {
    const parsed = JSON.parse(raw) as WalletState;
    return {
      address: parsed.address ?? null,
      walletType: parsed.walletType ?? null,
      userToken: parsed.userToken ?? null,
    };
  } catch {
    return { address: null, walletType: null, userToken: null };
  }
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<WalletState>(() => readWalletState());

  useEffect(() => {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const value = useMemo<WalletContextValue>(
    () => ({
      ...state,
      setConnectedWallet: (nextState: WalletState) => setState(nextState),
      clearWallet: () => {
        setState({
          address: null,
          walletType: null,
          userToken: null,
        });
      },
    }),
    [state]
  );

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const context = useContext(WalletContext);
  if (!context) {
    throw new Error("useWallet must be used within WalletProvider");
  }
  return context;
}
