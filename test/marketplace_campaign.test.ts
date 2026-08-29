import assert from "node:assert/strict";
import test from "node:test";
import type { SmsGateway } from "../src/infrai_sms.js";
import { campaignRequestSchema, sendMarketplaceCampaign } from "../src/marketplace_campaign.js";

test("sends only consented orders ready for handoff and reports message status", async () => {
  const sends: Array<{ to: string; body: string; key: string }> = [];
  const gateway: SmsGateway = {
    async send(to, body, key) {
      sends.push({ to, body, key });
      return { message_id: "msg-handoff-7" };
    },
    async status(messageId) {
      assert.equal(messageId, "msg-handoff-7");
      return { status: "delivered" };
    },
  };
  const shared = {
    seller_id: "seller-9",
    seller_display_name: "Care Exchange",
    pickup_window: "Friday, 09:00-11:00",
  };
  const input = campaignRequestSchema.parse({
    campaign_id: "handoff-42",
    orders: [
      {
        ...shared,
        order_id: "order-ready",
        buyer: { buyer_id: "buyer-1", phone: "+14155550101", sms_consent: true },
        handoff_status: "ready_for_handoff",
      },
      {
        ...shared,
        order_id: "order-private",
        buyer: { buyer_id: "buyer-2", phone: "+14155550102", sms_consent: false },
        handoff_status: "ready_for_handoff",
      },
      {
        ...shared,
        order_id: "order-waiting",
        buyer: { buyer_id: "buyer-3", phone: "+14155550103", sms_consent: true },
        handoff_status: "awaiting_seller",
      },
    ],
  });

  const result = await sendMarketplaceCampaign(input, gateway);

  assert.deepEqual(sends, [{
    to: "+14155550101",
    body: "Care Exchange has prepared your marketplace order. Handoff: Friday, 09:00-11:00. Ref order-ready.",
    key: "marketplace:handoff-42:order-ready",
  }]);
  assert.deepEqual(result.messages, [{
    order_id: "order-ready",
    message_id: "msg-handoff-7",
    status: "delivered",
  }]);
  assert.deepEqual(result.skipped, [
    { order_id: "order-private", reason: "sms_consent_required" },
    { order_id: "order-waiting", reason: "handoff_not_ready" },
  ]);
});
