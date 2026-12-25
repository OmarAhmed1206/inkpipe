# Inkpipe Production Deployment & Payment Setup Guide

Everything in Inkpipe is designed so you can go from localhost to live users in under 30 minutes.

---

## 1. Database (PostgreSQL — Supabase or Neon Free Tier)
1. Create a free PostgreSQL database on **Supabase** or **Neon**.
2. Open the SQL editor and run `apps/api/schema.sql`.
3. Copy the connection string into `DATABASE_URL` inside your backend environment variables.

## 2. Backend Hosting (`apps/api` on Railway or Fly.io)
Deploy `apps/api/Dockerfile` and set these environment variables:
```env
ENV=production
DATABASE_URL=postgresql://...
JWT_SECRET=<generate-a-64-char-random-string>
FRONTEND_ORIGINS=https://your-domain.com,https://www.your-domain.com
RESEND_API_KEY=<from-resend.com>
EMAIL_FROM=Inkpipe <no-reply@your-domain.com>
```

## 3. Frontend Hosting (`apps/web` on Vercel or Cloudflare Pages)
Connect `apps/web` and set:
```env
NEXT_PUBLIC_API_URL=https://api.your-domain.com
```

---

## 4. Connecting Live Payment Gateways (Where Money Reaches You)

> **Why did local checkout show Sandbox Mode?**
> Real payment processors require merchant API keys from your own registered account so money goes straight to your bank/PayPal instead of nowhere. Until you add those keys to `apps/api/.env` (or your cloud host's env vars), Inkpipe runs **Local Sandbox Checkout** in `ENV=development`.

### Option A — PayPal (Global USD → PayPal / Bank)
1. Go to [developer.paypal.com](https://developer.paypal.com) → **Apps & Credentials** → Create App.
2. Copy **Client ID** (`PAYPAL_CLIENT_ID`) and **Secret** (`PAYPAL_CLIENT_SECRET`).
3. Add a Webhook pointing to `https://api.your-domain.com/v1/billing/webhooks/paypal` for `PAYMENT.CAPTURE.COMPLETED` and `BILLING.SUBSCRIPTION.CANCELLED`, and copy `PAYPAL_WEBHOOK_ID`.
4. Set `PAYPAL_MODE=live` in production.

### Option B — LemonSqueezy (Global Cards, Apple Pay, Google Pay + Auto VAT)
1. Create a store on [app.lemonsqueezy.com](https://app.lemonsqueezy.com) and create two products: **Inkpipe Pro** and **Inkpipe Team**.
2. Copy their checkout links into `LEMONSQUEEZY_PRO_CHECKOUT_URL` and `LEMONSQUEEZY_TEAM_CHECKOUT_URL`.
3. Under **Settings → Webhooks**, point `https://api.your-domain.com/v1/billing/webhooks/lemonsqueezy` with your secret (`LEMONSQUEEZY_WEBHOOK_SECRET`).
4. Payouts settle to your bank via SWIFT or Payoneer/Wise.

### Option C — Paymob (Egypt EGP: Visa/MC, Meeza, Wallets, InstaPay)
1. Register your merchant account on [accept.paymob.com](https://accept.paymob.com).
2. Copy your **API Key** (`PAYMOB_API_KEY`), **HMAC Secret** (`PAYMOB_HMAC_SECRET`), **Integration ID** (`PAYMOB_INTEGRATION_ID`), and **Iframe ID** (`PAYMOB_IFRAME_ID`).
3. Set Transaction Processed Callback URL to `https://api.your-domain.com/v1/billing/webhooks/paymob`.
4. Settlements go directly into your Egyptian bank account in EGP.
