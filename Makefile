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

# pg_dump and psql run inside the db container, so nothing Postgres-related is
# needed on the host and the client always matches the server's major version.
# --clean --if-exists lets restore drop and recreate every object, so it works
# on a damaged database, not only an empty one.
backup:
	@mkdir -p backups
	@file="backups/$$(date -u +%Y%m%dT%H%M%SZ).sql"; \
	if docker compose exec -T db pg_dump -U postgres -d ats --clean --if-exists --no-owner --no-privileges > "$$file.tmp"; then \
		mv "$$file.tmp" "$$file" && echo "$$file"; \
	else \
		rm -f "$$file.tmp"; exit 1; \
	fi

# FILE may be the path printed by make backup or just its file name under backups/.
restore:
	@test -n "$(FILE)" || { echo "usage: make restore FILE=backups/<file>.sql" >&2; exit 1; }
	@f="$(FILE)"; [ -f "$$f" ] || f="backups/$(FILE)"; \
	[ -f "$$f" ] || { echo "restore: $(FILE) not found" >&2; exit 1; }; \
	docker compose exec -T -e PGOPTIONS='-c client_min_messages=warning' db \
		psql -U postgres -d ats -q -o /dev/null -v ON_ERROR_STOP=1 --single-transaction < "$$f"
