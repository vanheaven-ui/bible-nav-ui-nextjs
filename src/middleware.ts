import { NextResponse, type NextRequest } from "next/server";

// /search?q=... result pages are thin/duplicate content — keep them out of
// the index while letting crawlers follow links. Uses X-Robots-Tag because a
// dynamic generateMetadata on the page would stream the robots meta into
// <body>, which crawlers don't reliably honor.
export function middleware(request: NextRequest) {
  if (request.nextUrl.searchParams.has("q")) {
    const response = NextResponse.next();
    response.headers.set("X-Robots-Tag", "noindex, follow");
    return response;
  }
  return NextResponse.next();
}

export const config = {
  matcher: "/search",
};
