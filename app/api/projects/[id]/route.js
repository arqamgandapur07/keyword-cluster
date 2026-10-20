import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { readJsonBody, RequestError } from "@/lib/security/request.mjs";
import { MAX_PROJECT_BODY_BYTES, validateProjectId, validateProjectPatch } from "@/lib/security/project-validation.mjs";

async function auth() { const supabase = await createClient(); const { data: { user } } = await supabase.auth.getUser(); return { supabase, user }; }
export async function PATCH(request, { params }) {
  const { supabase, user } = await auth();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { id: rawId } = await params; const id = validateProjectId(rawId);
    const changes = validateProjectPatch(await readJsonBody(request, MAX_PROJECT_BODY_BYTES));
    const { data, error } = await supabase.from("projects").update({ ...changes, updated_at: new Date().toISOString() }).eq("id", id).select().single();
    return NextResponse.json(error ? { error: error.message } : { project: data }, { status: error ? 400 : 200 });
  } catch (error) {
    if (error instanceof RequestError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Project could not be updated." }, { status: 500 });
  }
}
export async function DELETE(_request, { params }) {
  const { supabase, user } = await auth();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { id: rawId } = await params; const id = validateProjectId(rawId);
    const { error } = await supabase.from("projects").delete().eq("id", id);
    return NextResponse.json(error ? { error: error.message } : { ok: true }, { status: error ? 400 : 200 });
  } catch (error) {
    if (error instanceof RequestError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Project could not be deleted." }, { status: 500 });
  }
}
