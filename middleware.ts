import { NextRequest, NextResponse } from "next/server";
export function middleware(req: NextRequest) {
  const pass = process.env.APP_PASSWORD;
  if (!pass) return NextResponse.next();
  const [scheme, token] = (req.headers.get("authorization") || "").split(" ");
  if (scheme === "Basic" && token) {
    try { const s = atob(token); if (s.slice(s.indexOf(":") + 1) === pass) return NextResponse.next(); } catch {}
  }
  return new NextResponse("Password required", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Vanguard AI"' } });
}
export const config = { matcher: ["/", "/api/:path*"] };
