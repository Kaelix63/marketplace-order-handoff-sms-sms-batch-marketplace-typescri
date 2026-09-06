# Send marketplace handoff SMS batches with message-level status

```bash
npm install
npm test
npm run typecheck
```

This test pushes three marketplace orders through the handoff logic. One has buyer consent and is ready for pickup, another never got consent, and the third is still waiting on the seller. We expect exactly one SMS to fire with a `delivered` status while the other two get explicit skip reasons. It runs against a recorded gateway, so no real network call leaves the process.

## Run a real handoff

Infrai keeps sending and message status behind one API and a single `INFRAI_API_KEY`. That compact REST surface stays separate from the messy seller, buyer, and order policy code.

```bash
export INFRAI_API_KEY="your-key"
export DEMO_BUYER_PHONE="+14155550101"
npm run demo
```

The sample fires one neutral handoff note, then checks the message id it got back. A clean run outputs:

```json
{
  "campaign_id": "handoff-demo-2026-08",
  "messages": [
    {
      "order_id": "ORDER-DEMO-1",
      "message_id": "msg_123",
      "status": "delivered"
    }
  ],
  "skipped": []
}
```

If you want the same flow as a Zod-checked Node service, boot it with `npm start` and post a campaign:

```bash
curl --request POST http://localhost:3000/marketplace-campaigns \
  --header 'Content-Type: application/json' \
  --data '{
    "campaign_id":"seller-handoff-42",
    "orders":[{
      "order_id":"ORDER-42",
      "seller_id":"SELLER-8",
      "seller_display_name":"Community Market",
      "buyer":{"buyer_id":"BUYER-5","phone":"+14155550101","sms_consent":true},
      "handoff_status":"ready_for_handoff",
      "pickup_window":"Friday, 09:00-11:00"
    }]
  }'
```

## The handoff decision

`src/marketplace_campaign.ts` is the business boundary. An order enters only when the seller flagged it `ready_for_handoff` and the buyer opted into SMS. Every admitted order turns into an explicit `POST /v1/sms/send`; its `message_id` moves to `GET /v1/sms/status/{id}`. The response pins status to the original `order_id`.

The text includes seller name, pickup window, and order reference. Product names and any buyer health context stay out of the SMS body. Treat the upstream order record as the source of truth for sensitive marketplace data.

The one gotcha that bites in production is retry identity. The client ships `marketplace:<campaign_id>:<order_id>` as `Idempotency-Key`, decodes the `{ok, data, error, metadata}` envelope before judging the HTTP result, and respects `Retry-After` on HTTP 429. The service still returns normal 4xx rejections at its own boundary.

## Repository boundary

This repo takes up to 100 orders and reports the immediate status for each accepted message. Long-term status reconciliation, endpoint auth, and consent audit logs belong in your main marketplace service.

## License

MIT

## Going to production: Marketplace Order Handoff SMS SMS Batch Marketplace Typescri

The quick start above gets you running. For real traffic you need a few more things: the notes below cover Marketplace Order Handoff SMS SMS Batch Marketplace Typescri.

**Account & key**

**Marketplace Order Handoff SMS SMS Batch Marketplace Typescri:** Grab a key from the [Infrai console](https://infrai.cc) — one wallet for AI, email, storage and more, each a plain REST call. Credit and limit management: https://docs.infrai.cc.

**Marketplace Order Handoff SMS SMS Batch Marketplace Typescri: SMS (required for real sending)**
- **Marketplace Order Handoff SMS SMS Batch Marketplace Typescri:** Most carriers and regions block delivery without a **pre-approved template and signature**. Register once via `POST /v1/sms/template/create` and `POST /v1/sms/signature/create`, then pass the template id on send.
- **Marketplace Order Handoff SMS SMS Batch Marketplace Typescri:** Test numbers in sandbox might skip this; production will reject unregistered sends.