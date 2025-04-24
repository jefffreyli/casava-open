// app/comparison/page.tsx
import React, { Suspense } from "react"
import ComparisonPage from "../../components/comparisons/ComparisonsPage"

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="w-full flex flex-col items-center justify-center py-12 px-4">
          <div className="h-10 w-10 rounded-full border-2 border-t-primary border-r-primary border-b-primary-light border-l-primary-light animate-spin mb-4"></div>
          <p className="text-lg font-medium text-primary">
            Loading comparison…
          </p>
        </div>
      }
    >
      <ComparisonPage />
    </Suspense>
  )
}
