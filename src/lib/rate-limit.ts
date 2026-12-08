const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 15;

interface RateWindowEntry {
  timestamps: number[];
}

const ipBuckets = new Map<string, RateWindowEntry>();
let lastCleanupAt = 0;

function cleanupExpired(now: number): void {
  if (now - lastCleanupAt < WINDOW_MS) return;
  lastCleanupAt = now;
  const cutoff = now - WINDOW_MS;
  for (const [ip, entry] of ipBuckets.entries()) {
    const active = entry.timestamps.filter((t) => t > cutoff);
    if (active.length === 0) {
      ipBuckets.delete(ip);
    } else {
      entry.timestamps = active;
    }
  }
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkIpRateLimit(request: Request): RateLimitDecision {
  const now = Date.now();
  cleanupExpired(now);

  const ip = getClientIp(request);
  const cutoff = now - WINDOW_MS;
  const existing = ipBuckets.get(ip);
  const recent = existing ? existing.timestamps.filter((t) => t > cutoff) : [];

  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    const oldest = recent[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + WINDOW_MS - now) / 1000),
    );
    ipBuckets.set(ip, { timestamps: recent });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  recent.push(now);
  ipBuckets.set(ip, { timestamps: recent });
  return {
    allowed: true,
    remaining: MAX_REQUESTS_PER_WINDOW - recent.length,
    retryAfterSeconds: 0,
  };
}
