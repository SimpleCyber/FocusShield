import { NextResponse } from "next/server";
import { adminDb } from "../../../lib/firebaseAdmin";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const uid = searchParams.get("uid");

    if (!uid) {
      return NextResponse.json({ error: "Missing uid" }, { status: 400 });
    }

    const userDoc = await adminDb.collection("users").doc(uid).get();
    if (!userDoc.exists) {
      return NextResponse.json({ config: null, insightsData: {}, statsData: {} });
    }

    const data = userDoc.data();
    return NextResponse.json({
      config: data?.config || null,
      insightsData: data?.insightsData || {},
      statsData: data?.statsData || {},
    });
  } catch (err: any) {
    console.error("API Sync GET Error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { uid, config, insightsData, statsData } = await request.json();

    if (!uid || (!config && !insightsData && !statsData)) {
      return NextResponse.json({ error: "Missing uid or payload" }, { status: 400 });
    }

    const updatePayload: Record<string, unknown> = {};
    if (config) {
      updatePayload.config = { ...config, lastSynced: Date.now() };
    }
    if (insightsData && typeof insightsData === "object") {
      updatePayload.insightsData = insightsData;
    }
    if (statsData && typeof statsData === "object") {
      updatePayload.statsData = statsData;
    }

    // Update Firestore
    await adminDb.collection("users").doc(uid).set(updatePayload, { merge: true });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("API Sync Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
