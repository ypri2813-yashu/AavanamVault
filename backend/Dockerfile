# Multi-stage Java 21 Docker build optimized for Render's Free Web Service (512 MB RAM)
FROM maven:3.9.9-eclipse-temurin-21-alpine AS builder
WORKDIR /app

COPY pom.xml .
RUN mvn -B dependency:go-offline

COPY src ./src
RUN mvn -B clean package -DskipTests

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN addgroup -S aavanam && adduser -S aavanam -G aavanam
COPY --from=builder /app/target/*.jar /app/app.jar
RUN chown aavanam:aavanam /app/app.jar

USER aavanam
EXPOSE 8080

ENTRYPOINT ["sh", "-c", "exec java -XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -Dserver.port=${PORT:-8080} -jar /app/app.jar"]
