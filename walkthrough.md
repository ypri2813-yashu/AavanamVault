# Security Summary

**Reviewed Files**:
- `/server.ts`
- `/src/services/vaultStorage.js`
- `/src/services/vaultApi.js`
- `/src/components/UploadDocumentModal.jsx`
- `/backend/src/main/resources/application.properties`
- `/backend/src/main/java/com/aavanam/vault/config/SecurityConfig.java`
- `/backend/src/main/java/com/aavanam/vault/security/RequestShieldFilter.java`
- `/backend/src/main/java/com/aavanam/vault/security/FirebaseAuthFilter.java`
- `/backend/src/main/java/com/aavanam/vault/exception/GlobalExceptionHandler.java`
- `/backend/src/main/java/com/aavanam/vault/repository/VaultDocumentRepository.java`
- `/backend/src/main/java/com/aavanam/vault/service/FamilyVaultService.java`
- `/backend/src/main/java/com/aavanam/vault/controller/VaultDocumentController.java`
- `/backend/src/main/java/com/aavanam/vault/controller/FamilyMemberController.java`
- `/backend/src/main/java/com/aavanam/vault/controller/FamilyProfileController.java`

**Issues Resolved**: 5 resolved across Express server routing, client/server file uploads, query/path validation, and Spring Boot API responses.

### Issues Resolved

| Risk Area | File | Outcome |
| --- | --- | --- |
| Direct access to `.env`, source, rules, and backend config files over Vite dev server | `server.ts`, `application.properties`, `RequestShieldFilter.java` | Resolved — Express shield middleware blocks dotfiles (`/.env`, `/.env.*`, `/.git`), workspace config/source files, `/backend`, and `.properties`/`.yml`/`.sql`/`.key` extensions with HTTP `403`, and Spring Boot disables static resource mapping (`spring.web.resources.add-mappings=false`). |
| Malicious `.php`, double-extension (`.php.jpg`), and polyglot file uploads | `src/services/vaultStorage.js`, `src/services/vaultApi.js`, `src/components/UploadDocumentModal.jsx`, `FamilyVaultService.java`, `VaultDocumentController.java` | Resolved — Client and Spring Boot reject dangerous/double extensions, check exact PDF (`%PDF-`), JPG (`FF D8 FF`), and PNG (`89 50 4E 47`) magic signatures, scan payloads for `<?php`/`<?=`/`<script`, store files on disk using inert `.vaultbin` names, and download files with `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, and `Content-Disposition: attachment`. |
| Query parameter & path ID tampering (wildcards, SQL/XSS markers, numeric/malformed IDs, unexpected params) | `server.ts`, `RequestShieldFilter.java`, `VaultDocumentRepository.java`, `FamilyVaultService.java`, `VaultDocumentController.java`, `FamilyMemberController.java`, `FamilyProfileController.java` | Resolved — Express and Spring Boot reject malformed encodings, traversal (`..`), null bytes, injection markers, and unexpected query keys (`400`), enforce strict `^[a-zA-Z0-9_-]{4,128}$` IDs, validate relations/categories against strict allowlists, and escape SQL `LIKE` wildcards (`\`, `%`, `_`) with `ESCAPE '\\'`. |
| Unauthenticated AI search requests & missing rate limit | `server.ts` | Resolved — `POST /api/ai/search` verifies Firebase RS256 Bearer ID tokens (`aud`, `iss`, `exp`, `email_verified`) and applies a per-IP rate limit (25 requests/minute). |
| Stack trace / error leakage & missing HTTP response hardening headers | `server.ts`, `SecurityConfig.java`, `GlobalExceptionHandler.java`, `application.properties` | Resolved — Disabled `X-Powered-By`, suppressed Spring Boot Whitelabel/stack-trace fields, added centralized `@RestControllerAdvice` JSON error responses, and applied `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and Spring API `frameOptions().deny()`. |

### Safeguards Verified

