// frontend/src/lib/oauthClient.ts
import { Buffer } from "buffer";

// Types
interface OAuthTokens {
  access_token: string;
  refresh_token?: string;
  expires_in: number; // in seconds
  id_token?: string;
  expires_at?: number; // Calculated: timestamp in ms when token expires
}

interface TokenResponse extends OAuthTokens {
  // Assuming this is what the backend /token endpoint returns
  token_type: string;
  scope: string;
}

// Configuration Constants
const BACKEND_OAUTH_AUTHORIZE_URL =
  process.env.NEXT_PUBLIC_BACKEND_OAUTH_AUTHORIZE_URL ||
  "http://localhost:3001/api/oauth2/authorize";
const BACKEND_OAUTH_TOKEN_URL =
  process.env.NEXT_PUBLIC_BACKEND_OAUTH_TOKEN_URL ||
  "http://localhost:3001/api/oauth2/token";

// Correctly use NEXT_PUBLIC_ prefix for client-side env vars
const FRONTEND_CLIENT_ID =
  process.env.NEXT_PUBLIC_FRONTEND_CLIENT_ID || "nextjs-client-id"; // Ensure this matches your backend's .env

const FRONTEND_REDIRECT_URI =
  process.env.NEXT_PUBLIC_OAUTH_REDIRECT_URI ||
  "http://localhost:3000/oauth/callback"; // Ensure this matches your backend's .env

const DEFAULT_SCOPES = ["openid", "profile", "email", "offline_access"];
const TOKEN_STORAGE_KEY = "casava_oauth_tokens"; // Changed key slightly for clarity
const PKCE_STORAGE_KEY = "casava_pkce_verifier";
const AUTH_IN_PROGRESS_KEY = "casava_auth_in_progress";

// Helper Functions
const generateRandomString = (length: number): string => {
  const array = new Uint8Array(length);
  window.crypto.getRandomValues(array);
  return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join(
    ""
  );
};

const generateCodeVerifier = (): string => {
  return generateRandomString(64); // Typically 43-128 characters for base64url
};

const generateCodeChallenge = async (verifier: string): Promise<string> => {
  const encoder = new TextEncoder();
  const data = encoder.encode(verifier);
  const hash = await window.crypto.subtle.digest("SHA-256", data);
  return Buffer.from(hash)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
};

// Token Storage Functions
const storeTokens = (tokens: OAuthTokens): void => {
  if (typeof window === "undefined") return;
  const tokensWithExpiry = {
    ...tokens,
    expires_at: Date.now() + tokens.expires_in * 1000,
  };
  localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokensWithExpiry));
  console.log("[OAuthClient] Tokens stored:", tokensWithExpiry);
};

const getStoredTokens = (): OAuthTokens | null => {
  if (typeof window === "undefined") return null;
  const tokensString = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (!tokensString) {
    console.log("[OAuthClient] No tokens string found in localStorage.");
    return null;
  }
  try {
    const tokens = JSON.parse(tokensString);
    // Basic validation
    if (
      tokens &&
      typeof tokens.access_token === "string" &&
      typeof tokens.expires_at === "number"
    ) {
      return tokens as OAuthTokens;
    }
    console.warn(
      "[OAuthClient] Stored tokens are malformed or missing essential fields.",
      tokens
    );
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    return null;
  } catch (error) {
    console.error("[OAuthClient] Error parsing stored tokens:", error);
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    return null;
  }
};

export const clearTokens = (): void => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(PKCE_STORAGE_KEY);
  sessionStorage.removeItem(AUTH_IN_PROGRESS_KEY);
  console.log("[OAuthClient] All OAuth tokens and related state cleared.");
};

const storePkceVerifier = (verifier: string): void => {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(PKCE_STORAGE_KEY, verifier);
};

const getPkceVerifier = (): string | null => {
  if (typeof window === "undefined") return null;
  const verifier = sessionStorage.getItem(PKCE_STORAGE_KEY);
  sessionStorage.removeItem(PKCE_STORAGE_KEY); // Verifier should be used once
  return verifier;
};

