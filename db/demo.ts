// Optional demo polish: gives the seeded data realistic job titles, descriptions, candidate names, emails
// and resumes, so the TalentTrack screens look like a real company instead of "Job 37" and "Candidate 4560".
//
// Run it after `make seed` with `pnpm seed:demo` (inside the core container: `docker compose exec -T core
// pnpm run seed:demo`). It only rewrites text columns. Ids, stages, dates, notes, interviews and the
// Priya Raman fixture are untouched, and it is not part of `make seed`, so the test fixtures stay as they were.
// It is deterministic: the same seed data always gets the same names.

import { Client } from "pg";
import { loadConfig } from "@cps-template/shared";

const ROLES: { title: string; area: string; skills: string }[] = [
  { title: "Senior Backend Engineer", area: "the platform team", skills: "Node.js, TypeScript, Postgres, queues and API design" },
  { title: "Frontend Engineer", area: "the product team", skills: "React, TypeScript, accessibility and design systems" },
  { title: "Staff Product Designer", area: "the design team", skills: "interaction design, prototyping, research and design systems" },
  { title: "Engineering Manager", area: "the platform team", skills: "hiring, coaching, delivery planning and technical strategy" },
  { title: "Data Analyst", area: "the insights team", skills: "SQL, dashboards, experimentation and clear storytelling" },
  { title: "Site Reliability Engineer", area: "the infrastructure team", skills: "Kubernetes, observability, incident response and Terraform" },
  { title: "Technical Recruiter", area: "the talent team", skills: "sourcing, structured interviews and candidate experience" },
  { title: "Customer Success Manager", area: "the customer team", skills: "onboarding, renewals, escalation handling and empathy" },
  { title: "Product Manager", area: "the growth team", skills: "discovery, roadmapping, metrics and stakeholder alignment" },
  { title: "QA Automation Engineer", area: "the quality team", skills: "Playwright, API testing, CI pipelines and test strategy" },
  { title: "Mobile Engineer (iOS)", area: "the mobile team", skills: "Swift, SwiftUI, performance profiling and release management" },
  { title: "Security Engineer", area: "the trust team", skills: "threat modelling, code review, IAM and incident response" },
  { title: "Machine Learning Engineer", area: "the applied AI team", skills: "Python, model evaluation, feature pipelines and serving" },
  { title: "DevOps Engineer", area: "the infrastructure team", skills: "CI/CD, containers, cloud cost control and automation" },
  { title: "UX Researcher", area: "the design team", skills: "interviews, usability testing, surveys and synthesis" },
  { title: "Finance Associate", area: "the finance team", skills: "reconciliation, forecasting, Excel and month-end close" },
  { title: "Marketing Manager", area: "the marketing team", skills: "campaigns, content, analytics and brand voice" },
  { title: "Sales Development Representative", area: "the sales team", skills: "outbound, discovery calls, CRM hygiene and persistence" },
  { title: "Full Stack Engineer", area: "the product team", skills: "Next.js, Node.js, Postgres and shipping end to end" },
  { title: "Technical Writer", area: "the developer experience team", skills: "API docs, tutorials, information architecture and editing" },
];

const FIRST = [
  "Aarav", "Maya", "Liam", "Sofia", "Noah", "Priyanka", "Ethan", "Isabella", "Kabir", "Zoe", "Mateo", "Ananya",
  "Lucas", "Amara", "Daniel", "Meera", "Oliver", "Fatima", "Rohan", "Chloe", "Arjun", "Hannah", "Samir", "Elena",
  "Vikram", "Grace", "Omar", "Naomi", "Dev", "Lucia", "Tariq", "Ivy", "Kenji", "Leila", "Callum", "Ritu",
  "Joshua", "Yara", "Nikhil", "Freya", "Mohan", "Tessa", "Anika", "Marcus", "Sana", "Felix", "Ishaan", "Clara",
];

const LAST = [
  "Sharma", "Okafor", "Nguyen", "Martinez", "Kapoor", "Johansson", "Haddad", "Fernandez", "Iyer", "Whitfield",
  "Tanaka", "Rossi", "Banerjee", "Kowalski", "Mensah", "Larsen", "Chaudhary", "Dubois", "Reddy", "Hartmann",
  "Silva", "Bhatt", "O'Connor", "Abdullah", "Mehta", "Lindqvist", "Castillo", "Nair", "Petrov", "Gupta",
  "Hughes", "Verma", "Almeida", "Bose", "Kaur", "Moreau", "Singh", "Adeyemi", "Fischer", "Joshi",
];

