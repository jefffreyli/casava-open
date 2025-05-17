/*
  Frontend (localhost:3000)        Proxy (Next.js)          Backend (localhost:3001)
       │                               │                            │
       │ 1. NextAuth social login      │                            │
       ├──────────────────────────────►│                            │
       │                               │ 2. Call /handle-social-login
       │                               ├───────────────────────────►│
       │                               │                            │──┐
       │                               │                            │  │ 3. Return tokens in JSON
       │                               │◄───────────────────────────┤◄┘
       │                               │                            │
       │ 4. Store tokens in JWT        │                            │
       │◄──────────────────────────────┤                            │
       │                               │                            │
       │ 5. Client-side fetch to       │                            │
       │    /api/backend/initiate-session                           │
       ├──────────────────────────────►│                            │
       │                               │ 6. Forward to backend      │
       │                               ├───────────────────────────►│
       │                               │                            │──┐
       │                               │                            │  │ 7. Set cookies with
       │                               │◄───────────────────────────┤◄┘   Domain=localhost:3000
       │ 8. Cookies stored for :3000   │                            │
       │◄──────────────────────────────┤                            │

*/

"use client";

import { useState } from "react";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";

interface TestResponse {
  success?: boolean;
  message?: string;
  error?: string;
  cookies?: Record<string, string>;
}

export function AuthDebugger() {
  const { data: session, status } = useSession();
  const [testResponse, setTestResponse] = useState<TestResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const testCookies = async () => {
    setIsLoading(true);
    try {
      const API_BASE_URL =
        process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:3001/api";
      const response = await fetch(`${API_BASE_URL}/user/test-cookies`, {
        method: "GET",
        credentials: "include",
      });
      const data: TestResponse = await response.json();
      setTestResponse(data);
    } catch (error) {
      console.error("Error testing cookies:", error);
      setTestResponse({ error: "Failed to test cookies" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-4 border rounded-md bg-gray-50 my-4">
      <h2 className="text-xl font-bold mb-4">Auth Debugger</h2>

      <div className="mb-4">
        <p className="font-semibold">
          Session Status: <span className="text-blue-600">{status}</span>
        </p>
        {session?.user?.email && (
          <p className="font-semibold">
            User Email:{" "}
            <span className="text-blue-600">{session.user.email}</span>
          </p>
        )}
      </div>

      <Button onClick={testCookies} disabled={isLoading} className="mb-4">
        {isLoading ? "Testing..." : "Test Cookie Transmission"}
      </Button>

      {testResponse && (
        <div className="mt-4 p-4 bg-white border rounded-md">
          <h3 className="font-bold mb-2">Cookie Test Results</h3>
          <pre className="text-xs bg-gray-100 p-3 rounded overflow-auto max-h-60">
            {JSON.stringify(testResponse, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
