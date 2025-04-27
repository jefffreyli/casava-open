import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // TODO: Add actual onboarding logic here
    // For now, just return a success response
    return NextResponse.json({
      status: "ok",
      message: "Onboarding endpoint is working",
      data: body,
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Internal server error: " + error},
      { status: 500 }
    );
  }
}