const YEARS = [2, 3, 4, 5, 6, 7, 8, 10, 12];
const CITIES = ["Pune", "Bengaluru", "London", "Toronto", "Berlin", "Austin", "Singapore", "Lisbon", "Remote"];

function slug(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z]/g, "");
}

async function main(): Promise<void> {
  const client = new Client({ connectionString: loadConfig().databaseUrl });
  await client.connect();
  try {
    await client.query("BEGIN");

    // Jobs: title, description and a plausible headcount, per company in a stable order.
    const jobs = await client.query<{ id: string; company_id: string; rn: number }>(
      `SELECT id, company_id, row_number() OVER (PARTITION BY company_id ORDER BY created_at, id)::int AS rn
       FROM jobs ORDER BY company_id, created_at, id`,
    );
    const companyOffset = new Map<string, number>();
    const jobIds: string[] = [];
    const titles: string[] = [];
    const descriptions: string[] = [];
    for (const job of jobs.rows) {
      if (!companyOffset.has(job.company_id)) {
        companyOffset.set(job.company_id, companyOffset.size * 7);
      }
      const role = ROLES[(job.rn - 1 + (companyOffset.get(job.company_id) ?? 0)) % ROLES.length];
      const round = Math.floor((job.rn - 1) / ROLES.length);
      const city = CITIES[(job.rn * 3 + (companyOffset.get(job.company_id) ?? 0)) % CITIES.length];
      jobIds.push(job.id);
      titles.push(round === 0 ? role.title : `${role.title} (${city})`);
      descriptions.push(
        `Join ${role.area} and help us hire, build and ship with care. You will work closely with ` +
          `people across the company, own your work end to end and grow with the team.\n\n` +
          `What you bring: ${role.skills}. Location: ${city}.`,
      );
    }
    await client.query(
      `UPDATE jobs j SET title = v.title, description = v.description
       FROM unnest($1::uuid[], $2::text[], $3::text[]) AS v(id, title, description) WHERE j.id = v.id`,
      [jobIds, titles, descriptions],
    );

    // Candidates: names, emails and resumes. Priya Raman at Northwind is a seed fixture and stays as it is.
    const candidates = await client.query<{ id: string; rn: number }>(
      `SELECT id, row_number() OVER (ORDER BY created_at, id)::int AS rn
       FROM candidates WHERE name <> 'Priya Raman' ORDER BY created_at, id`,
    );
    const ids: string[] = [];
    const names: string[] = [];
    const emails: string[] = [];
    const resumes: string[] = [];
    const seen = new Set<string>();
    for (const candidate of candidates.rows) {
      const first = FIRST[(candidate.rn * 7) % FIRST.length];
      const last = LAST[(candidate.rn * 11 + Math.floor(candidate.rn / FIRST.length)) % LAST.length];
      let email = `${slug(first)}.${slug(last)}@example.com`;
      if (seen.has(email)) {
        email = `${slug(first)}.${slug(last)}${candidate.rn}@example.com`;
      }
      seen.add(email);
      const role = ROLES[(candidate.rn * 5) % ROLES.length];
      const years = YEARS[candidate.rn % YEARS.length];
      const city = CITIES[(candidate.rn * 2) % CITIES.length];
      ids.push(candidate.id);
      names.push(`${first} ${last}`);
      emails.push(email);
      resumes.push(
        `${first} ${last}, ${role.title.toLowerCase()} based in ${city}.\n\n` +
          `${years} years of experience. Strongest in ${role.skills}. Known for clear communication, ` +
          `steady delivery and leaving projects in better shape than they were found.`,
      );
    }
    for (let start = 0; start < ids.length; start += 500) {
      const end = start + 500;
      await client.query(
        `UPDATE candidates c SET name = v.name, email = v.email, resume_text = v.resume_text
         FROM unnest($1::uuid[], $2::text[], $3::text[], $4::text[]) AS v(id, name, email, resume_text)
         WHERE c.id = v.id`,
        [ids.slice(start, end), names.slice(start, end), emails.slice(start, end), resumes.slice(start, end)],
      );
    }

    await client.query("COMMIT");
    console.log(`Demo polish applied: ${jobIds.length} jobs and ${ids.length} candidates renamed.`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

await main();
