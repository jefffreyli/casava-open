"use client";

import { XCircle, CheckCircle } from "lucide-react";

const scenarios = [
  {
    dont: {
      title: "Send money before viewing",
      description: "Transferring a deposit without seeing the property is a huge risk. Scammers often use fake listings to collect payments for places that don't exist.",
    },
    do: {
      title: "Verify First, Pay Securely",
      description: "Use our platform to verify the listing is legitimate. Your payment is held securely and only released to the owner after you confirm everything is in order.",
    }
  },
  {
    dont: {
      title: "Sign without comparing",
      description: "Feeling pressured to sign quickly often leads to overpaying. Without market data, you're essentially guessing the fair rental price.",
    },
    do: {
      title: "Compare with AI Insights",
      description: "Our AI-powered tools analyze thousands of similar properties in real-time, showing you exactly what you should be paying for rent.",
    }
  },
  {
    dont: {
      title: "Trust photos, ignore the area",
      description: "Listing photos only show one part of the story. Failing to research the neighborhood can lead to major regrets about safety and lifestyle.",
    },
    do: {
      title: "Research the Neighborhood",
      description: "Get the full picture. We provide safety scores, crime data, and verified tenant reviews for every neighborhood to ensure there are no surprises.",
    }
  }
];

export default function Features() {
  return (
    <section className="bg-white dark:bg-black w-full">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        <div className="text-center">
          <h2 className="text-lg font-semibold leading-8 text-indigo-600 dark:text-indigo-400">The Smart Way to Rent</h2>
          <p className="mt-2 text-4xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-5xl">
            Stop guessing, start knowing.
          </p>
          <p className="mt-6 max-w-2xl mx-auto text-lg leading-8 text-gray-600 dark:text-gray-400">
            Old rental methods are full of pitfalls. See the difference when you use modern tools designed to protect you and save you money.
          </p>
        </div>

        <div className="mt-16 space-y-12">
          {scenarios.map((scenario, index) => (
            <div
              key={index}
              className="relative bg-white dark:bg-slate-900/40 shadow-2xl shadow-slate-900/5 ring-1 ring-slate-900/5 rounded-3xl"
            >
              <div className="grid grid-cols-1 lg:grid-cols-2">
                
                {/* DON'T Section */}
                <div className="px-8 py-10">
                  <div className="flex items-center gap-4 mb-6">
                    <XCircle className="h-10 w-10 flex-shrink-0 text-red-500" />
                    <h3 className="text-xl font-semibold text-gray-900 dark:text-white">
                      {scenario.dont.title}
                    </h3>
                  </div>
                  <p className="text-gray-600 dark:text-gray-400">
                    {scenario.dont.description}
                  </p>
                </div>

                {/* DO Section */}
                <div className="relative px-8 py-10 bg-gradient-to-br from-slate-50 to-slate-200/60 dark:from-slate-800/50 dark:to-slate-900/50 rounded-r-3xl border-l border-slate-200 dark:border-slate-800">
                   <div className="flex items-center gap-4 mb-6">
                    <CheckCircle className="h-10 w-10 flex-shrink-0 text-indigo-600 dark:text-indigo-400" />
                    <h3 className="text-xl font-semibold text-gray-900 dark:text-white">
                      {scenario.do.title}
                    </h3>
                  </div>
                  <p className="text-gray-600 dark:text-gray-300">
                    {scenario.do.description}
                  </p>
                </div>

              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}