import { createServer } from "node:http";
import { ZodError } from "zod";
import { InfraiError, smsClientFromEnvironment } from "./infrai_sms.js";
import { campaignRequestSchema, sendMarketplaceCampaign } from "./marketplace_campaign.js";

const client = smsClientFromEnvironment();
const port = Number(process.env.PORT ?? 3000);

createServer(async (request, response) => {
  if (request.method !== "POST" || request.url !== "/marketplace-campaigns") {
    response.writeHead(404).end();
    return;
  }

  try {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const body = campaignRequestSchema.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    const result = await sendMarketplaceCampaign(body, client);
    response.writeHead(202, { "Content-Type": "application/json" });
    response.end(JSON.stringify(result));
  } catch (error) {
    if (error instanceof ZodError || error instanceof SyntaxError) {
      response.writeHead(400, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: "invalid_request" }));
      return;
    }
    if (error instanceof InfraiError) {
      const status = error.httpStatus >= 400 && error.httpStatus < 500 ? error.httpStatus : 502;
      response.writeHead(status, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: error.code, message: error.message }));
      return;
    }
    response.writeHead(500, { "Content-Type": "application/json" });
    response.end(JSON.stringify({ error: "internal_error" }));
  }
}).listen(port, () => {
  console.log(`Marketplace campaign service listening on http://localhost:${port}`);
});