- **Authentication & Authorization**: Every vault endpoint in Spring Boot (`/api/members/**`, `/api/documents/**`, `/api/family/**`) and Express (`POST /api/ai/search`) requires a verified Firebase ID token with `email_verified: true` and scopes all queries strictly by `user.uid()`.
- **File & Database Integrity**: Firestore security rules (`firestore.rules`) remain deployed and enforce owner-scoped document access and field/size bounds; Spring Boot JPA uses parameterized queries with explicit wildcard escaping.
- **Dependency Audit Note**: Running `bun audit` showed 0 vulnerabilities in runtime packages and 4 moderate advisories solely in transitive build/CLI dev dependencies (`glob` and `minimatch` under `vite-plugin-pwa`, `eslint`, and `@firebase/eslint-plugin-security-rules`).

## PoC Verification

1. **Blocked `.env`, Source, Config, and `.php` Path Probes (`server.ts`)**
   - Ran live HTTP requests against `http://127.0.0.1:3000` after restarting the Express + Vite server:
     - `GET /.env` -> `403` (`{"error":"Access denied."}`) with `X-Content-Type-Options: nosniff`
     - `GET /.env.example` -> `403`
     - `GET /backend/.env` -> `403`
     - `GET /server.ts` -> `403`
     - `GET /package.json` -> `403`
     - `GET /firestore.rules` -> `403`
     - `GET /backend/src/main/resources/application.properties` -> `403`
     - `GET /shell.php` -> `403`
     - `GET /uploads/aadhaar.php.jpg` -> `403`
     - `GET /` -> `200` and `GET /manifest.webmanifest` -> `200` (normal app & PWA assets unaffected)

2. **Query Parameter Tampering Rejection (`server.ts`, `RequestShieldFilter.java`, `FamilyVaultService.java`)**
   - Live HTTP checks against `http://127.0.0.1:3000`:
     - `GET /?q=%27%20OR%20%271%27%3D%271` -> `400` (`{"error":"Invalid query parameter."}`)
     - `GET /?id=../../etc/passwd` -> `400` (`{"error":"Invalid query parameter."}`)
     - `GET /api/health?id=no` -> `400` (`{"error":"Unexpected query parameter."}`)
     - `GET /api/health` -> `200` (`{"status":"ok","service":"aavanam-vault"}`)
   - In Spring Boot, `RequestShieldFilter` restricts URL query parameters exclusively to `?q=` on `/api/documents` and `/api/documents/search` (rejecting unknown parameters such as `?id=no` or `?memberId=1`), while `@Pattern(regexp = "^[a-zA-Z0-9_-]{4,128}$")` rejects numeric or tampered path IDs before reaching the service layer.

3. **Malicious `.php` & Polyglot File Upload Rejection (`src/services/vaultStorage.js`)**
   - Verified `validateSafeDocumentFile` via Bun execution against 7 crafted test payloads:
     - `shell.php` (`application/x-php`, `<?php`) -> rejected (`valid: false`)
     - `aadhaar.php.jpg` (double extension disguised as JPEG) -> rejected (`valid: false`)
     - `photo.jpg` (valid JPEG header followed by `<?php system($_GET[0]); ?>`) -> rejected (`valid: false`)
     - `fake.pdf` (`<html><script>alert(1)</script></html>` renamed to `.pdf`) -> rejected (`valid: false`)
     - Valid `%PDF-1.7`, `FF D8 FF E0`, and `89 50 4E 47 0D 0A 1A 0A` payloads -> accepted (`valid: true`)

4. **Unauthenticated API Request Rejection (`server.ts`)**
   - Live `POST /api/ai/search` without a `Bearer` token returned `401` (`{"error":"Authentication required."}`).
   - Note: `java` and `mvn` are not installed in this preview container, so the Spring Boot source files in `/backend/` were verified by static inspection and alignment against Spring Boot 3.3.5 APIs rather than local Maven execution.
