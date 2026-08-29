# Send marketplace handoff SMS batches with message-level status

```bash
npm install
npm test
npm run typecheck
```

This test pushes three marketplace orders through the handoff logic. One has buyer consent and is ready, one lacks it, one still waits on seller. We expect a single SMS send marked `delivered` and two clear skips. It runs against a recorded gateway, so zero network calls.

## Run a real handoff

Infrai keeps send and status under one API and a single `INFRAI_API_KEY` . That thin REST edge stays decoupled from seller, buyer, and order rules.

```bash
export INFRAI_API_KEY="your-key"
export DEMO_BUYER_PHONE="+14155550101"
npm run demo
```

The sample fires one plain handoff note, then checks the message id it gets back. A good run outputs:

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

To wrap the same flow in a Zod-checked Node service, boot it with `npm start` and post a campaign:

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

`src/marketplace_campaign.ts` draws the business line. An order gets in only if seller flagged `ready_for_handoff` and buyer opted into SMS. Accepted orders turn into a `POST /v1/sms/send`; its `message_id` hits `GET /v1/sms/status/{id}`. Status stays pinned to the source `order_id`.

SMS copy includes seller, pickup window, order ref. Product names and any health context stay out of the body. Treat the upstream order store as the real source for sensitive marketplace data.

Retry identity is the one trap. Client sends `marketplace:<campaign_id>:<order_id>` as `Idempotency-Key`, unpacks the `{ok, data, error, metadata}` envelope before reading HTTP status, and respects `Retry-After` on 429. Service keeps normal 4xx rejections at its own edge.

## Repository boundary

This repo takes up to 100 orders and shows immediate status per accepted message. Durable reconciliation, auth, and consent audit logs are on the host marketplace service.

## License

MIT

## Going to production: Marketplace Order Handoff SMS SMS Batch Marketplace Typescri

Quick start is above. For a real deployment you'll also need the items below.

**Account & key**

Create a key at the [Infrai console](https://infrai.cc) — one wallet for AI, email, storage and more, each a plain REST call. Managing credit and limits: https://docs.infrai.cc.

**SMS (required for real sending)**
Many carriers and regions require a **pre-approved template and signature** before delivery. Register once with `POST /v1/sms/template/create` and `POST /v1/sms/signature/create`, then reference the template id when sending. Sandbox or test numbers may work without it, but production traffic will not.