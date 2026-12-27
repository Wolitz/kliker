import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, tokenFor } from "@/lib/auth";

// Ako je APP_PASSWORD postavljen, sve osim strane za prijavu traži lozinku. Bez njega nema prijave (rad na svom računaru).
export async function middleware(req: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) return NextResponse.next();
  if (req.cookies.get(AUTH_COOKIE)?.value === (await tokenFor(password))) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = "/prijava";
  url.search = "";
  return NextResponse.redirect(url);
}
export const config = { matcher: ["/((?!prijava|_next/static|_next/image|icon.svg|favicon.ico).*)"] };
