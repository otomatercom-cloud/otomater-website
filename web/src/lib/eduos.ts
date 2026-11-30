import "server-only";
import { env } from "@/lib/env";

type Lead = { fullName: string; phone: string; email: string; company: string; service: string; message: string; idempotencyKey: string };

/** Sends a lead to EduOS (server to server). Best effort: 4 s timeout, one retry, errors only logged (no personal data). */
export async function forwardToEduos(l: Lead): Promise<void> {
  const { EDUOS_LEAD_URL: url, EDUOS_API_KEY: key } = env();
  if (!url || !key) return;
  const body = JSON.stringify({
    name: l.fullName, phone: l.phone, email: l.email,
    course: l.service, message: [l.company && `Company: ${l.company}`, l.message].filter(Boolean).join(" | "),
    source: "Website", idempotency_key: l.idempotencyKey,
  });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(url, {
        method: "POST", body, cache: "no-store", signal: AbortSignal.timeout(4000),
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      });
      if (r.ok) return;
      if (r.status >= 400 && r.status < 500) { console.error(`[eduos] rejected ${r.status}`); return; }
    } catch { /* retry once */ }
  }
  console.error("[eduos] forward failed");
}
