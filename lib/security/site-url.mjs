export function getTrustedSiteUrl(value = process.env.NEXT_PUBLIC_SITE_URL) {
  if (!value) throw new Error("NEXT_PUBLIC_SITE_URL is required for password reset links.");
  let url;
  try { url = new URL(value); } catch { throw new Error("NEXT_PUBLIC_SITE_URL must be a valid absolute URL."); }
  const localhost = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.protocol !== "https:" && !(localhost && url.protocol === "http:")) throw new Error("NEXT_PUBLIC_SITE_URL must use HTTPS outside local development.");
  if (url.username || url.password || url.search || url.hash || (url.pathname && url.pathname !== "/")) throw new Error("NEXT_PUBLIC_SITE_URL must contain only a trusted origin.");
  return url.origin;
}

export function getPasswordResetRedirect(value) {
  return `${getTrustedSiteUrl(value)}/auth/callback?next=/reset-password`;
}
