const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL = process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";

// Small helper to read the public Stack cookie in any environment
function getStackToken(): string | undefined {
  // Client-side – read document.cookie
  if (typeof window !== "undefined") {
    const c = document.cookie;
    const match = c.match(/(?:^|; )stack\.auth\.token=([^;]+)/) || c.match(/(?:^|; )stack_auth_token=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : undefined;
  }

  // Server-side – use Next.js headers API (dynamic import to avoid bundling in client)
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const { cookies } = require("next/headers");
    const cookieStore = cookies();
    return (
      cookieStore.get("stack.auth.token")?.value ||
      cookieStore.get("stack_auth_token")?.value
    ) as string | undefined;
  } catch {
    return undefined;
  }
}

export async function backendFetch(path: string, init: RequestInit = {}) {
  const baseUrl = IS_DEV ? "/api/backend" : PROD_API_URL;
  const url = `${baseUrl}${path}`;

  const token = getStackToken();

  const response = await fetch(url, {
    credentials: "include",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  return response;
} 