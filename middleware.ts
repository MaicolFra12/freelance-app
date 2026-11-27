import { NextResponse, type NextRequest } from "next/server";

// Primera barrera: sin cookie de sesión, cualquier página privada lleva al login.
// La comprobación real (que la sesión existe, no ha caducado y la cuenta está activa)
// la hace requireUser() en el servidor, en cada página y en cada acción.
const PUBLICAS = ["/login", "/registro"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLICAS.some((p) => pathname === p || pathname.startsWith(p + "/"))) return NextResponse.next();
  if (!req.cookies.get("faro_sesion")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
