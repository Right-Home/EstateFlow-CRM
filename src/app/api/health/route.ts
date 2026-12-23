import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    status: "ok",
    service: "estateflow-crm",
    timestamp: new Date().toISOString(),
  });
}
