import AuthForm from "@/components/AuthForm";
import { updatePassword } from "@/app/auth-actions";
export default async function ResetPassword({ searchParams }) { const p = await searchParams; return <AuthForm title="Choose a new password" subtitle="Use at least eight characters." action={updatePassword} submitLabel="Update password" fields={[{ name: "password", label: "New password", type: "password", autoComplete: "new-password", minLength: 8 }]} error={p.error} />; }
