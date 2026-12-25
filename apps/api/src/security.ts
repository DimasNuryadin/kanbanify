import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { AppError } from "./errors.js";

export function isProductionEnv(): boolean {
  return process.env.NODE_ENV === "production";
}

export function isDemoAuthEnabled(): boolean {
  return !isProductionEnv() && process.env.ENABLE_DEMO_AUTH !== "false";
}

/**
 * Resolves a required secret from environment variables.
 * In production, missing or default dev secrets fail fast at startup.
 */
export function getRequiredSecret(envName: string, devFallback: string): string {
  const value = process.env[envName]?.trim();
  if (value && (!isProductionEnv() || value !== devFallback)) {
    return value;
  }
  if (isProductionEnv()) {
    throw new Error(
      `[Security] ${envName} must be explicitly configured with a non-default secret in production.`
    );
  }
  return devFallback;
}

function ipv4ToInt(ip: string): number | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  let result = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const num = Number(part);
    if (num < 0 || num > 255) return null;
    result = (result << 8) | num;
  }
  return result >>> 0;
}

function inIpv4Cidr(ipInt: number, base: string, maskBits: number): boolean {
  const baseInt = ipv4ToInt(base);
  if (baseInt === null) return false;
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();
  const version = isIP(ip);
  if (version === 4) {
    const ipInt = ipv4ToInt(ip);
    if (ipInt === null) return true;
    return (
      inIpv4Cidr(ipInt, "0.0.0.0", 8) ||
      inIpv4Cidr(ipInt, "10.0.0.0", 8) ||
      inIpv4Cidr(ipInt, "100.64.0.0", 10) ||
      inIpv4Cidr(ipInt, "127.0.0.0", 8) ||
      inIpv4Cidr(ipInt, "169.254.0.0", 16) ||
      inIpv4Cidr(ipInt, "172.16.0.0", 12) ||
      inIpv4Cidr(ipInt, "192.0.0.0", 24) ||
      inIpv4Cidr(ipInt, "192.168.0.0", 16) ||
      inIpv4Cidr(ipInt, "198.18.0.0", 15) ||
      inIpv4Cidr(ipInt, "224.0.0.0", 4) ||
      inIpv4Cidr(ipInt, "240.0.0.0", 4)
    );
  }
  if (version === 6) {
    if (ip === "::" || ip === "::1") return true;
    if (ip.startsWith("::ffff:")) {
      return isPrivateOrReservedIp(ip.slice(7));
    }
    if (ip.startsWith("fc") || ip.startsWith("fd")) return true; // ULA fc00::/7
    if (ip.startsWith("fe8") || ip.startsWith("fe9") || ip.startsWith("fea") || ip.startsWith("feb")) {
      return true; // Link-local fe80::/10
    }
    if (ip.startsWith("ff")) return true; // Multicast
    return false;
  }
  return true;
}

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
]);

/**
 * Validates an outbound webhook URL against SSRF vectors (schemes, local/internal hostnames,
 * private/loopback/link-local IPs, and DNS resolution to private IPs).
 */
export async function assertSafeWebhookUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new AppError(400, "VALIDATION_ERROR", "Invalid webhook URL format", {
      url: rawUrl,
    });
  }

  const allowedProtocols = isProductionEnv() ? ["https:"] : ["https:", "http:"];
  if (!allowedProtocols.includes(parsed.protocol)) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      `Webhook URL protocol '${parsed.protocol}' is not allowed`,
      { url: rawUrl }
    );
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    !hostname ||
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".localhost")
  ) {
    throw new AppError(
      400,
      "VALIDATION_ERROR",
      "Webhook URL cannot target localhost or internal hostnames",
      { hostname }
    );
  }

  if (isIP(hostname) !== 0) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new AppError(
        400,
        "VALIDATION_ERROR",
        "Webhook URL cannot target private, loopback, or link-local IP addresses",
        { hostname }
      );
    }
    return parsed;
  }

  try {
    const records = await lookup(hostname, { all: true });
    if (records.length === 0) {
      throw new AppError(400, "VALIDATION_ERROR", "Webhook hostname could not be resolved", {
        hostname,
      });
    }
    for (const record of records) {
      if (isPrivateOrReservedIp(record.address)) {
        throw new AppError(
          400,
          "VALIDATION_ERROR",
          "Webhook hostname resolves to a private or reserved IP address",
          { hostname }
        );
      }
    }
  } catch (err) {
    if (err instanceof AppError) throw err;
    // Allow DNS failures to be surfaced as delivery errors later if domain is unresolvable in offline test,
    // unless in production where SSRF validation must fail closed.
    if (isProductionEnv()) {
      throw new AppError(400, "VALIDATION_ERROR", "Webhook hostname resolution failed", {
        hostname,
      });
    }
  }

  return parsed;
}
