FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

# Copy solution and project files
COPY global.json ./
COPY backend/src/Aserona.Api/Aserona.Api.csproj backend/src/Aserona.Api/
RUN dotnet restore backend/src/Aserona.Api/Aserona.Api.csproj

# Copy source code and publish
COPY backend/src/Aserona.Api/ backend/src/Aserona.Api/
WORKDIR /src/backend/src/Aserona.Api
RUN dotnet publish -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
ENV ASPNETCORE_URLS=http://+:5050
EXPOSE 5050
ENTRYPOINT ["dotnet", "Aserona.Api.dll"]
