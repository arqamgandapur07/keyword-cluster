"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPasswordResetRedirect } from "@/lib/security/site-url.mjs";

const safeMessage = (error) => encodeURIComponent(error?.message || "Something went wrong.");

export async function login(formData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: formData.get("email"), password: formData.get("password") });
  if (error) redirect(`/login?error=${safeMessage(error)}`);
  redirect("/dashboard");
}
export async function signup(formData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({ email: formData.get("email"), password: formData.get("password"), options: { data: { full_name: formData.get("name") } } });
  if (error) redirect(`/signup?error=${safeMessage(error)}`);
  redirect("/login?message=Check%20your%20email%20to%20confirm%20your%20account.");
}
export async function forgotPassword(formData) {
  const supabase = await createClient();
  let redirectTo;
  try { redirectTo = getPasswordResetRedirect(); }
  catch (error) { redirect(`/forgot-password?error=${safeMessage(error)}`); }
  const { error } = await supabase.auth.resetPasswordForEmail(formData.get("email"), { redirectTo });
  if (error) redirect(`/forgot-password?error=${safeMessage(error)}`);
  redirect("/forgot-password?message=Password%20reset%20instructions%20were%20sent.");
}
export async function updatePassword(formData) {
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: formData.get("password") });
  if (error) redirect(`/reset-password?error=${safeMessage(error)}`);
  redirect("/dashboard");
}
export async function logout() { const supabase = await createClient(); await supabase.auth.signOut(); redirect("/"); }
