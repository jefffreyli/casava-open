import { Buffer } from "buffer";

// Types
interface OAuthTokens {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
  id_token?: string;
  expires_at?: number;
}

interface TokenResponse extends OAuthTokens {
  token_type: string;
  scope: string;
}

// Configuration Constants
const BACKEND_OAUTH_AUTHORIZE_URL =
  "http://localhost:3001/api/oauth2/authorize";
const BACKEND_OAUTH_TOKEN_URL = "http://localhost:3001/api/oauth2/token";
const FRONTEND_CLIENT_ID = process.env.FRONTEND_CLIENT_ID || "nextjs-client-id";
const FRONTEND_REDIRECT_URI = "http://localhost:3000/oauth/callback";
const DEFAULT_SCOPES = ["openid", "profile", "email", "offline_access"];
const TOKEN_STORAGE_KEY = "oauth_tokens";
const PKCE_STORAGE_KEY = "pkce_verifier";

// Helper Functions
const generateRandomString = (length: number): string => {
  const array = new Uint8Array(length);
  window.crypto.getRandomValues(array);
  return Array.from(array, (byte) => byte.toString(16).padStart(2, "0")).join(
    ""
  );
};

const generateCodeVerifier = (): string => {
  return generateRandomString(64);
};

const generateCodeChallenge = async (verifier: string): Promise<string> => {
  const encoder = new TextEncoder();
  const data = encoder.encode(verifier);
  const hash = await window.crypto.subtle.digest("SHA-256", data);

  // Convert to base64url
  return Buffer.from(hash)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=/g, "");
};

// Token Storage Functions
const storeTokens = (tokens: OAuthTokens): void => {
  const tokensWithExpiry = {
    ...tokens,
    expires_at: Date.now() + tokens.expires_in * 1000,
  };
  localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokensWithExpiry));
};

const getStoredTokens = (): OAuthTokens | null => {
  const tokens = localStorage.getItem(TOKEN_STORAGE_KEY);
  return tokens ? JSON.parse(tokens) : null;
};

export const clearTokens = (): void => {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
};

const storePkceVerifier = (verifier: string): void => {
  sessionStorage.setItem(PKCE_STORAGE_KEY, verifier);
};

const getPkceVerifier = (): string | null => {
  const verifier = sessionStorage.getItem(PKCE_STORAGE_KEY);
  sessionStorage.removeItem(PKCE_STORAGE_KEY);
  return verifier;
};

// Core OAuth Functions
export const redirectToAuthorize = async (userId: string): Promise<void> => {
  try {
    const verifier = generateCodeVerifier();
    storePkceVerifier(verifier);

    // Store the current URL for redirect after OAuth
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
      user_id: userId,
    });

    window.location.href = `${BACKEND_OAUTH_AUTHORIZE_URL}?${params.toString()}`;
  } catch (error) {
    console.error("Error in redirectToAuthorize:", error);
    throw new Error("Failed to initiate OAuth flow");
  }
};

export const exchangeCodeForToken = async (
  code: string
): Promise<TokenResponse> => {
  try {
    const verifier = getPkceVerifier();
    if (!verifier) {
      throw new Error("No PKCE verifier found");
    }

    const params = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: FRONTEND_REDIRECT_URI,
      client_id: FRONTEND_CLIENT_ID,
      code_verifier: verifier,
    });

    const response = await fetch(BACKEND_OAUTH_TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    if (!response.ok) {
      throw new Error(`Token exchange failed: ${response.statusText}`);
    }

    const tokens = await response.json();
    storeTokens(tokens);
    return tokens;
  } catch (error) {
    console.error("Error in exchangeCodeForToken:", error);
    throw new Error("Failed to exchange code for token");
  }
};

export const refreshToken = async (): Promise<TokenResponse> => {
  try {
    const tokens = getStoredTokens();
    if (!tokens?.refresh_token) {
      throw new Error("No refresh token available");
    }

    const params = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: tokens.refresh_token,
      client_id: FRONTEND_CLIENT_ID,
    });

    const response = await fetch(BACKEND_OAUTH_TOKEN_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    if (!response.ok) {
      throw new Error(`Token refresh failed: ${response.statusText}`);
    }

    const newTokens = await response.json();
    storeTokens(newTokens);
    return newTokens;
  } catch (error) {
    console.error("Error in refreshToken:", error);
    clearTokens();
    throw new Error("Failed to refresh token");
  }
};

export const getAccessToken = async (
  userId: string
): Promise<string | null> => {
  try {
    const tokens = getStoredTokens();

    if (!tokens) {
      await redirectToAuthorize(userId);
      return null;
    }

    if (tokens.expires_at && tokens.expires_at > Date.now()) {
      return tokens.access_token;
    }

    if (tokens.refresh_token) {
      const newTokens = await refreshToken();
      return newTokens.access_token;
    }

    await redirectToAuthorize(userId);
    return null;
  } catch (error) {
    console.error("Error in getAccessToken:", error);
    throw new Error("Failed to get access token");
  }
};

// Export all necessary functions and types
export type { OAuthTokens, TokenResponse };
