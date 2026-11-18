export interface AppConfig {
  port: number;
  databaseUrl: string;
  migrationDatabaseUrl: string;
  nodeEnv: string;
  logLevel: string;
  jwtSecret: string | undefined;
  schedulingUrl: string | undefined;
  notifyUrl: string | undefined;
  seedRng: number;
}

const DEFAULT_DATABASE_URL = "postgres://postgres:postgres@localhost:5432/ats";

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const databaseUrl = env.DATABASE_URL ?? DEFAULT_DATABASE_URL;
  return {
    port: Number(env.PORT ?? 3000),
    databaseUrl,
    // Falls back to DATABASE_URL when unset. The two are identical locally and differ on managed Postgres.
    migrationDatabaseUrl: env.MIGRATION_DATABASE_URL ?? databaseUrl,
    nodeEnv: env.NODE_ENV ?? "development",
    logLevel: env.LOG_LEVEL ?? "info",
    jwtSecret: env.JWT_SECRET,
    schedulingUrl: env.SCHEDULING_URL,
    notifyUrl: env.NOTIFY_URL,
    seedRng: Number(env.SEED_RNG ?? 20260819),
  };
}
