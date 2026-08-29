const BASE_URL = "https://api.infrai.cc";

type ErrorDetail = { code?: string; message?: string; hint?: string };
type Envelope<T> = {
  ok: boolean;
  data?: T;
  error?: ErrorDetail;
  metadata?: Record<string, unknown>;
};

export class InfraiError extends Error {
  readonly code: string;
  readonly httpStatus: number;
  readonly detail?: ErrorDetail;

  constructor(detail: ErrorDetail | undefined, httpStatus: number) {
    super(detail?.message ?? detail?.hint ?? "SMS request rejected");
    this.name = "InfraiError";
    this.code = detail?.code ?? "SMS_REQUEST_REJECTED";
    this.httpStatus = httpStatus;
    this.detail = detail;
  }
}

export type SmsSendResult = { message_id: string };
export type SmsStatusResult = { status: string };

export type SmsGateway = {
  send(to: string, body: string, idempotencyKey: string): Promise<SmsSendResult>;
  status(messageId: string): Promise<SmsStatusResult>;
};

function retryDelay(response: Response, attempt: number): number {
  const value = response.headers.get("Retry-After");
  if (value) {
    const seconds = Number(value);
    if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1_000;
    const date = Date.parse(value);
    if (Number.isFinite(date)) return Math.max(0, date - Date.now());
  }
  return 250 * 2 ** attempt;
}

async function pause(milliseconds: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export class InfraiSmsClient implements SmsGateway {
  private readonly apiKey: string;
  private readonly fetcher: typeof fetch;

  constructor(
    apiKey: string,
    fetcher: typeof fetch = fetch,
  ) {
    this.apiKey = apiKey;
    this.fetcher = fetcher;
  }

  send(to: string, body: string, idempotencyKey: string): Promise<SmsSendResult> {
    return this.request("/v1/sms/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({ to, body }),
    });
  }

  status(messageId: string): Promise<SmsStatusResult> {
    return this.request(`/v1/sms/status/${encodeURIComponent(messageId)}`, {
      method: "GET",
    });
  }

  private async request<T>(path: string, init: RequestInit): Promise<T> {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const response = await this.fetcher(`${BASE_URL}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          ...init.headers,
        },
      });
      const envelope = (await response.json()) as Envelope<T>;

      if (!envelope.ok) {
        if (response.status === 429 && attempt < 3) {
          await pause(retryDelay(response, attempt));
          continue;
        }
        throw new InfraiError(envelope.error, response.status);
      }
      if (envelope.data === undefined) {
        throw new Error("SMS response omitted data");
      }
      return envelope.data;
    }
    throw new Error("SMS retry budget exhausted");
  }
}

export function smsClientFromEnvironment(): InfraiSmsClient {
  const apiKey = process.env.INFRAI_API_KEY;
  if (!apiKey) throw new Error("INFRAI_API_KEY is required");
  return new InfraiSmsClient(apiKey);
}

export const infrai = {
  sms: {
    send: (client: SmsGateway, to: string, body: string, idempotencyKey: string) =>
      client.send(to, body, idempotencyKey),
    status: (client: SmsGateway, messageId: string) => client.status(messageId),
  },
};
