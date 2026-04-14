# XRPL Wallet PoC (Xaman + Crossmark)

This app is a proof of concept for XRP Ledger wallet UX:

- Connect with **Xaman** (formerly Xumm) via QR/deeplink payloads
- Connect with **Crossmark** browser extension
- Fetch XRPL account balances and trust lines
- Submit XRP Payment transactions through the connected wallet

## Tech stack

- Next.js (App Router) + React + TypeScript
- `xrpl` for XRP Ledger requests and tx data helpers
- `xumm-sdk` for Xaman payload creation (backend only)
- `@crossmarkio/sdk` for Crossmark signing (frontend only)
- Tailwind + shadcn/ui for UI components

## Environment variables

Copy the example file:

```bash
cp .env.example .env.local
```

Set the required values:

```bash
XUMM_API_KEY=your_xaman_api_key
XUMM_API_SECRET=your_xaman_api_secret
```

Notes:

- Xaman app is formerly called Xumm, but SDK name is still `xumm-sdk`.
- Keep `XUMM_API_SECRET` server-only. Never expose it in client code.
- App is intentionally locked to XRPL Testnet.

## Run locally

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`.

## API routes

- `POST /api/xaman/connect` - create Xaman connect payload (`SignIn`)
- `POST /api/xaman/payload` - create a generic Xaman tx payload
- `GET /api/xaman/payload?uuid=<payload_uuid>` - check payload resolution status
- `GET /api/xrpl/account/:address` - account XRP + trust line balances

## Current PoC behavior

- Wallet connection:
  - Xaman: QR/deeplink flow + polling payload status
  - Crossmark: `signInAndWait()` flow
- Send XRP:
  - Xaman: create Payment payload and sign in app
  - Crossmark: `signAndSubmitAndWait(tx)` in extension

## Next steps

- Add token transfer/trust line creation UX (`TrustSet`, issued currency flows)
- Add richer tx status and webhook-backed confirmation
- Add webhook-driven payload resolution for Xaman in production
