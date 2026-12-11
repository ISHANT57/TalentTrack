.PHONY: up down migrate seed test boundaries backup restore

up:
	docker compose up -d --build --wait --wait-timeout 120

down:
	docker compose down -v

# The runner (db/migrate.ts) reads MIGRATION_DATABASE_URL, falling back to
# DATABASE_URL when unset.
migrate:
	docker compose exec -T core pnpm run migrate

seed:
	docker compose exec -T core pnpm run seed

test:
	pnpm test

boundaries:
	pnpm exec depcruise --config .dependency-cruiser.js src

# Both run pg_dump / psql inside the db container (see db/backup.ts and db/restore.ts),
# and the same scripts run without make as `pnpm backup` and `pnpm restore <file>`.
backup:
	@node db/backup.ts

# FILE may be the path printed by make backup or just its file name under backups/.
restore:
	@test -n "$(FILE)" || { echo "usage: make restore FILE=backups/<file>.sql" >&2; exit 1; }
	@node db/restore.ts "$(FILE)"
