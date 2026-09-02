import { TrustAssessment } from "@/types/trust-assessment";

interface TrustSignalsProps {
  assessment: TrustAssessment | null;
  isLoading?: boolean;
  isUnavailable?: boolean;
}

const STATUS_COPY: Record<TrustAssessment["status"], string> = {
  evaluated: "Assessment complete",
  partial: "Partial assessment",
  unavailable: "Assessment unavailable",
  stale: "Assessment needs refresh",
};

function summaryFor(assessment: TrustAssessment): string {
  if (assessment.status === "unavailable") {
    return "Trust signals could not be evaluated. This does not mean the listing is low risk.";
  }
  if (assessment.status === "stale") {
    return "The listing or evaluation version changed after this assessment. Treat these signals as out of date.";
  }
  if (assessment.status === "partial" && assessment.factors.length === 0) {
    return "Only some checks were available. No conclusion about risk can be drawn.";
  }
  if (assessment.factors.length === 0) {
    return "No elevated signals were observed by the available deterministic checks.";
  }
  return `${assessment.factors.length} signal${assessment.factors.length === 1 ? "" : "s"} may warrant a closer look.`;
}

export function TrustSignals({
  assessment,
  isLoading = false,
  isUnavailable = false,
}: TrustSignalsProps) {
  if (isLoading) {
    return (
      <section
        aria-labelledby="trust-signals-heading"
        aria-live="polite"
        className="rounded-lg border border-gray-200 p-4"
      >
        <h3 id="trust-signals-heading" className="font-semibold text-gray-900">
          Trust signals
        </h3>
        <p className="mt-2 text-gray-600">Evaluating available signals…</p>
      </section>
    );
  }

  if (isUnavailable || !assessment) {
    return (
      <section
        aria-labelledby="trust-signals-heading"
        aria-live="polite"
        className="rounded-lg border border-amber-200 bg-amber-50 p-4"
      >
        <h3 id="trust-signals-heading" className="font-semibold text-gray-900">
          Trust signals
        </h3>
        <p className="mt-2 text-gray-700">
          Assessment unavailable. This does not mean the listing is low risk.
        </p>
        <p className="mt-3 text-xs text-gray-500">Decision support, not verification.</p>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="trust-signals-heading"
      aria-live="polite"
      className="rounded-lg border border-gray-200 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="trust-signals-heading" className="font-semibold text-gray-900">
          Trust signals
        </h3>
        <span className="rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-700">
          {STATUS_COPY[assessment.status]}
        </span>
      </div>

      <p className="mt-2 text-gray-700">{summaryFor(assessment)}</p>

      {assessment.factors.length > 0 && (
        <ul className="mt-3 space-y-2" aria-label="Observed trust signals">
          {assessment.factors.map((factor) => (
            <li key={factor.code} className="rounded-md bg-gray-50 p-3">
              <p className="font-medium text-gray-900">{factor.title}</p>
              <p className="mt-1 text-gray-600">{factor.explanation}</p>
            </li>
          ))}
        </ul>
      )}

      {assessment.duplicateCluster && (
        <p className="mt-3 text-gray-600">
          Found {assessment.duplicateCluster.matchedListingCount} possible recent
          duplicate{assessment.duplicateCluster.matchedListingCount === 1 ? "" : "s"} in
          the same city.
        </p>
      )}

      <details className="mt-3">
        <summary className="cursor-pointer rounded-sm text-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          How this was evaluated
        </summary>
        <p className="mt-2 text-xs text-gray-500">
          Deterministic rules and bounded duplicate checks, version {assessment.evaluationVersion}.
          Checks marked unavailable were not treated as passed.
        </p>
      </details>
      <p className="mt-3 text-xs text-gray-500">Decision support, not verification.</p>
    </section>
  );
}
