import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link"; // Import Link for the sign-in prompt
import { Button } from "@/components/ui/button"; // Assuming you want to use your Button component
import { ArrowLeft, User, Bell } from "lucide-react";
import { Switch } from "@/components/ui/switch";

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
    <div className="flex flex-col min-h-screen bg-gray-50">
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          <div className="mb-6 flex justify-between items-center">
            <Link
              href="/explore"
              className="inline-flex items-center text-gray-600 hover:text-orange-600 transition-colors"
              aria-label="Back to Explore"
            >
              <ArrowLeft className="h-4 w-4 mr-1" />
              Back to Explore
            </Link>
          </div>

          <div className="bg-white p-6 rounded-lg border border-gray-200 mb-6">
            <div className="flex items-center">
              <div className="bg-orange-500 p-2 rounded-lg mr-3">
                <User className="h-8 w-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-800">Profile</h1>
                <p className="text-sm text-gray-500">
                  Manage your account settings and preferences
                </p>
              </div>
            </div>
          </div>

          {user ? (
            <div className="space-y-6">
              <div className="bg-white p-6 rounded-lg border border-gray-200">
                <h2 className="text-xl font-semibold mb-6">
                  Personal Information
                </h2>
                <div className="space-y-6">
                  <div>
                    <label className="text-sm font-medium text-gray-500">
                      Name
                    </label>
                    <p className="mt-1 text-lg text-gray-800">
                      {user.name || "Not provided"}
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-500">
                      Email
                    </label>
                    <p className="mt-1 text-lg text-gray-800">
                      {user.email || "Not provided"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white p-6 rounded-lg border border-gray-200">
                <div className="flex items-center mb-6">
                  <Bell className="h-5 w-5 text-gray-500 mr-2" />
                  <h2 className="text-xl font-semibold">
                    Manage Notifications
                  </h2>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-sm font-medium text-gray-700">
                        Email Notifications
                      </label>
                      <p className="text-sm text-gray-500">
                        Receive updates about your saved listings
                      </p>
                    </div>
                    <Switch defaultChecked />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-sm font-medium text-gray-700">
                        Price Alerts
                      </label>
                      <p className="text-sm text-gray-500">
                        Get notified when prices change
                      </p>
                    </div>
                    <Switch defaultChecked />
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-sm font-medium text-gray-700">
                        New Listings
                      </label>
                      <p className="text-sm text-gray-500">
                        Be the first to know about new listings
                      </p>
                    </div>
                    <Switch defaultChecked />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white p-6 rounded-lg border border-gray-200 text-center">
              <p className="text-lg text-gray-600 mb-4">
                {fetchError ||
                  "Could not load your profile information. Please ensure you are signed in."}
              </p>
              <Button asChild>
                <Link href="/signin?callbackUrl=/profile">Sign In</Link>
              </Button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
