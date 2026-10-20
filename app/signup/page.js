import AuthForm from "@/components/AuthForm";
import { signup } from "@/app/auth-actions";
export const metadata = { title: "Create account" };
export default async function Signup({ searchParams }) { const p = await searchParams; return <AuthForm title="Create your workspace" subtitle="Start researching and grouping keywords for free." action={signup} submitLabel="Create account" fields={[{ name: "name", label: "Full name", type: "text", autoComplete: "name" }, { name: "email", label: "Email", type: "email", autoComplete: "email" }, { name: "password", label: "Password", type: "password", autoComplete: "new-password", minLength: 8 }]} alternate={{ text: "Already have an account?", label: "Log in", href: "/login" }} error={p.error} />; }
