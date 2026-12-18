import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export interface ResolvedAddress { address: string; family: number }

const LOOPBACK_NAMES: ResolvedAddress[] = [{ address: "127.0.0.1", family: 4 }, { address: "::1", family: 6 }];

export async function resolveTarget(host: string): Promise<ResolvedAddress[]> {
  const literal = isIP(host);
  if (literal) return [{ address: host, family: literal }];
  if (/^(?:[^.]+\.)*localhost\.?$/i.test(host)) return LOOPBACK_NAMES;
  return lookup(host, { all: true, verbatim: true }).catch(() => []);
}
