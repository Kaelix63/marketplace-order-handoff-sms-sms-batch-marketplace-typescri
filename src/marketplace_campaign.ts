import { z } from "zod";
import { infrai, type SmsGateway } from "./infrai_sms.js";

const buyerSchema = z.object({
  buyer_id: z.string().min(1),
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
  sms_consent: z.boolean(),
});

const orderSchema = z.object({
  order_id: z.string().min(1),
  seller_id: z.string().min(1),
  seller_display_name: z.string().min(1).max(60),
  buyer: buyerSchema,
  handoff_status: z.enum(["awaiting_seller", "ready_for_handoff", "handed_off"]),
  pickup_window: z.string().min(1).max(80),
});

export const campaignRequestSchema = z.object({
  campaign_id: z.string().min(1),
  orders: z.array(orderSchema).min(1).max(100),
});

export type CampaignRequest = z.infer<typeof campaignRequestSchema>;
export type CampaignResult = {
  campaign_id: string;
  messages: Array<{
    order_id: string;
    message_id: string;
    status: string;
  }>;
  skipped: Array<{
    order_id: string;
    reason: "sms_consent_required" | "handoff_not_ready";
  }>;
};

export async function sendMarketplaceCampaign(
  input: CampaignRequest,
  client: SmsGateway,
): Promise<CampaignResult> {
  const eligible = input.orders.filter(
    (order) => order.buyer.sms_consent && order.handoff_status === "ready_for_handoff",
  );
  const skipped = input.orders.flatMap((order): CampaignResult["skipped"] => {
    if (!order.buyer.sms_consent) {
      return [{ order_id: order.order_id, reason: "sms_consent_required" as const }];
    }
    if (order.handoff_status !== "ready_for_handoff") {
      return [{ order_id: order.order_id, reason: "handoff_not_ready" as const }];
    }
    return [];
  });

  const messages = await Promise.all(eligible.map(async (order) => {
    const body = `${order.seller_display_name} has prepared your marketplace order. Handoff: ${order.pickup_window}. Ref ${order.order_id}.`;
    const key = `marketplace:${input.campaign_id}:${order.order_id}`;
    const sent = await infrai.sms.send(client, order.buyer.phone, body, key);
    const delivery = await infrai.sms.status(client, sent.message_id);
    return {
      order_id: order.order_id,
      message_id: sent.message_id,
      status: delivery.status,
    };
  }));

  return { campaign_id: input.campaign_id, messages, skipped };
}