// Core OAuth Functions
export const redirectToAuthorize = async (userId: string): Promise<void> => {
  if (typeof window === "undefined") return;

  // Prevent multiple concurrent authorization attempts
  if (sessionStorage.getItem(AUTH_IN_PROGRESS_KEY)) {
    console.warn(
      "[OAuthClient] Authorization already in progress. Skipping new redirect."
    );
    return;
  }
  sessionStorage.setItem(AUTH_IN_PROGRESS_KEY, "true");

  try {
    const verifier = generateCodeVerifier();
    storePkceVerifier(verifier);

    sessionStorage.setItem(
      "oauth_redirect_url",
      window.location.pathname + window.location.search
    );

    const codeChallenge = await generateCodeChallenge(verifier);
    const scope = DEFAULT_SCOPES.join(" ");

    const params = new URLSearchParams({
      response_type: "code",
      client_id: FRONTEND_CLIENT_ID,
      redirect_uri: FRONTEND_REDIRECT_URI,
      scope,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      user_id: userId, // This is the CUID
    });
    console.log(
      "[OAuthClient] Redirecting to authorize endpoint with params:",
      Object.fromEntries(params)
    );
    window.location.href = `${BACKEND_OAUTH_AUTHORIZE_URL}?${params.toString()}`;
    // Execution stops here due to redirect
  } catch (error) {
    console.error("[OAuthClient] Error in redirectToAuthorize:", error);
    sessionStorage.removeItem(AUTH_IN_PROGRESS_KEY); // Clear flag on error
    // Consider how to inform the user or if this error needs to propagate further
    throw new Error(
      "Failed to initiate OAuth authorization flow. Please try again."
    );
  }
};

export const exchangeCodeForToken = async (
  code: string
): Promise<TokenResponse> => {
  if (typeof window === "undefined")
    throw new Error("Cannot exchange code on server.");
  sessionStorage.removeItem(AUTH_IN_PROGRESS_KEY); // Auth flow completing or completed

  try {
    const verifier = getPkceVerifier();
    if (!verifier) {
      console.error("[OAuthClient] No PKCE verifier found for token exchange.");
      throw new Error("PKCE verifier missing. Cannot complete authentication.");
    }

    const params = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: FRONTEND_REDIRECT_URI,
      client_id: FRONTEND_CLIENT_ID,
      code_verifier: verifier,
    });

    console.log(
      "[OAuthClient] Exchanging code for token with params:",
      Object.fromEntries(params)
    );
    const response = await fetch(BACKEND_OAUTH_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    if (!response.ok) {
      const errorBody = await response
        .json()
        .catch(() => ({ error: response.statusText }));
      console.error(
        "[OAuthClient] Token exchange failed:",
        response.status,
        errorBody
      );
      throw new Error(
        errorBody.error || `Token exchange failed: ${response.statusText}`
      );
    }

    const tokens: TokenResponse = await response.json();
    if (!tokens.access_token || !tokens.expires_in) {
      console.error(
        "[OAuthClient] Token response missing access_token or expires_in:",
        tokens
      );
      throw new Error("Received malformed token response from server.");
    }
    storeTokens(tokens);
    console.log("[OAuthClient] Token exchange successful.");
    return tokens;
  } catch (error) {
    console.error("[OAuthClient] Error in exchangeCodeForToken:", error);
    // Clear tokens on critical error during exchange to force re-auth if needed
    clearTokens();
    throw error; // Re-throw to be handled by the callback page
  }
};

