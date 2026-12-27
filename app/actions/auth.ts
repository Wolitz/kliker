"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AUTH_COOKIE, tokenFor } from "@/lib/auth";

export async function signIn(_: string | null, form: FormData): Promise<string | null> {
  const password = process.env.APP_PASSWORD;
  if (!password) redirect("/");
  const given = String(form.get("password") ?? "");
  await new Promise((r) => setTimeout(r, 600)); // usporava nagađanje
  if (given !== password) return "Lozinka nije tačna.";
  (await cookies()).set(AUTH_COOKIE, await tokenFor(password), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 30, path: "/" });
  redirect("/");
}
export async function signOut() {
  (await cookies()).delete(AUTH_COOKIE);
  redirect("/prijava");
}
