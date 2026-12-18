# Aavanam — Free Third-Party Deployment Guide (Expo + Render + Supabase)

This guide deploys **Aavanam — Family Document Vault** with **zero Google Cloud billing**, using:
- **Mobile Frontend**: React Native + Expo (`/mobile/`) → **Expo Go** (dev) & **EAS Build** (`.apk`, no Android Studio needed)
- **Backend API**: Java 21 Spring Boot (`/backend/`) → **Render Free Web Service** (Docker)
- **Database & Private File Storage**: **Supabase** (PostgreSQL + RLS + Private `vault-documents` Bucket + Auth)
- **Source Control**: **GitHub**

---

## 1. Updated Project Folder Structure

```text
.
├── .env.example
├── .gitignore
├── render.yaml
├── DEPLOYMENT.md
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql      # PostgreSQL tables, indexes, RLS policies & private bucket
├── backend/
│   ├── .env.example                    # Backend env placeholders (Supabase DB + JWT + Service Role)
│   ├── .dockerignore
│   ├── Dockerfile                      # Multi-stage Java 21 + Maven build for Render
│   ├── pom.xml                         # Java 21, PostgreSQL, Spring Security OAuth2 Resource Server
│   └── src/main/
│       ├── resources/
│       │   ├── application.properties  # Uses ${PORT:8080}, env-driven CORS & Supabase config
│       │   └── db/migration/V1__init_schema.sql
│       └── java/com/aavanam/vault/
│           ├── config/                 # SecurityConfig, SupabaseProperties
│           ├── controller/             # FamilyProfileController, FamilyMemberController, VaultDocumentController
│           ├── dto/                    # Requests, SampleSeedResponse, SignedUrlResponse
│           ├── exception/              # GlobalExceptionHandler
│           ├── model/                  # FamilyAccount, FamilyMember, VaultDocument
│           ├── repository/             # Spring Data JPA + parameterized JPQL search
│           ├── security/               # RequestShieldFilter, SupabaseAuthFilter
│           └── service/                # FamilyVaultService, SupabaseStorageService
└── mobile/
    ├── .env.example                    # Public Expo env placeholders (Supabase anon key + Render URL)
    ├── App.js                          # Main Expo app with 4-tab navigation & auth state
    ├── app.json                        # Expo Android & Expo Go configuration
    ├── babel.config.js
    ├── eas.json                        # EAS Build APK profiles (no Android Studio required)
    ├── package.json
    ├── assets/                         # App & adaptive icons
    └── src/
        ├── constants/aavanam.js        # Categories, relations, limits, file validation
        ├── lib/supabase.js             # Chunked SecureStore Supabase Auth client
        ├── services/vaultApi.js        # Authenticated REST calls to Render Spring Boot API
        ├── screens/                    # AuthScreen, HomeScreen, FamilyScreen, DocumentsScreen, AccountScreen
        └── components/                 # AddMemberModal, UploadDocumentModal, DocumentViewerModal
```

---

## 2. Supabase Setup (PostgreSQL + Auth + Private Storage)

1. Create a free account and project at **supabase.com** (no credit card required for the Free plan).
2. Open **SQL Editor** → paste and run `/supabase/migrations/001_initial_schema.sql`.
   - This creates `family_accounts`, `family_members`, `vault_documents`, enables **Row Level Security (RLS)** on every table, and creates the **private** `vault-documents` bucket (`public = false`).
3. Collect your credentials from **Project Settings → API** and **Project Settings → Database → Connect**:
   - `SUPABASE_URL`: Project URL (`https://<ref>.supabase.co`)
   - `SUPABASE_ANON_KEY`: `anon` / `public` key (safe for `mobile/.env`)
   - `SUPABASE_SERVICE_ROLE_KEY`: `service_role` secret key (**backend Render env ONLY — never put in `mobile/` or Git**)
   - `SUPABASE_JWT_SECRET`: JWT Secret under Project Settings → API (for HS256 projects; ES256/RS256 JWKS is also verified automatically)
   - `SPRING_DATASOURCE_URL`: Click **Connect → Transaction pooler (or Session pooler)** and convert to JDBC:
     `jdbc:postgresql://aws-0-<region>.pooler.supabase.com:6543/postgres?sslmode=require&prepareThreshold=0`
   - `SPRING_DATASOURCE_USERNAME`: `postgres.<project-ref>`
   - `SPRING_DATASOURCE_PASSWORD`: Your Supabase DB password
4. Optional Google Sign-In on mobile: in **Authentication → Providers → Google**, enable Google and add your redirect URL `aavanam://auth/callback` under **Authentication → URL Configuration → Redirect URLs**. Email + password works immediately without extra setup.

### Supabase Free-Tier Limits
- **500 MB** PostgreSQL database, **1 GB** file storage, **50,000** monthly active users.
- Free projects **pause after 7 days of inactivity** (you can unpause in one click in the Supabase dashboard). Quotas and policies are subject to Supabase's current plan terms.

---

## 3. GitHub Setup

1. Verify no `.env`, `.keystore`, `.jks`, or credential files are tracked:
   ```bash
   git status
   ```
   `.gitignore` excludes all `.env*` files (while keeping `*.example`), private keys, `backend/target/`, and `mobile/.expo/`.
