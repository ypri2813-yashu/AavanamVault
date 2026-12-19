# Aavanam Spring Boot Backend

Java 21 + Spring Boot 3 REST API for the Aavanam Family Document Vault, using **keyless Firebase Auth ID token verification** (Google public JWKS — no service-account JSON key required).

## Local Run (Java 21 + Maven)

```bash
cd backend
mvn spring-boot:run
```

By default it runs on `http://localhost:8080` with an embedded H2 database (`./data/aavanam`) and stores uploaded files safely as inert `.vaultbin` files inside `./uploads`.
