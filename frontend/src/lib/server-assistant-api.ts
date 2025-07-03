import { cookies } from 'next/headers';

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:3001";

export async function getUserPreferencesServer() {
  console.log('[getUserPreferencesServer] Starting preference check...');
  
  const cookieStore = await cookies();

  // Get backend auth cookies
  const accessToken = cookieStore.get("accessToken")?.value;
  const refreshToken = cookieStore.get("refreshToken")?.value;

  console.log('[getUserPreferencesServer] Cookies check:', {
    hasAccessToken: !!accessToken,
    hasRefreshToken: !!refreshToken,
    accessTokenLength: accessToken?.length || 0
  });

  // If no backend auth cookies, user is not authenticated
  if (!accessToken && !refreshToken) {
    console.log('[getUserPreferencesServer] No auth cookies found, returning null');
    return null;
  }

  try {
    // Build cookie header for backend authentication
    const cookieHeader = [
      accessToken ? `accessToken=${accessToken}` : null,
      refreshToken ? `refreshToken=${refreshToken}` : null,
    ].filter(Boolean).join("; ");

    console.log('[getUserPreferencesServer] Making request to:', `${BACKEND_URL}/api/assistant/preferences`);
    console.log('[getUserPreferencesServer] Cookie header length:', cookieHeader.length);

    const response = await fetch(`${BACKEND_URL}/api/assistant/preferences`, {
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        "Cookie": cookieHeader,
      },
    });

    console.log('[getUserPreferencesServer] Response status:', response.status);
    console.log('[getUserPreferencesServer] Response ok:', response.ok);

    if (!response.ok) {
      console.error(`[getUserPreferencesServer] Failed to fetch preferences: ${response.status} ${response.statusText}`);
      if (response.status === 401) {
        console.log('[getUserPreferencesServer] 401 error, returning null');
        return null;
      }
      throw new Error(`Failed to fetch preferences: ${response.status}`);
    }

    const data = await response.json();
    console.log('[getUserPreferencesServer] Response data:', data);
    console.log('[getUserPreferencesServer] Preferences found:', !!data.preferences);
    
    return data.preferences;
  } catch (error) {
    console.error("[getUserPreferencesServer] Error fetching user preferences:", error);
    return null;
  }
}