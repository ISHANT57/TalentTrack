// A small vocabulary of skills, each with the spellings it goes by. It lets matching compare a job and a
// resume on named skills, and gives resume analysis a result when no AI provider is configured.
interface Skill {
  name: string;
  aliases: string[];
}

const SKILLS: Skill[] = [
  // Languages and runtimes
  { name: "javascript", aliases: ["javascript", "js", "ecmascript"] },
  { name: "typescript", aliases: ["typescript", "ts"] },
  { name: "python", aliases: ["python"] },
  { name: "java", aliases: ["java"] },
  { name: "golang", aliases: ["golang", "go lang"] },
  { name: "rust", aliases: ["rust"] },
  { name: "c++", aliases: ["c++", "cpp"] },
  { name: "c#", aliases: ["c#", "csharp"] },
  { name: ".net", aliases: [".net", "dotnet", "asp.net"] },
  { name: "ruby", aliases: ["ruby", "ruby on rails", "rails"] },
  { name: "php", aliases: ["php", "laravel"] },
  { name: "kotlin", aliases: ["kotlin"] },
  { name: "swift", aliases: ["swift", "swiftui"] },
  { name: "sql", aliases: ["sql"] },
  { name: "node.js", aliases: ["node.js", "nodejs", "node"] },
  // Web and mobile
  { name: "react", aliases: ["react", "react.js", "reactjs"] },
  { name: "next.js", aliases: ["next.js", "nextjs"] },
  { name: "vue", aliases: ["vue", "vue.js", "vuejs"] },
  { name: "angular", aliases: ["angular"] },
  { name: "html", aliases: ["html", "html5"] },
  { name: "css", aliases: ["css", "css3", "sass", "tailwind"] },
  { name: "accessibility", aliases: ["accessibility", "a11y", "wcag"] },
  { name: "ios", aliases: ["ios"] },
  { name: "android", aliases: ["android"] },
  { name: "graphql", aliases: ["graphql"] },
  { name: "rest apis", aliases: ["rest api", "rest apis", "restful"] },
  { name: "api design", aliases: ["api design", "apis"] },
  // Data and infrastructure
  { name: "postgresql", aliases: ["postgresql", "postgres"] },
  { name: "mysql", aliases: ["mysql"] },
  { name: "mongodb", aliases: ["mongodb", "mongo"] },
  { name: "redis", aliases: ["redis"] },
  { name: "kafka", aliases: ["kafka"] },
  { name: "queues", aliases: ["queues", "message queues", "rabbitmq", "sqs"] },
  { name: "docker", aliases: ["docker", "containers"] },
  { name: "kubernetes", aliases: ["kubernetes", "k8s"] },
  { name: "terraform", aliases: ["terraform", "infrastructure as code"] },
  { name: "aws", aliases: ["aws", "amazon web services"] },
  { name: "gcp", aliases: ["gcp", "google cloud"] },
  { name: "azure", aliases: ["azure"] },
  { name: "linux", aliases: ["linux"] },
  { name: "ci/cd", aliases: ["ci/cd", "ci", "ci pipelines", "continuous integration", "github actions"] },
  { name: "observability", aliases: ["observability", "monitoring", "tracing", "opentelemetry"] },
  { name: "incident response", aliases: ["incident response", "on-call", "on call"] },
  { name: "security", aliases: ["security", "appsec", "application security"] },
  { name: "threat modelling", aliases: ["threat modelling", "threat modeling"] },
  { name: "iam", aliases: ["iam", "identity and access management"] },
  { name: "code review", aliases: ["code review", "code reviews"] },
  // Data science
  { name: "data analysis", aliases: ["data analysis", "analytics", "data analytics"] },
  { name: "dashboards", aliases: ["dashboards", "tableau", "looker", "power bi"] },
  { name: "experimentation", aliases: ["experimentation", "a/b testing", "ab testing"] },
  { name: "machine learning", aliases: ["machine learning", "ml", "deep learning"] },
  { name: "pytorch", aliases: ["pytorch"] },
  { name: "tensorflow", aliases: ["tensorflow"] },
  { name: "pandas", aliases: ["pandas"] },
  { name: "spark", aliases: ["spark", "pyspark"] },
  { name: "excel", aliases: ["excel", "spreadsheets"] },
  // Quality
  { name: "testing", aliases: ["testing", "test automation", "test strategy", "qa"] },
  { name: "playwright", aliases: ["playwright"] },
  { name: "cypress", aliases: ["cypress"] },
  { name: "api testing", aliases: ["api testing"] },
  // Design and product
  { name: "design systems", aliases: ["design systems", "design system"] },
  { name: "interaction design", aliases: ["interaction design", "ux", "ux design"] },
  { name: "prototyping", aliases: ["prototyping", "prototypes"] },
  { name: "user research", aliases: ["user research", "ux research"] },
  { name: "figma", aliases: ["figma"] },
  { name: "product management", aliases: ["product management", "product manager"] },
  { name: "roadmapping", aliases: ["roadmapping", "roadmaps", "roadmap"] },
  { name: "discovery", aliases: ["product discovery", "discovery"] },
  { name: "metrics", aliases: ["metrics", "kpis", "okrs"] },
  { name: "stakeholder management", aliases: ["stakeholder management", "stakeholder alignment", "stakeholders"] },
  { name: "agile", aliases: ["agile", "scrum", "kanban"] },
  // People and business
  { name: "leadership", aliases: ["leadership", "people management", "team lead"] },
  { name: "coaching", aliases: ["coaching", "mentoring", "mentorship"] },
  { name: "hiring", aliases: ["hiring"] },
  { name: "recruiting", aliases: ["recruiting", "recruitment", "talent acquisition"] },
  { name: "sourcing", aliases: ["sourcing"] },
  { name: "structured interviewing", aliases: ["structured interviewing", "structured interviews"] },
  { name: "applicant tracking systems", aliases: ["applicant tracking systems", "applicant tracking system", "ats"] },
  { name: "candidate experience", aliases: ["candidate experience"] },
  { name: "customer success", aliases: ["customer success", "customer support", "onboarding", "renewals"] },
  { name: "sales", aliases: ["sales", "account management"] },
  { name: "marketing", aliases: ["marketing", "seo", "content marketing"] },
  { name: "project management", aliases: ["project management", "delivery planning"] },
  { name: "communication", aliases: ["communication", "storytelling", "presentation"] },
  { name: "finance", aliases: ["finance", "accounting", "budgeting"] },
];

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\/#]/g, "\\$&");
}

// One pattern per skill. A match must not sit inside a longer word, so "java" does not match "javascript",
// "ci" does not match "circle", and "js" does not match the end of "node.js".
const MATCHERS = SKILLS.map((skill) => ({
  name: skill.name,
  pattern: new RegExp(
    `(?<![a-z0-9.])(?:${skill.aliases.map(escapeRegExp).join("|")})(?![a-z0-9+#])`,
    "i",
  ),
}));

// The skills a text mentions, as canonical names, in vocabulary order.
export function extractSkills(text: string): string[] {
  if (text.trim().length === 0) {
    return [];
  }
  return MATCHERS.filter((matcher) => matcher.pattern.test(text)).map((matcher) => matcher.name);
}
