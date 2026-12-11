import { redirect } from "next/navigation";

// Old deep links keep working: an application now opens in the side panel on the pipeline.
export default async function ApplicationRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/?app=${encodeURIComponent(id)}`);
}
