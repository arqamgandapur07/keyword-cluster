import Link from "next/link";
import Logo from "./Logo";

export default function AuthForm({ title, subtitle, action, submitLabel, fields, alternate, message, error }) {
  return <main className="grid min-h-screen place-items-center px-5 py-12"><div className="w-full max-w-md"><div className="mb-8 text-center"><Logo /></div><div className="card p-7 sm:p-9"><h1 className="text-3xl font-black tracking-tight">{title}</h1><p className="mt-2 text-[#716c65]">{subtitle}</p>{message && <p className="mt-5 rounded-xl bg-green-50 p-3 text-sm text-green-800">{message}</p>}{error && <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}<form action={action} className="mt-7 space-y-4">{fields.map((field) => <label key={field.name} className="block"><span className="mb-2 block text-sm font-semibold">{field.label}</span><input className="field" required {...field} /></label>)}<button className="btn-primary w-full" type="submit">{submitLabel}</button></form>{alternate && <p className="mt-6 text-center text-sm text-[#716c65]">{alternate.text} <Link className="font-bold text-brand hover:underline" href={alternate.href}>{alternate.label}</Link></p>}</div></div></main>;
}
