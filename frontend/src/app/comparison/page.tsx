// app/comparison/page.tsx
import React, { Suspense } from "react"
import ComparisonPage from "../../components/comparisons/ComparisonsPage"
import { LoaderCircle } from "lucide-react"

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className="w-full flex flex-col items-center justify-center py-12 px-4">
          <LoaderCircle className="h-10 w-10 text-primary animate-spin mb-4" />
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
