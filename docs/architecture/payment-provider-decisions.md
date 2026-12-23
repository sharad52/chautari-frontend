# Payment provider: decisions still to make

The site does not use a real payment provider yet. Payments go through a
provider-neutral path that a real provider can plug into without changing the
booking screens. Until the owner decides, the mock backend plays the provider
on a test page (`/mock-checkout/[paymentId]`, mock mode only, labelled "Test
payment page, no money moves").

This page lists what has to be decided. It does not recommend a provider.

## What is already fixed, whatever the provider

- **Hosted checkout only.** The visitor types card or wallet details on the
  provider's own page. Our site never collects, sees or stores card numbers,
  CVCs or wallet PINs. The booking note refuses text that looks like a card
  number.
- **The amount comes from the backend.** `POST /payments` carries only the
  booking number. The backend charges the booking's stored total, in the
  currency the trip is sold in, never converted.
- **The return redirect is not proof of payment.** `/payments/return` records
  the return for the backend and ignores its query, including any "status".
  A booking counts as paid only after the backend has verified the provider's
  signed webhook, or looked the payment up server to server.
- **Until then the visitor sees "Confirming payment".** The confirmation page
  checks every 3 seconds for 2 minutes, then says "Still confirming. We will
  email you; you can also check My bookings." Without JavaScript it shows a
  "Check again" link.
- **One booking and one live checkout per attempt.** Idempotency keys come from
  our server: the booking key from the visitor and the quote, the payment key
  from the visitor, the booking number and the attempt number. Refresh, Back
  and double clicks reuse the same booking and the same checkout.
- **Redirects go only to allowed hosts.** The browser is sent only to https
  checkout hosts listed in `PAYMENT_CHECKOUT_HOSTS`, which must be set when
  `API_MODE=http`. The same hosts are added to the CSP `form-action` on
  `/booking` pages only.
- **Full payment, once** (decision G7), until the owner chooses otherwise below.

## Decisions for the owner

| #   | Decision                                   | Questions to answer                                                                                                                                                                                    | What it changes here                                                                                                          |
| --- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Providers for Nepali wallets (NPR)**     | Which wallets do Nepali travellers use (for example eSewa, Khalti, Fonepay, ConnectIPS)? One aggregator or several direct contracts?                                                                   | `PAYMENT_CHECKOUT_HOSTS`; maybe a choice of method on the payment page.                                                       |
| 2   | **Provider for international cards (USD)** | Which card acquirer accepts a Nepali merchant and foreign cards? Is 3-D Secure handled on its hosted page?                                                                                             | Same; USD trips use this provider.                                                                                            |
| 3   | **Merchant account and settlement**        | Whose name is on the merchant account? Which bank account receives the money, in which currency, how often? Who reconciles payouts against bookings?                                                   | Admin payment screens may need payout references.                                                                             |
| 4   | **Deposit or full payment**                | Full price at booking (current), or a deposit now and the rest later? If a deposit: how much, and when is the rest due?                                                                                | Booking statuses, the payment page amount, reminders.                                                                         |
| 5   | **Fees**                                   | Who pays card and wallet fees: the agency or the traveller? Are fees shown as a separate line?                                                                                                         | Totals come from the backend either way. Any fee must be priced there, never in the browser.                                  |
| 6   | **Refunds and the refund policy**          | Who refunds, and through which dashboard? How much is refunded at each notice period? How long does a refund take?                                                                                     | Admin shows "Refund it in the payment provider's dashboard" (G9). The policy text lives in the package's cancellation policy. |
| 7   | **Webhooks and lookups**                   | Does the provider sign its webhooks? With which algorithm, and how are keys rotated? Can the backend look up a payment server to server when a webhook is late? How long can a payment stay "pending"? | The backend's verification. The frontend only shows its result.                                                               |
| 8   | **Currencies and hold time**               | Which trips sell in NPR and which in USD? How long does a checkout stay open? Is the seat hold (quote time plus 15 minutes) long enough for wallet top-ups?                                            | `holdExpiresAt` and checkout expiry come from the backend.                                                                    |
| 9   | **Receipts and tax invoices**              | Does the provider's receipt suffice, or must the agency issue a VAT or PAN invoice? Who numbers invoices, and in which currency?                                                                       | Possibly a receipt link on the booking page later.                                                                            |

## What to send the backend team after deciding

- Provider names, checkout hosts (for `PAYMENT_CHECKOUT_HOSTS`) and webhook
  details.
- The payment rule (deposit or full) and the fee rule.
- The refund policy text for the cancellation policy fields.

The backend's own duties are in `docs/api/backend-security-requirements.md`
(payments section).
