# One image for all three services; docker-compose.yml picks each service's
# folder with `working_dir`. Building it once is faster than three images.
FROM node:24-trixie-slim
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
# psql for the database scripts in package.json. A 17 client also talks to a 16 server.
# wget for the compose healthchecks.
RUN apt-get update && apt-get install -y --no-install-recommends postgresql-client wget && rm -rf /var/lib/apt/lists/*
WORKDIR /repo

# Every workspace package.json before the install, so source edits do not
# re-run it. Add a new workspace package here too.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY services/core/package.json services/core/package.json
COPY services/scheduling/package.json services/scheduling/package.json
COPY services/notify/package.json services/notify/package.json
COPY services/web/package.json services/web/package.json

RUN pnpm install --frozen-lockfile

COPY packages/shared packages/shared
COPY services services
COPY src src
COPY db db
COPY migrations migrations

# @cps-template/shared is consumed via its compiled dist/ output (see its
# package.json), not the raw TS source: Turbopack does not perform
# TypeScript's NodeNext .js -> .ts specifier remapping for workspace
# packages, so the referenced-project build has to actually run.
RUN pnpm exec tsc -b packages/shared

CMD ["pnpm", "dev"]
