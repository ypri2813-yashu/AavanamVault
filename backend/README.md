# Aavanam Spring Boot Backend

Java 17 + Spring Boot 3 REST API for the Aavanam Family Document Vault.

## Run Locally

1. Ensure **Java 17+** and **Maven 3.9+** are installed.
2. Provide Firebase Admin credentials (`GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccount.json` or `FIREBASE_CREDENTIALS_PATH`).
3. Start the Spring Boot backend:

```bash
cd backend
mvn spring-boot:run
```

4. Point the React JS frontend to Spring Boot by setting in the project root `.env`:

```env
VITE_SPRING_API_URL=http://localhost:8080
```
