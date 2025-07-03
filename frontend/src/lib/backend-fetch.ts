const IS_DEV = process.env.NODE_ENV === "development";
const PROD_API_URL = process.env.NEXT_PUBLIC_API_BASE_URL_PROD || "http://localhost:3001/api";

export async function backendFetch(path: string, init?: RequestInit) {
  const baseUrl = IS_DEV ? "/api/backend" : PROD_API_URL;
  const url = `${baseUrl}${path}`;

  const defaultHeaders = {
    "Content-Type": "application/json",
  };

  const response = await fetch(url, {
    ...init,
    headers: {
      ...defaultHeaders,
      ...init?.headers,
    },
    credentials: "include", // This is important for sending cookies
  });

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  return response;
} 