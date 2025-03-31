import { FacebookPost } from "@/types";

const APIFY_API_TOKEN = process.env.APIFY_API_TOKEN || "";

interface ApifyRunOptions {
  groupId: string;
  maxPosts?: number;
}

export async function fetchFacebookPosts({
  groupId,
  maxPosts = 50, // Increased default from 25 to 50
}: ApifyRunOptions): Promise<FacebookPost[]> {
  if (!APIFY_API_TOKEN) {
    throw new Error("APIFY_API_TOKEN is not set in environment variables");
  }

  console.log(`Fetching Facebook posts for group ${groupId}, max: ${maxPosts}`);
  const url = `https://api.apify.com/v2/acts/apify~facebook-groups-scraper/run-sync-get-dataset-items?token=${APIFY_API_TOKEN}`;

  const body = {
    startUrls: [
      {
        url: `https://www.facebook.com/groups/${groupId}`,
      },
    ],
    resultsLimit: maxPosts, // Use the parameter value
    proxyConfiguration: {
      useApifyProxy: true,
    },
    viewOption: "CHRONOLOGICAL",
  };

  console.log("Request body:", JSON.stringify(body));

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    cache: "force-cache", // use nextjs cache
  });

  console.log(`Apify response status: ${response.status}`);

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Apify error response:", errorText);
    throw new Error(
      `Failed to fetch Facebook posts: ${response.status} ${response.statusText}`
    );
  }

  const data: FacebookPost[] = await response.json();
  console.log(`Successfully fetched ${data.length} Facebook posts`);
  return data;
}
