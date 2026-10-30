# Multi-stage production Dockerfile for Aserona ASP.NET Core Backend
FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Copy global.json and project definitions for optimized caching
COPY global.json ./
COPY backend/src/Aserona.Api/Aserona.Api.csproj backend/src/Aserona.Api/
RUN dotnet restore backend/src/Aserona.Api/Aserona.Api.csproj

# Copy source and publish release artifact
COPY backend/src/Aserona.Api/ backend/src/Aserona.Api/
WORKDIR /src/backend/src/Aserona.Api
RUN dotnet publish -c Release -o /app/publish /p:UseAppHost=false

# Production runtime image
FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app

# Run under standard non-root user for security hardening
USER $APP_UID

COPY --from=build --chown=$APP_UID:$APP_UID /app/publish .

ENV ASPNETCORE_URLS=http://+:5050 \
    DOTNET_EnableDiagnostics=0

EXPOSE 5050

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:5050/health || exit 1

ENTRYPOINT ["dotnet", "Aserona.Api.dll"]
