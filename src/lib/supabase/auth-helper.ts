import { createClient, isSupabaseServerConfigured } from './server';

export const DEV_DEFAULT_USER_ID = '00000000-0000-0000-0000-000000000001';

/**
 * Returns the current authenticated user's ID, or the dev workspace fallback
 * when auth session is not active or in local preview mode.
 */
export async function getAuthenticatedUserId(): Promise<string> {
  if (!isSupabaseServerConfigured()) {
    return DEV_DEFAULT_USER_ID;
  }

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      // In development or when session isn't present, allow dev workspace access
      return DEV_DEFAULT_USER_ID;
    }

    return user.id;
  } catch (err) {
    console.warn('Error reading auth session:', err);
    return DEV_DEFAULT_USER_ID;
  }
}
