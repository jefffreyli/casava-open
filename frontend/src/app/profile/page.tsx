import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link"; // Import Link for the sign-in prompt
import { Button } from "@/components/ui/button"; // Assuming you want to use your Button component

// Helper function to get the appropriate API base URL
// For server-to-server calls, use internal URLs in production if available
function getAPIBaseURL(): string {
  if (process.env.NODE_ENV === "development") {
    return "http://localhost:3001/api"; // Direct backend URL for local server-side development
  }
  // In production, this should be the internal or direct URL to your backend service
  // Ensure this environment variable is set in your production environment for server-to-server calls
  return (
    process.env.BACKEND_INTERNAL_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL_PROD ||
    "http://localhost:3001/api"
  );
}

async function getUserProfile() {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get("accessToken")?.value;
  const refreshToken = cookieStore.get("refreshToken")?.value; // Include refresh token if your auth middleware uses it for renewal

  // If the primary access token cookie isn't present, the user is likely not authenticated with the backend.
  if (!accessToken) {
    console.log(
      "[ProfilePage] No access token cookie found. User likely not authenticated with backend."
    );
    return null;
  }

  const API_BASE_URL = getAPIBaseURL();

  try {
    const response = await fetch(`${API_BASE_URL}/auth/me`, {
      headers: {
        // Forward necessary cookies for backend authentication
        Cookie: `accessToken=${accessToken}${
          refreshToken ? "; refreshToken=" + refreshToken : ""
        }`,
      },
      cache: "no-store", // Ensures fresh data is fetched for the profile
    });

    if (response.status === 401) {
      console.log(
        "[ProfilePage] Backend returned 401, access token likely invalid or expired."
      );
      return null; // Unauthorized or token expired
    }

    if (!response.ok) {
      const errorBody = await response.text();
      console.error(
        `[ProfilePage] Error fetching profile: ${response.status} ${response.statusText}`,
        errorBody
      );
      // You might want to throw an error that can be caught by an error boundary, or return null
      throw new Error(
        `Failed to fetch user profile. Status: ${response.status}`
      );
    }

    const data = await response.json();
    // The backend /auth/me endpoint returns { user: { id, email, name, ... } }
    return data.user;
  } catch (error) {
    console.error("[ProfilePage] Fetch profile error:", error);
    // Depending on how you want to handle errors, you could throw it or return null
    // If an error is thrown, Next.js will try to render the nearest error.tsx or a default error page
    throw error; // Propagate error to be handled by Next.js error boundaries
  }
}

export default async function ProfilePage() {
  let user = null;
  let fetchError = null;

  try {
    user = await getUserProfile();
  } catch (error) {
    console.error("[ProfilePage] Error in getUserProfile:", error);
    fetchError =
      error instanceof Error
        ? error.message
        : "An unknown error occurred while fetching the profile.";
  }

  // If user data couldn't be fetched (e.g., due to auth failure or other errors),
  // redirect to sign-in page.
  // NextAuth session status is managed by NextAuth, this page focuses on backend session.
  if (!user && !fetchError) {
    // This case implies cookies were missing or token was invalid leading to null from getUserProfile without throwing an error yet
    redirect("/signin?callbackUrl=/profile");
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-2xl mx-auto">
          <div className="mb-8">
            <h1 className="text-4xl font-bold tracking-tight">Profile</h1>
            <p className="text-muted-foreground mt-2">
              Manage your account settings and preferences
            </p>
          </div>

          {user ? (
            <div className="space-y-8">
              <div className="rounded-lg border bg-card">
                <div className="p-6">
                  <h2 className="text-2xl font-semibold mb-6">
                    Personal Information
                  </h2>
                  <div className="space-y-6">
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">
                        Name
                      </label>
                      <p className="mt-1 text-lg">
                        {user.name || "Not provided"}
                      </p>
                    </div>
                    <div>
                      <label className="text-sm font-medium text-muted-foreground">
                        Email
                      </label>
                      <p className="mt-1 text-lg">
                        {user.email || "Not provided"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border bg-card">
                <div className="p-6">
                  <h2 className="text-2xl font-semibold mb-6">
                    Account Settings
                  </h2>
                  <div className="space-y-4">
                    <Button variant="outline" asChild>
                      <Link href="/settings">Manage Settings</Link>
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border bg-card p-6 text-center">
              <p className="text-lg text-muted-foreground mb-4">
                {fetchError ||
                  "Could not load your profile information. Please ensure you are signed in."}
              </p>
              <Button asChild>
                <Link href="/signin?callbackUrl=/profile">Sign In</Link>
              </Button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