2. Initialize and push to GitHub:
   ```bash
   git init
   git add .
   git commit -m "Configure Aavanam for Expo, Render Spring Boot, and Supabase"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

---

## 4. Render Deployment Instructions (Spring Boot Backend)

1. Sign in at **render.com** with your GitHub account.
2. Click **New + → Web Service** (or **New + → Blueprint** to use `/render.yaml`).
3. Connect your GitHub repository and set:
   - **Root Directory**: `backend`
   - **Runtime**: `Docker` (uses `backend/Dockerfile` with Java 21)
   - **Instance Type**: **Free**
   - **Health Check Path**: `/api/health`
4. Add **Environment Variables** in Render (never commit these to GitHub):
   - `SPRING_DATASOURCE_URL` = `jdbc:postgresql://aws-0-<region>.pooler.supabase.com:6543/postgres?sslmode=require&prepareThreshold=0`
   - `SPRING_DATASOURCE_USERNAME` = `postgres.<project-ref>`
   - `SPRING_DATASOURCE_PASSWORD` = `<your-db-password>`
   - `SUPABASE_URL` = `https://<project-ref>.supabase.co`
   - `SUPABASE_JWT_SECRET` = `<your-supabase-jwt-secret>`
   - `SUPABASE_SERVICE_ROLE_KEY` = `<your-supabase-service-role-key>`
   - `SUPABASE_STORAGE_BUCKET` = `vault-documents`
   - `SUPABASE_SIGNED_URL_TTL_SECONDS` = `120`
   - `JPA_DDL_AUTO` = `validate`
   - `AAVANAM_CORS_ORIGINS` = `""` (leave empty for mobile-only, or comma-separated HTTPS origins if you connect a web client)
5. Deploy and verify `https://<your-service>.onrender.com/api/health` returns `{"status":"ok","service":"aavanam-spring-boot"}`.

### Render Free-Tier Limits
- **512 MB RAM** and **0.1 CPU** (the `Dockerfile` caps JVM heap at `75%` RAM to fit cleanly).
- Free Web Services **spin down after ~15 minutes of inactivity** and take ~30–60 seconds to wake up on the next request.
- Free plan includes a monthly compute hour allowance (subject to Render's current Free plan terms).

---

## 5. Expo Go & Android APK Build Instructions (No Android Studio Required)

### A. Run Locally in Expo Go
```bash
cd mobile
cp .env.example .env
# Edit mobile/.env with your EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY,
# and EXPO_PUBLIC_API_BASE_URL=https://<your-service>.onrender.com
npm install
npx expo start
```
Open **Expo Go** on your Android phone and scan the QR code.

### B. Build an Installable Android `.apk` via EAS Cloud Build
1. Create a free Expo account at **expo.dev**.
2. Install EAS CLI and log in:
   ```bash
   npm install -g eas-cli
   eas login
   ```
3. Set your environment variables for the cloud build (`mobile/.env` is ignored by Git; register them as EAS environment variables or keep them in `eas env:create`):
   ```bash
   cd mobile
   eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value "https://<project-ref>.supabase.co" --scope project --environment preview
   eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "<your-anon-key>" --scope project --environment preview
   eas env:create --name EXPO_PUBLIC_API_BASE_URL --value "https://<your-service>.onrender.com" --scope project --environment preview
   ```
4. Initialize project ID and trigger the cloud APK build (EAS generates an Android keystore for you in the cloud — **no Android Studio required**):
   ```bash
   eas init
   eas build --platform android --profile preview
   ```
5. When finished, Expo gives you a download link / QR code for the signed `.apk` you can install directly on Android devices.

### Expo EAS Free-Tier Limits
- Free Expo plans include a **monthly quota of Android cloud builds** and shared build queues (wait times depend on queue demand; current limits are published on Expo's pricing page).

---

## 6. Security Verification Checklist

- [ ] **No secrets in Git**: Confirm `.env`, `backend/.env`, `mobile/.env`, and keystores are listed in `.gitignore` and absent from `git status`.
- [ ] **Service-role key isolation**: `SUPABASE_SERVICE_ROLE_KEY` exists **only** in Render backend environment variables — never in `mobile/.env` (`EXPO_PUBLIC_*`).
- [ ] **Private Storage Bucket**: `vault-documents` has `public = false` in Supabase Storage; direct unauthenticated object URLs return `400`/`404` unauthorized.
- [ ] **Signed URL Ownership Check**: `GET /api/documents/{id}/signed-url` verifies `doc.ownerId == authenticated JWT sub` before generating a 120-second signed URL.
- [ ] **File Upload Shield**: `FamilyVaultService` rejects double/dangerous extensions (`.php`, `.jsp`, `.html`, `.svg`), embedded `<script`/`<?php` payloads, files > 15 MB, and mismatched magic bytes.
- [ ] **Row Level Security Enabled**: All three PostgreSQL tables (`family_accounts`, `family_members`, `vault_documents`) have RLS enabled restricting access to `auth.uid()::text`.
- [ ] **Production CORS**: `AAVANAM_CORS_ORIGINS` contains no wildcard `*` and no hardcoded `localhost` in production defaults.
