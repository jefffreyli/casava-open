import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { getUserPreferencesServer } from '@/lib/server-assistant-api';

export default async function AssistantPage() {
  console.log('[AssistantPage] ===== ASSISTANT PAGE LOAD =====');
  
  const session = await auth();
  console.log('[AssistantPage] Session check complete. Has user:', !!session?.user);
  
  if (!session?.user) {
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