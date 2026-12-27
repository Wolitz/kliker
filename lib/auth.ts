/** Prijava jednom lozinkom (APP_PASSWORD). Kolačić čuva otisak lozinke, ne samu lozinku. Radi i u middleware-u. */
export const AUTH_COOKIE = "kliker_ulaz";
export async function tokenFor(password: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`kliker:${password}`));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
