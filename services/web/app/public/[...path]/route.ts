import { forward } from "@/lib/server";

interface Context {
  params: Promise<{ path: string[] }>;
}

// The public careers and apply endpoints need no token, so this proxy sends none.
async function proxy(request: Request, { params }: Context): Promise<Response> {
  const { path } = await params;
  const search = new URL(request.url).search;
  const method = request.method;
  const body = method === "GET" || method === "HEAD" ? undefined : await request.text();
  return forward(`/public/${path.map(encodeURIComponent).join("/")}${search}`, { method, body });
}

export const GET = proxy;
export const POST = proxy;
