import { NextResponse } from "next/server";
import { auth } from "@/auth";

export async function GET(
  request: Request,
  { params }: { params: { listingId: string } }
) {
  try {
    const session = await auth();
    const listingId = params.listingId;

    if (!session?.user) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    if (!process.env.NEXT_PUBLIC_API_BASE_URL) {
      throw new Error("API URL is not configured");
    }

    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_BASE_URL}/listings/liked/${listingId}/status`,
      {
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
        },
      }
    );

    if (!response.ok) {
      const errorData = await response
        .json()
        .catch(() => ({ message: "Failed to check like status" }));
      return NextResponse.json(errorData, { status: response.status });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Error in liked-listings status route:", error);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 }
    );
  }
}
