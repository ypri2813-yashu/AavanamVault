# Aavanam Spring Boot Backend

Java 21 + Spring Boot 3 REST API for the Aavanam Family Document Vault, backed by **Supabase PostgreSQL**, **Supabase Auth (JWT)**, and **Supabase Private Storage**.

## Architecture

- `controller/` — REST endpoints (`/api/health`, `/api/family/*`, `/api/members/*`, `/api/documents/*`)
- `service/` — `FamilyVaultService` & `SupabaseStorageService` (magic-byte + script-payload verification, private bucket uploads, short-lived signed URLs)
- `repository/` — Spring Data JPA repositories with parameterized JPQL search
- `security/` — `RequestShieldFilter` & `SupabaseAuthFilter` (HS256 + ES256/RS256 JWKS verification)

## Local Run (Java 21 + Maven)

1. Copy environment template and fill in your Supabase credentials:
   ```bash
   cp .env.example .env
   ```
2. Run the SQL migration in `/supabase/migrations/001_initial_schema.sql` inside your Supabase SQL Editor.
3. Start the server:
   ```bash
   export $(grep -v '^#' .env | xargs)
   mvn spring-boot:run
   ```

## Render Deployment

See `/DEPLOYMENT.md` for step-by-step instructions to deploy this `backend/Dockerfile` to Render's Free Web Service.
