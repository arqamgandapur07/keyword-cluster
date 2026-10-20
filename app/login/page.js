import Link from "next/link";
import AuthForm from "@/components/AuthForm";
import { login } from "@/app/auth-actions";
export const metadata = { title: "Log in" };
export default async function Login({ searchParams }) { const p = await searchParams; return <><AuthForm title="Welcome back" subtitle="Continue your keyword research." action={login} submitLabel="Log in" fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }, { name: "password", label: "Password", type: "password", autoComplete: "current-password", minLength: 8 }]} alternate={{ text: "New here?", label: "Create an account", href: "/signup" }} message={p.message} error={p.error} /><Link href="/forgot-password" className="fixed bottom-5 left-1/2 -translate-x-1/2 text-sm font-semibold text-brand">Forgot password?</Link></>; }
