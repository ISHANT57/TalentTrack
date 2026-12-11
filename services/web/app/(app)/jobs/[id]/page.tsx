import { redirect } from "next/navigation";

// Old deep links keep working: a job now opens in the side panel on the Jobs page.
export default async function JobRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/jobs?j=${encodeURIComponent(id)}`);
}
