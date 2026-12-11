import { redirect } from "next/navigation";

// Old deep links keep working: a candidate now opens in the side panel on the Candidates page.
export default async function CandidateRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/candidates?c=${encodeURIComponent(id)}`);
}
