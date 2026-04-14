import "server-only";

import { XummSdk } from "xumm-sdk";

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

let sdk: XummSdk | null = null;

function getXamanEnv() {
  const apiKey = process.env.XUMM_API_KEY;
  const apiSecret = process.env.XUMM_API_SECRET;

  if (!apiKey || !apiSecret) {
    throw new Error("Missing XUMM_API_KEY or XUMM_API_SECRET");
  }

  return { apiKey, apiSecret };
}

export function getXamanSdk() {
  if (!sdk) {
    const { apiKey, apiSecret } = getXamanEnv();
    sdk = new XummSdk(apiKey, apiSecret);
  }

  return sdk;
}

export async function createXamanPayload(txjson: TxJsonPayload, customIdentifier?: string) {
  const xamanSdk = getXamanSdk();

  type CreatePayloadInput = Parameters<typeof xamanSdk.payload.create>[0];
  const payloadInput = {
    txjson,
    options: {
      force_network: "TESTNET",
    },
    custom_meta: customIdentifier
      ? {
          identifier: customIdentifier,
        }
      : undefined,
  } as unknown as CreatePayloadInput;

  return xamanSdk.payload.create(payloadInput, true);
}

export async function getXamanPayload(uuid: string) {
  const xamanSdk = getXamanSdk();
  return xamanSdk.payload.get(uuid);
}
