import assert from "node:assert/strict";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { TrustAssessment } from "@/types/trust-assessment";
import { TrustSignals } from "./TrustSignals";

function assessment(status: TrustAssessment["status"]): TrustAssessment {
  return {
    schemaVersion: "1.0",
    status,
    riskBand: status === "evaluated" ? "no_elevated_signals_observed" : "unknown",
    factors: [],
    evaluationVersion: "deterministic-2026-09-01",
    rulesVersion: "rules-2026-09-01",
    fingerprintVersion: "contact-hmac-sha256-v1",
    providers: [],
    evaluatedAt: "2026-09-01T00:00:00.000Z",
    warnings: [],
  };
}

for (const [status, expected] of [
  ["evaluated", "No elevated signals were observed"],
  ["partial", "Only some checks were available"],
  ["unavailable", "does not mean the listing is low risk"],
  ["stale", "Treat these signals as out of date"],
] as const) {
  test(`renders the ${status} trust state`, () => {
    const html = renderToStaticMarkup(
      <TrustSignals assessment={assessment(status)} />
    );
    assert.match(html, new RegExp(expected));
    assert.match(html, /Decision support, not verification/);
    assert.match(html, /aria-labelledby="trust-signals-heading"/);
  });
}

test("an unavailable request never renders a low-risk conclusion", () => {
  const html = renderToStaticMarkup(
    <TrustSignals assessment={null} isUnavailable />
  );
  assert.match(html, /Assessment unavailable/);
  assert.doesNotMatch(html, /No elevated signals were observed/);
});
