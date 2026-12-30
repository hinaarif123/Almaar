import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeAdminPath } from "@/lib/utils";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeAdminPath(url.searchParams.get("next"));
  const supabase = await createClient();
  if (supabase && code) {
    await supabase.auth.exchangeCodeForSession(code);
  }
  return NextResponse.redirect(new URL(next, url.origin));
}
