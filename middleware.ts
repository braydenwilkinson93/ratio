import { NextResponse, type NextRequest } from "next/server";

const COOKIE_NAME = "ratio_device";

export function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  // Preserve the recovered Spencer implementation and its records, but do not
  // reopen the legacy voting or administrative endpoints during the Corydon pilot.
  if (path === "/api/vote" || path === "/api/results" || path === "/api/admin/stats") {
    return NextResponse.json({error:"Spencer County is archived while Corydon is the active pilot."},{status:410,headers:{"Cache-Control":"no-store"}});
  }
  if (path === "/admin") return new NextResponse("Not available",{status:404});
  if (path === "/spencer") {
    return new NextResponse('<!doctype html><html lang="en"><meta charset="utf-8"><title>Spencer County | Ratio</title><main><h1>Spencer County — archived</h1><p>Our earlier Spencer County poll is currently archived. Its records are preserved.</p><p><a href="/">Visit the active Corydon pilot</a></p></main></html>',{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}});
  }
  const res = NextResponse.next();
  if (!req.cookies.get(COOKIE_NAME)) {
    // Web Crypto API — available in the Edge runtime.
    res.cookies.set(COOKIE_NAME, crypto.randomUUID(), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365, // 1 year
      secure: process.env.NODE_ENV === "production",
    });
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
