import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readJsonBody, RequestError } from "@/lib/security/request.mjs";
import { MAX_PROJECT_BODY_BYTES, validateProjectCreate } from "@/lib/security/project-validation.mjs";

async function auth() { const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser(); return { supabase, user }; }
export async function GET() { const { supabase, user } = await auth(); if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 }); const { data, error } = await supabase.from("projects").select("*").order("updated_at", { ascending: false }); return NextResponse.json(error ? { error: error.message } : { projects: data }, { status: error ? 400 : 200 }); }
export async function POST(request) {
  const { supabase, user } = await auth();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const payload = validateProjectCreate(await readJsonBody(request, MAX_PROJECT_BODY_BYTES));
    const { data, error } = await supabase.from("projects").insert({ user_id: user.id, ...payload }).select().single();
    return NextResponse.json(error ? { error: error.message } : { project: data }, { status: error ? 400 : 201 });
  } catch (error) {
    if (error instanceof RequestError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Project could not be saved." }, { status: 500 });
  }
}
