import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
export const dynamic = "force-dynamic";
const off = () => NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
const fail = (m: string) => NextResponse.json({ error: m }, { status: 500 });

export async function GET() {
  const db = getSupabase(); if (!db) return off();
  const { data, error } = await db.from("leads").select("data").order("created_at", { ascending: false }).limit(500);
  return error ? fail(error.message) : NextResponse.json({ leads: data.map((r) => r.data) });
}
export async function POST(req: NextRequest) {
  const db = getSupabase(); if (!db) return off();
  const lead = await req.json().catch(() => null);
  if (!lead?.id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const { error } = await db.from("leads").upsert({ id: lead.id, data: lead, created_at: lead.createdAt });
  return error ? fail(error.message) : NextResponse.json({ ok: true });
}
export async function DELETE(req: NextRequest) {
  const db = getSupabase(); if (!db) return off();
  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const { error } = await db.from("leads").delete().eq("id", id);
  return error ? fail(error.message) : NextResponse.json({ ok: true });
}
