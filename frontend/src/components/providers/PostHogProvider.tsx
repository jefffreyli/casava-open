// "use client"

// import posthog from "posthog-js"
// import { PostHogProvider as PHProvider, usePostHog } from "posthog-js/react"
// import { Suspense, useEffect } from "react"
// import { usePathname, useSearchParams } from "next/navigation"

// export function PostHogProvider({ children }: { children: React.ReactNode }) {
//   useEffect(() => {
//     try {
//       posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
//         api_host: "https://us.i.posthog.com", // Direct connection to PostHog
//         ui_host: "https://us.posthog.com",
//         capture_pageview: false, // We capture pageviews manually
//         capture_pageleave: true, // Enable pageleave capture
//         capture_exceptions: true, // This enables capturing exceptions using Error Tracking
//         debug: process.env.NODE_ENV === "development",
//         loaded: (posthog) => {
//           // Add error handling for failed requests
//           if (process.env.NODE_ENV === 'development') {
//             posthog.debug();
//           }
//         },
//         bootstrap: {
//           distinctId: 'anonymous',
//           isIdentifiedId: false,
//         },
//         persistence: 'localStorage', // Use localStorage instead of cookies
//         autocapture: false, // Disable autocapture in development
//       })
//     } catch (error) {
//       console.warn('PostHog initialization error:', error)
//     }
//   }, [])

//   return (
//     <PHProvider client={posthog}>
//       <SuspendedPostHogPageView />
//       {children}
//     </PHProvider>
//   )
// }

// function PostHogPageView() {
//   const pathname = usePathname()
//   const searchParams = useSearchParams()
//   const posthog = usePostHog()

//   useEffect(() => {
//     try {
//       if (pathname && posthog) {
//         let url = window.origin + pathname
//         const search = searchParams.toString()
//         if (search) {
//           url += "?" + search
//         }
//         posthog.capture("$pageview", { 
//           "$current_url": url,
//           timestamp: new Date().toISOString(),
//         })
//       }
//     } catch (error) {
//       console.warn('PostHog pageview capture error:', error)
//     }
//   }, [pathname, searchParams, posthog])

//   return null
// }

// function SuspendedPostHogPageView() {
//   return (
//     <Suspense fallback={null}>
//       <PostHogPageView />
//     </Suspense>
//   )
// }