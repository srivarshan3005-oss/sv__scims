# Optional container build (Docker is NOT required on Windows; native PostgreSQL + run.ps1 is the primary route).
FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
COPY src ./src
RUN mvn -B clean package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd --system --create-home scims
COPY --from=build /app/target/*.jar app.jar
USER scims
ENV PORT=8080
EXPOSE 8080
ENTRYPOINT ["java","-jar","app.jar"]
