import { smsClientFromEnvironment } from "../src/infrai_sms.js";
import { campaignRequestSchema, sendMarketplaceCampaign } from "../src/marketplace_campaign.js";

const phone = process.env.DEMO_BUYER_PHONE;
if (!phone) throw new Error("DEMO_BUYER_PHONE is required");

const campaign = campaignRequestSchema.parse({
  campaign_id: "handoff-demo-2026-08",
  orders: [{
    order_id: "ORDER-DEMO-1",
    seller_id: "SELLER-DEMO",
    seller_display_name: "North Clinic Market",
    buyer: {
      buyer_id: "BUYER-DEMO",
      phone,
      sms_consent: true,
    },
    handoff_status: "ready_for_handoff",
    pickup_window: "today, 14:00-16:00",
  }],
});

console.log(JSON.stringify(
  await sendMarketplaceCampaign(campaign, smsClientFromEnvironment()),
  null,
  2,
));
