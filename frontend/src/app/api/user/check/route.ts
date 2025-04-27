import { NextResponse } from "next/server";

export async function GET() {
  try {
    // Return a basic response indicating the API is working
    return NextResponse.json({
      status: "ok",
      message: "User check endpoint is working",
    });
  } catch (error) {
    return NextResponse.json(
      { error: "Internal server error: " + error },
      { status: 500 }
    );
  }
}
