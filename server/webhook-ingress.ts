import { rmSync } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { z } from "zod";

import { type JsonValue } from "./schema.ts";
import { IDLE_HTTP_SERVER } from "./due-timer.ts";

export const MAX_WEBHOOK_BODY_BYTES = 256 * 1024;
const statusErrorSchema = z.object({ status: z.number().int().optional() });
const serverAddressSchema = z.object({ port: z.number().int().min(1).max(65_535) });

export interface WebhookIngress {
  server: Server;
  /** The same receiver on a Unix socket (OMB_WEBHOOK_SOCKET), for a proxy in another container: the compose files' Caddy. */
  socketServer?: Server;
  host: string;
  port: number;
  baseUrl: string;
}

export function json(res: ServerResponse, status: number, body: JsonValue): void {
  res.writeHead(status, {
    "content-type": "application/json",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  });
  res.end(JSON.stringify(body));
}

export async function readRawBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let bytes = 0;
  try {
    for await (const chunk of req) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      bytes += buffer.length;
      if (bytes > MAX_WEBHOOK_BODY_BYTES) {
        throw Object.assign(new Error("Webhook body is too large"), { status: 413 });
      }
      chunks.push(buffer);
    }
  } catch (error) {
    const parsed = statusErrorSchema.safeParse(error);
    if (parsed.success && parsed.data.status === 413) throw error;
    throw Object.assign(new Error("Could not read webhook body"), { status: 400 });
  }
  return Buffer.concat(chunks, bytes).toString("utf8");
}

export function header(req: IncomingMessage, name: string): string | undefined {
  const value = req.headers[name];
  return Array.isArray(value) ? value[0] : value;
}

export function bearerSecret(req: IncomingMessage): string {
  const authorization = header(req, "authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || header(req, "x-openmaus-secret")?.trim() || "";
}

/** Another public door on this receiver (a bot's API): true when it answered the request. */
export type IngressDoor = (req: IncomingMessage, res: ServerResponse, url: URL) => Promise<boolean>;

export function createWebhookIngressHandler(_manager?: unknown, _claimRequest?: () => () => void, door?: IngressDoor) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    let url: URL;
    try {
      url = new URL(req.url ?? "/", "http://localhost");
    } catch {
      return json(res, 400, { error: "Invalid request URL" });
    }
    if (req.method === "GET" && url.pathname === "/health") {
      return json(res, 200, { app: "domi-webhooks", ready: true });
    }
    if (door && await door(req, res, url)) return;
    return json(res, 404, { error: "Unknown endpoint" });
  };
}

export function advertisedWebhookBase(raw: string): string {
  let parsed: URL | undefined;
  try {
    parsed = new URL(raw);
  } catch {
    parsed = undefined;
  }
  if (!parsed || (parsed.protocol !== "http:" && parsed.protocol !== "https:")) {
    throw new Error(
      `public base URL must be an absolute http(s) URL such as https://bots.example.com, got "${raw}"`,
    );
  }
  return raw.replace(/\/+$/, "");
}

function listenOn(server: Server, where: number | string, host?: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const onError = (error: Error) => reject(error);
    const listening = () => {
      server.off("error", onError);
      resolve();
    };
    server.once("error", onError);
    if (typeof where === "number") server.listen(where, host, listening);
    else server.listen(where, listening);
  });
}

export async function listenWebhookIngress(
  manager: unknown,
  options: { host?: string; port: number; socketPath?: string; publicBaseUrl?: string; claimRequest?: () => () => void; door?: IngressDoor },
): Promise<WebhookIngress> {
  const host = options.host ?? "127.0.0.1";
  const advertised = options.publicBaseUrl === undefined ? undefined : advertisedWebhookBase(options.publicBaseUrl);
  const handle = createWebhookIngressHandler(manager, options.claimRequest, options.door);
  const receive = (req: IncomingMessage, res: ServerResponse) => {
    handle(req, res).catch((error: unknown) => {
      console.error("ingress: receiver failed", error);
      if (res.headersSent) res.destroy();
      else json(res, 500, { error: "Receiver failed" });
    });
  };
  const server = createServer(IDLE_HTTP_SERVER, receive);
  await listenOn(server, options.port, host);
  const address = serverAddressSchema.safeParse(server.address());
  if (!address.success) {
    server.close();
    throw new Error("Receiver did not get a TCP address");
  }
  let socketServer: Server | undefined;
  if (options.socketPath) {
    if (process.platform !== "win32") rmSync(options.socketPath, { force: true });
    socketServer = createServer(IDLE_HTTP_SERVER, receive);
    try {
      await listenOn(socketServer, options.socketPath);
    } catch (error) {
      server.close();
      throw error;
    }
  }
  return {
    server,
    ...(socketServer ? { socketServer } : {}),
    host,
    port: address.data.port,
    baseUrl: advertised ?? `http://${host}:${address.data.port}`,
  };
}
