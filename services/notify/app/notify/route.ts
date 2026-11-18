import { NextResponse } from "next/server";
import { createDelivery } from "../../../../src/modules/notifications";

interface CreateNotificationBody {
  to?: unknown;
  template?: unknown;
  data?: unknown;
}

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json().catch(() => ({}))) as CreateNotificationBody;
  const { to, template, data } = body;

  if (
    typeof to !== "string" ||
    typeof template !== "string" ||
    (data !== undefined && (typeof data !== "object" || data === null || Array.isArray(data)))
  ) {
    return NextResponse.json(
      { error: { code: "VALIDATION", message: "to and template are required, data must be an object" } },
      { status: 400 },
    );
  }

  const delivery = await createDelivery(to, template, (data ?? {}) as Record<string, unknown>);
  return NextResponse.json(delivery, { status: 201 });
}
