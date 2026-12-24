FROM eclipse-temurin:21-jre-alpine
ARG MODULE
COPY ${MODULE}/target/*.jar /app.jar
USER 10001
ENTRYPOINT ["java","-XX:ActiveProcessorCount=2","-Xmx192m","-Xss512k","-jar","/app.jar"]
