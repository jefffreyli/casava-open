import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:3001";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return handleProxyRequest(request, resolvedParams, "GET");
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return handleProxyRequest(request, resolvedParams, "POST");
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return handleProxyRequest(request, resolvedParams, "PUT");
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const resolvedParams = await params;
  return handleProxyRequest(request, resolvedParams, "DELETE");
}

async function handleProxyRequest(
  request: NextRequest,
  params: { path: string[] },
  method: string
) {
  console.log(`[Proxy] ===== NEW REQUEST =====`);
  console.log(`[Proxy] Method: ${method}`);
  console.log(`[Proxy] Raw params:`, params);
  console.log(`[Proxy] Path array:`, params.path);

  try {
    const backendPath = params.path.join("/");
    const searchParams = request.nextUrl.searchParams.toString();
    const backendUrl = `${BACKEND_URL}/api/${backendPath}${
      searchParams ? `?${searchParams}` : ""
    }`;

    console.log(`[Proxy] Backend path: ${backendPath}`);
    console.log(`[Proxy] Full backend URL: ${backendUrl}`);
    console.log(`[Proxy] Backend URL env: ${BACKEND_URL}`);

    // Get NextAuth session token
    const secret = process.env.NEXTAUTH_SECRET;
    const token = await getToken({ req: request, secret });

    console.log(`[Proxy] NextAuth token exists: ${!!token}`);
    console.log(
      `[Proxy] Backend access token exists: ${!!token?.backendAccessToken}`
    );

    // Get all headers from the original request
    const headers = new Headers();

    // Copy relevant headers
    request.headers.forEach((value, key) => {
      // Skip host and other headers that might cause issues
      if (!["host", "content-length"].includes(key.toLowerCase())) {
        headers.set(key, value);
      }
    });

    // Handle authentication - convert NextAuth tokens to backend cookies
    let cookieHeader = request.headers.get("cookie") || "";

    if (token?.backendAccessToken || token?.backendRefreshToken) {
      console.log(`[Proxy] Adding backend authentication cookies`);

      // Create backend authentication cookies
      const backendCookies = [];

      if (token.backendAccessToken) {
        backendCookies.push(`accessToken=${token.backendAccessToken}`);
      }

      if (token.backendRefreshToken) {
        backendCookies.push(`refreshToken=${token.backendRefreshToken}`);
      }

      // Append to existing cookies
      if (cookieHeader) {
        cookieHeader += "; " + backendCookies.join("; ");
      } else {
        cookieHeader = backendCookies.join("; ");
      }
    }

    if (cookieHeader) {
      headers.set("cookie", cookieHeader);
      console.log(
        `[Proxy] Cookie header set with length: ${cookieHeader.length}`
      );
    }

    // Prepare request body for non-GET requests
    let body: string | undefined;
    if (["POST", "PUT", "PATCH"].includes(method)) {
      try {
        body = await request.text();
      } catch (error) {
        console.warn("[Proxy] Failed to read request body:", error);
      }
    }

    // Make the proxy request
    console.log(`[Proxy] Making fetch request to: ${backendUrl}`);
    console.log(
      `[Proxy] Request headers:`,
      Object.fromEntries(headers.entries())
    );

    const response = await fetch(backendUrl, {
      method,
      headers,
      body,
    });

    console.log(
      `[Proxy] Response status: ${response.status} ${response.statusText}`
    );
    console.log(
      `[Proxy] Response headers:`,
      Object.fromEntries(response.headers.entries())
    );

    // Get response data
    const responseData = await response.text();
    console.log(`[Proxy] Response data length: ${responseData.length}`);
    console.log(
      `[Proxy] Response data preview:`,
      responseData.substring(0, 200)
    );

    // Create response with original status and headers
    const nextResponse = new NextResponse(responseData, {
      status: response.status,
      statusText: response.statusText,
    });

    // Forward response headers
    response.headers.forEach((value, key) => {
      // Skip problematic headers
      if (
        !["content-length", "content-encoding", "transfer-encoding"].includes(
          key.toLowerCase()
        )
      ) {
        nextResponse.headers.set(key, value);
      }
    });

    console.log(`[Proxy] Returning response with status: ${response.status}`);
    return nextResponse;
  } catch (error) {
    console.error("[Proxy] ===== ERROR OCCURRED =====");
    console.error("[Proxy] Error type:", error?.constructor?.name);
    console.error(
      "[Proxy] Error message:",
      error instanceof Error ? error.message : String(error)
    );
    console.error(
      "[Proxy] Error stack:",
      error instanceof Error ? error.stack : "No stack"
    );
    console.error("[Proxy] Full error object:", error);

    return NextResponse.json(
      {
        success: false,
        error: "Proxy error",
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
