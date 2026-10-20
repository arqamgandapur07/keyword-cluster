import AuthForm from "@/components/AuthForm";
import { forgotPassword } from "@/app/auth-actions";
export default async function ForgotPassword({ searchParams }) { const p = await searchParams; return <AuthForm title="Reset your password" subtitle="We’ll email you a secure reset link." action={forgotPassword} submitLabel="Send reset link" fields={[{ name: "email", label: "Email", type: "email", autoComplete: "email" }]} alternate={{ text: "Remembered it?", label: "Back to login", href: "/login" }} message={p.message} error={p.error} />; }
