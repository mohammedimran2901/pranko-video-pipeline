import { NextRequest, NextResponse } from "next/server";
import fs from "fs";

export async function GET(req: NextRequest) {
  const file = req.nextUrl.searchParams.get("file");
  if (!file) return NextResponse.json({ error: "file required" }, { status: 400 });

  if (!fs.existsSync(file)) return NextResponse.json({ error: "File not found" }, { status: 404 });

  const buf = fs.readFileSync(file);
  return new NextResponse(buf, {
    headers: {
      "Content-Type": "image/jpeg",
      "Content-Length": buf.length.toString(),
      "Cache-Control": "public, max-age=3600",
    },
  });
}