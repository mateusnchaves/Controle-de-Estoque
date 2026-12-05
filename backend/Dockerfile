# Etapa 1: compila com Maven (os testes rodam no CI, contra MySQL via Testcontainers)
FROM eclipse-temurin:21-jdk AS build
WORKDIR /app
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline
COPY src src
RUN ./mvnw -B -q package -DskipTests

# Etapa 2: só o JRE e o .jar, rodando sem root
FROM eclipse-temurin:21-jre
RUN useradd --create-home estoque
WORKDIR /app
COPY --from=build /app/target/estoque-api-*.jar app.jar
USER estoque
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
