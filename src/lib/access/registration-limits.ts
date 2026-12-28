import { isIP } from "net";

const HOUR_MS = 60 * 60 * 1000;

export const REGISTRATIONS_PER_IP_PER_HOUR = 5;

/**
 * Counts successes per key over a sliding window, in this process only.
 *
 * A slot is taken before the work and given back if it fails, so a burst of
 * parallel requests cannot all pass the check before any of them is counted.
 */
export class SuccessLimiter {
  private taken = new Map<string, { at: number }[]>();

  constructor(
    private limit: number,
    private windowMs: number,
    private now: () => number = Date.now
  ) {}

  /** Null when the key is at its limit, otherwise a function that gives the slot back. */
  take(key: string): (() => void) | null {
    this.dropExpired();
    const slots = this.taken.get(key) ?? [];
    if (slots.length >= this.limit) return null;
    const slot = { at: this.now() };
    this.taken.set(key, [...slots, slot]);
    return () => {
      const rest = (this.taken.get(key) ?? []).filter((s) => s !== slot);
      if (rest.length > 0) this.taken.set(key, rest);
      else this.taken.delete(key);
    };
  }

  private dropExpired(): void {
    const cutoff = this.now() - this.windowMs;
    for (const [key, slots] of this.taken) {
      const live = slots.filter((s) => s.at > cutoff);
      if (live.length > 0) this.taken.set(key, live);
      else this.taken.delete(key);
    }
  }
}

/**
 * The caller's address, or null for a direct local connection.
 *
 * Traefik appends the address it saw, so only the LAST entry is trustworthy;
 * anything before it was sent by the caller. Traefik never sees a loopback
 * client, so one means nothing is in front (local dev, Playwright), and those
 * are not limited.
 */
export function clientIpFromForwardedFor(header: string | null): string | null {
  const last = header?.split(",").pop()?.trim().toLowerCase().replace(/^::ffff:/, "") ?? "";
  if (last === "::1" || (isIP(last) === 4 && last.startsWith("127."))) return null;
  return last || "unknown";
}

export const registrationLimiter = new SuccessLimiter(REGISTRATIONS_PER_IP_PER_HOUR, HOUR_MS);