export const refreshToken = async (): Promise<TokenResponse> => {
  if (typeof window === "undefined")
    throw new Error("Cannot refresh token on server.");
  sessionStorage.removeItem(AUTH_IN_PROGRESS_KEY); // Not a full auth flow

  try {
    const stored = getStoredTokens();
    if (!stored?.refresh_token) {
      console.log(
        "[OAuthClient] No refresh token available for token refresh."
      );
      throw new Error("No refresh token available.");
    }

    const params = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: stored.refresh_token,
      client_id: FRONTEND_CLIENT_ID,
    });

    console.log(
      "[OAuthClient] Refreshing token with params:",
      Object.fromEntries(params)
    );
    const response = await fetch(BACKEND_OAUTH_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });

    if (!response.ok) {
      const errorBody = await response
        .json()
        .catch(() => ({ error: response.statusText }));
      console.error(
        "[OAuthClient] Token refresh request failed:",
        response.status,
        errorBody
      );
      throw new Error(
        errorBody.error || `Token refresh failed: ${response.statusText}`
      );
    }

    const newTokens: TokenResponse = await response.json();
    if (!newTokens.access_token || !newTokens.expires_in) {
      console.error(
        "[OAuthClient] Refreshed token response missing access_token or expires_in:",
        newTokens
      );
      throw new Error(
        "Received malformed refreshed token response from server."
      );
    }
    storeTokens(newTokens); // Store the new set of tokens (including potentially a new refresh token if rotated)
    console.log("[OAuthClient] Token refresh successful.");
    return newTokens;
  } catch (error) {
    console.error("[OAuthClient] Error in refreshToken:", error);
    // If refresh fails, the session is likely invalid. Clear tokens and force re-login.
    clearTokens();
    // Don't call redirectToAuthorize here directly; let getAccessToken handle it.
    throw error; // Propagate error to getAccessToken
  }
};

export const getAccessToken = async (
  userId: string // CUID
): Promise<string | null> => {
  if (typeof window === "undefined") return null; // Server-side guard

  if (!userId) {
    console.warn(
      "[OAuthClient] getAccessToken: Called without valid userId. Cannot initiate auth flow."
    );
    return null;
  }

  // Check if an authorization flow is already flagged as in progress from a recent redirect
  if (sessionStorage.getItem(AUTH_IN_PROGRESS_KEY) === "true") {
    console.log(
      "[OAuthClient] getAccessToken: Authorization flow recently initiated. Waiting for callback. Returning null for now."
    );
    return null;
  }

  const tokens = getStoredTokens();
  console.log("[OAuthClient] Current tokens state:", {
    hasTokens: !!tokens,
    hasAccessToken: tokens?.access_token ? "yes" : "no",
    hasRefreshToken: tokens?.refresh_token ? "yes" : "no",
    expiresAt: tokens?.expires_at,
    currentTime: Date.now(),
    timeUntilExpiry: tokens?.expires_at
      ? tokens.expires_at - Date.now()
      : "N/A",
  });

  if (tokens && tokens.access_token && tokens.expires_at) {
    const currentTime = Date.now();
    const fiveMinuteBuffer = 5 * 60 * 1000; // 5 minutes in milliseconds
    const isValidAndNotNearExpiry =
      tokens.expires_at > currentTime + fiveMinuteBuffer;

    if (isValidAndNotNearExpiry) {
      console.log("[OAuthClient] Using existing valid access token.");
      return tokens.access_token;
    }

    console.log("[OAuthClient] Access token expired or near expiry.");
    if (tokens.refresh_token) {
      console.log("[OAuthClient] Attempting token refresh...");
      try {
        const newTokens = await refreshToken();
        console.log("[OAuthClient] Token refresh successful:", {
          newExpiresAt: newTokens.expires_at,
          timeUntilNewExpiry: newTokens.expires_at
            ? newTokens.expires_at - Date.now()
            : "N/A",
        });
        return newTokens.access_token;
      } catch (refreshError) {
        console.error("[OAuthClient] Token refresh failed:", refreshError);
        // Clear tokens on refresh failure to ensure clean state for re-auth
        clearTokens();
        // Fall through to full re-authorization
      }
    } else {
      console.log(
        "[OAuthClient] No refresh token available for expired access token."
      );
      clearTokens(); // Clear expired token
    }
  } else {
    console.log(
      "[OAuthClient] No valid tokens or missing fields in stored tokens."
    );
    clearTokens(); // Clear any invalid/partial tokens
  }

  // If we reach here, we need to re-authorize
  console.log("[OAuthClient] Initiating full re-authorization flow.");
  try {
    await redirectToAuthorize(userId);
    return null; // Indicate that a redirect is happening
  } catch (error) {
    console.error(
      "[OAuthClient] Failed to initiate authorization flow:",
      error
    );
    clearTokens(); // Ensure clean state
    throw error; // Propagate error to caller
  }
};

export type { OAuthTokens, TokenResponse };
