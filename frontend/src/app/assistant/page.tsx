import { redirect } from 'next/navigation';
import { cookies } from "next/headers";
import { getUserPreferencesServer } from '@/lib/server-assistant-api';

export default async function AssistantPage() {
  console.log('[AssistantPage] ===== ASSISTANT PAGE LOAD =====');
  
  // Call backend to verify authentication via cookies
  const backendUrl = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:3001/api';
  const cookieHeader = cookies().toString();
  const authRes = await fetch(`${backendUrl}/auth/me`, {
    headers: { cookie: cookieHeader },
    cache: 'no-store',
    credentials: 'include'
  });
  const hasUser = authRes.ok;
  console.log('[AssistantPage] Auth check complete. Has user:', hasUser);
  
  if (!hasUser) {
    console.log('[AssistantPage] No session, redirecting to signin');
    redirect('/signin');
  }

  console.log('[AssistantPage] User is authenticated, checking preferences...');
  
  try {
    // Check if user has preferences using server-side function
    console.log('[AssistantPage] Calling getUserPreferencesServer...');
    const preferences = await getUserPreferencesServer();
    
    console.log('[AssistantPage] getUserPreferencesServer returned:', typeof preferences);
    console.log('[AssistantPage] Preferences result:', preferences ? 'Found' : 'Not found');
    console.log('[AssistantPage] Preferences data:', JSON.stringify(preferences, null, 2));
    
    if (preferences) {
      console.log('[AssistantPage] Preferences found, redirecting to results');
      redirect('/assistant/results');
    } else {
      console.log('[AssistantPage] No preferences found, redirecting to preferences form');
      redirect('/assistant/preferences');
    }
  } catch (error) {
    // Re-throw NEXT_REDIRECT errors (these are expected and should not be caught)
    if (error instanceof Error && error.message === 'NEXT_REDIRECT') {
      throw error;
    }
    
    console.error('[AssistantPage] Error checking user preferences:', error);
    console.error('[AssistantPage] Error stack:', error instanceof Error ? error.stack : 'No stack');
    console.log('[AssistantPage] Due to error, redirecting to preferences form');
    redirect('/assistant/preferences');
  }
}