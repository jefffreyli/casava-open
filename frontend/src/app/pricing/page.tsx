"use client";

import React, { useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";

const features: string[] = [
  "Unlimited usage",
  "Access to all tools",
  "Priority support",
  "Regular updates",
];

const PricingPage: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const { data: session, status } = useSession();
  const userEmail = session?.user?.email;

  const handleLifetimeAccess = async () => {
    if (!userEmail) {
      toast.error("You must be signed in to purchase lifetime access.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("http://localhost:3001/api/checkout/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userEmail }),
      });
      const data = await res.json();
      if (data.url) {
        window.location.href = data.url;
      } else {
        toast.error("Failed to create checkout session.");
      }
    } catch (err) {
      toast.error("Error connecting to payment service.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-white text-gray-900 flex flex-col items-center py-12 px-4">
      <h1 className="text-4xl font-bold mb-2 text-primary">Pricing</h1>
      <p className="text-lg text-gray-500 mb-10">
        Choose the plan that works for you
      </p>
      <section className="flex flex-col md:flex-row gap-8 w-full max-w-4xl justify-center">
        {/* Free Trial Card */}
        <div className="card flex-1 p-8 flex flex-col items-center shadow-md">
          <h2 className="text-2xl font-semibold mb-2 text-primary">
            7 Day Free Trial
          </h2>
          <div className="text-5xl font-bold mb-2 text-primary">Free</div>
          <div className="text-gray-500 mb-6">Try all features for 7 days</div>
          <ul className="mb-8 space-y-2 w-full max-w-xs">
            {features.map((feature) => (
              <li
                key={feature}
                className="flex items-center text-base text-gray-700"
              >
                <span
                  className="inline-block w-2 h-2 bg-primary rounded-full mr-3"
                  aria-hidden="true"
                ></span>
                {feature}
              </li>
            ))}
          </ul>
          <button
            className="btn btn-outline w-full max-w-xs py-3 rounded-lg font-semibold focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-white transition"
            tabIndex={0}
            aria-label="Start free trial"
            onClick={() => {
              /* handle free trial logic */
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                /* handle free trial logic */
              }
            }}
            type="button"
          >
            Start free trial
          </button>
        </div>
        {/* Lifetime Access Card */}
        <div className="card flex-1 p-8 flex flex-col items-center shadow-md border-2 border-primary">
          <h2 className="text-2xl font-semibold mb-2 text-primary">
            Lifetime Access
          </h2>
          <div className="text-5xl font-bold mb-2 text-primary">$15</div>
          <div className="text-gray-500 mb-6">
            One-time payment, access forever
          </div>
          <ul className="mb-8 space-y-2 w-full max-w-xs">
            {features.map((feature) => (
              <li
                key={feature}
                className="flex items-center text-base text-gray-700"
              >
                <span
                  className="inline-block w-2 h-2 bg-primary rounded-full mr-3"
                  aria-hidden="true"
                ></span>
                {feature}
              </li>
            ))}
            <li className="flex items-center text-base font-semibold text-primary">
              <span
                className="inline-block w-2 h-2 bg-primary rounded-full mr-3"
                aria-hidden="true"
              ></span>
              Lifetime access
            </li>
          </ul>
          <button
            className="btn btn-primary w-full max-w-xs py-3 rounded-lg font-semibold focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-white transition disabled:opacity-60"
            tabIndex={0}
            aria-label="Get lifetime access"
            onClick={handleLifetimeAccess}
            onKeyDown={(e) => {
              if (
                (e.key === "Enter" || e.key === " ") &&
                !loading &&
                userEmail
              ) {
                handleLifetimeAccess();
              }
            }}
            type="button"
            disabled={loading || !userEmail}
          >
            {loading ? "Redirecting..." : "Get lifetime access"}
          </button>
        </div>
      </section>
    </main>
  );
};

export default PricingPage;
