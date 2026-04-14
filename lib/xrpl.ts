import { Client } from "xrpl";

const TESTNET_WS = "wss://s.altnet.rippletest.net:51233";

export function getXrplWsUrl() {
  // POC is intentionally locked to XRPL Testnet.
  return TESTNET_WS;
}

export function createXrplClient() {
  return new Client(getXrplWsUrl());
}
