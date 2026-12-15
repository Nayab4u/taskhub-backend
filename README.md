# TaskHub Backend

Node.js/Express API with PostgreSQL. The API implements task creation, listing, completion and deletion.

## Run locally with Docker

1. Install Docker Desktop and start it.
2. Copy `.env.example` to `.env`.
3. Change `DB_PASSWORD` in `.env` to a strong local password.
4. Run:

```bash
docker compose up --build -d
```

5. Test `http://localhost:3000/api/health`.

The PostgreSQL data is stored in the named Docker volume `postgres_data`, so it survives container restarts and container replacement. Do not delete the volume when testing persistence.

## API endpoints

- `GET /api/health`
- `GET /api/tasks`
- `POST /api/tasks` with JSON `{ "title": "Example task" }`
- `PATCH /api/tasks/:id` with JSON `{ "completed": true }`
- `DELETE /api/tasks/:id`

## Environment variables

`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `PORT`, and `ALLOWED_ORIGINS`.

`ALLOWED_ORIGINS` is a comma-separated list of exact frontend origins. Do not use `*`.

## Security note

The sample Compose file publishes the database only on the Docker network; it does not publish PostgreSQL port 5432 to the host. In Azure, allow TCP 5432 only from the app subnet and do not assign the database VM a public IP.
