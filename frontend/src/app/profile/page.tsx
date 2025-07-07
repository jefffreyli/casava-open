import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link"; // Import Link for the sign-in prompt
import { Button } from "@/components/ui/button"; // Assuming you want to use your Button component
import NotificationSettings from "@/components/profile/NotificationSettings";
import LocationSettings from "@/components/profile/LocationSettings";
import { ArrowLeftIcon, UserIcon } from "@heroicons/react/24/outline";

// Force dynamic rendering since this page uses cookies
export const dynamic = "force-dynamic";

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
              className="inline-flex items-center text-gray-600 hover:text-blue-600 transition-colors"
              aria-label="Back to Explore"
            >
              <ArrowLeftIcon className="h-4 w-4 mr-1" />
              Back to Explore
            </Link>
          </div>

          <div className="bg-white p-6 rounded-xl border border-gray-200 mb-6">
            <div className="flex items-center">
              <div className="bg-blue-500 p-2 rounded-xl mr-3">
                <UserIcon className="h-8 w-8 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Profile</h1>
                <p className="text-sm text-gray-500">
                  Manage your account settings and preferences
                </p>
              </div>
            </div>
          </div>

          {user ? (
            <div className="space-y-6">
              <div className="bg-white p-8 rounded-xl border border-gray-200">
                <h2 className="text-xl font-semibold mb-8 text-gray-900">
                  Personal Information
                </h2>
                <div className="space-y-8">
                  <div>
                    <label className="text-sm font-medium text-gray-600">
                      Name
                    </label>
                    <div className="flex items-center gap-2 mt-2">
                      <p className="text-lg text-gray-900 font-medium">
                        {user.name || "Not provided"}
                      </p>
                      {user.isVerified && (
                        <div className="flex items-center">
                          <svg
                            className="h-4 w-4 text-blue-500 fill-current"
                            viewBox="0 0 20 20"
                            aria-label="Verified user"
                          >
                            <path
                              fillRule="evenodd"
                              d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                              clipRule="evenodd"
                            />
                          </svg>
                          <span className="ml-1 text-sm text-blue-600">
                            Verified
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-600">
                      Email
                    </label>
                    <p className="mt-2 text-lg text-gray-900 font-medium">
                      {user.email || "Not provided"}
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-600">
                      Verification Status
                    </label>
                    <div className="mt-2 flex items-center justify-between">
                      <div>
                        {user.isVerified ? (
                          <div className="flex items-center gap-2">
                            <svg
                              className="h-5 w-5 text-green-500"
                              fill="currentColor"
                              viewBox="0 0 20 20"
                            >
                              <path
                                fillRule="evenodd"
                                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                                clipRule="evenodd"
                              />
                            </svg>
                            <span className="text-green-700 font-medium">
                              Phone Verified
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <svg
                              className="h-5 w-5 text-gray-400"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M12 15v2m0 0v2m0-2h2m-2 0h-2m9-5a9 9 0 11-18 0 9 9 0 0118 0z"
                              />
                            </svg>
                            <span className="text-gray-500">Not Verified</span>
                          </div>
                        )}
                      </div>
                      <Button
                        asChild
                        variant={user.isVerified ? "outline" : "default"}
                      >
                        <Link href="/profile/verification">
                          {user.isVerified
                            ? "Manage Verification"
                            : "Verify Phone"}
                        </Link>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              <LocationSettings />
              <NotificationSettings />

              {/* Assistant Preferences Section */}
              <div className="bg-white p-8 rounded-xl border border-gray-200">
                <h2 className="text-xl font-semibold mb-4 text-gray-900">
                  Assistant Preferences
                </h2>
                <p className="text-gray-600 mb-6">
                  View and manage your saved housing preferences for
                  personalized recommendations.
                </p>
                <Button asChild>
                  <Link href="/profile/preferences">
                    View Assistant Preferences
                  </Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="bg-white p-8 rounded-xl border border-gray-200 text-center">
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
