using Microsoft.AspNetCore.RateLimiting;
using System.Text;
using System.Text.Json.Serialization;
using Aserona.Api.Common;
using Aserona.Api.Data;
using Aserona.Api.Features.Auth.Services;
using Aserona.Api.Features.Demand.Services;
using Aserona.Api.Features.Demand.Validators;
using Aserona.Api.Features.Inventory.Services;
using Aserona.Api.Features.Procurement.Services;
using Aserona.Api.Features.Redistribution.Services;
using Aserona.Api.Features.Validation.Services;
using Aserona.Api.Features.Workflow.Services;
using Aserona.Api.Infrastructure.AI;
using Aserona.Api.Infrastructure.Persistence;
using Aserona.Api.Infrastructure.Persistence.Identity;
using Aserona.Api.Infrastructure.Persistence.Seed;
using Aserona.Api.Middleware;
using Aserona.Api.Security;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;

// ============================================================
// Load backend/.env for local development.
// ============================================================
static void LoadDotEnv()
{
    var dir = new DirectoryInfo(AppContext.BaseDirectory);
    while (dir is not null)
    {
        var rootCandidate = Path.Combine(dir.FullName, ".env");
        var backendCandidate = Path.Combine(dir.FullName, "backend", ".env");
        var candidate = File.Exists(rootCandidate) ? rootCandidate : (File.Exists(backendCandidate) ? backendCandidate : null);
        if (candidate is not null)
        {
            foreach (var line in File.ReadAllLines(candidate))
            {
                var trimmed = line.Trim();
                if (string.IsNullOrEmpty(trimmed) || trimmed.StartsWith('#'))
                    continue;
                var idx = trimmed.IndexOf('=');
                if (idx < 1)
                    continue;
                var key = trimmed[..idx].Trim();
                var value = trimmed[(idx + 1)..].Trim();
                if (Environment.GetEnvironmentVariable(key) is null)
                    Environment.SetEnvironmentVariable(key, value);
            }
            break;
        }
        dir = dir.Parent;
    }
}

LoadDotEnv();

var builder = WebApplication.CreateBuilder(args);

// Controllers with JSON formatting
builder.Services
    .AddControllers()
    .AddJsonOptions(options =>
    {
        options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter());
        options.JsonSerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
        options.JsonSerializerOptions.PropertyNamingPolicy = System.Text.Json.JsonNamingPolicy.CamelCase;
    })
    .ConfigureApiBehaviorOptions(options =>
    {
        var defaultInvalidModelStateResponseFactory = options.InvalidModelStateResponseFactory;

        options.InvalidModelStateResponseFactory = context =>
        {
            context.ActionDescriptor.RouteValues.TryGetValue("controller", out var controller);

            if (controller is not ("Medicines" or "Inventory" or "MedicineBatches"))
            {
                return defaultInvalidModelStateResponseFactory(context);
            }

            var message =
                context.ModelState.Keys.Any(key =>
                    key.Contains("minimumStockLevel", StringComparison.OrdinalIgnoreCase))
                    ? "Minimum stock must be a non-negative whole number."
                    : context.ModelState.Keys.Any(key =>
                        key.Contains("batchNumber", StringComparison.OrdinalIgnoreCase))
                        ? "Batch number must follow the format BATCH-###, for example BATCH-001."
                        : "The request contains an invalid value.";

            return new BadRequestObjectResult(new ErrorResponse
            {
                Error = new ErrorDetail
                {
                    Code = "INVALID_REQUEST",
                    Message = message,
                    TraceId = context.HttpContext.TraceIdentifier
                }
            });
        };
    });

builder.Services.AddMemoryCache();

// Database Context
builder.Services.AddDbContext<AseronaDbContext>(options =>
{
    if (builder.Environment.IsEnvironment("Testing") ||
        builder.Configuration.GetValue<bool>("UseInMemoryDatabase"))
    {
        options.UseInMemoryDatabase("aserona-tests");
    }
    else
    {
        options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection"));
    }
});

// Identity
builder.Services
    .AddIdentityCore<ApplicationUser>()
    .AddRoles<IdentityRole<Guid>>()
    .AddEntityFrameworkStores<AseronaDbContext>()
    .AddSignInManager();

// JWT Configuration
var jwtConfiguration =
    builder.Configuration
        .GetSection(JwtConfiguration.SectionName)
        .Get<JwtConfiguration>() ?? new JwtConfiguration();

if (builder.Configuration["JWT_ISSUER"] is { Length: > 0 } envIssuer)
{
    jwtConfiguration.Issuer = envIssuer;
}

if (builder.Configuration["JWT_AUDIENCE"] is { Length: > 0 } envAudience)
{
    jwtConfiguration.Audience = envAudience;
}

if (builder.Configuration["JWT_SIGNING_KEY"] is { Length: > 0 } envSigningKey)
{
    jwtConfiguration.SigningKey = envSigningKey;
}

if (builder.Configuration["JWT_ACCESS_TOKEN_EXPIRATION_MINUTES"] is { Length: > 0 } envAccess &&
    int.TryParse(envAccess, out var parsedAccessMins) && parsedAccessMins > 0)
{
    jwtConfiguration.AccessTokenExpirationMinutes = parsedAccessMins;
}

if (builder.Configuration["JWT_REFRESH_TOKEN_EXPIRATION_DAYS"] is { Length: > 0 } envRefresh &&
    int.TryParse(envRefresh, out var parsedRefreshDays) && parsedRefreshDays > 0)
{
    jwtConfiguration.RefreshTokenExpirationDays = parsedRefreshDays;
}

if (string.IsNullOrWhiteSpace(jwtConfiguration.Issuer))
{
    jwtConfiguration.Issuer = "Aserona.Api";
}

if (string.IsNullOrWhiteSpace(jwtConfiguration.Audience))
{
    jwtConfiguration.Audience = "Aserona.Client";
}

if (string.IsNullOrWhiteSpace(jwtConfiguration.SigningKey) || jwtConfiguration.SigningKey.Length < 32)
{
    jwtConfiguration.SigningKey = "AseronaSecretKeyForAuthenticationAndJwtTokenGeneration12345!";
}

builder.Services.AddSingleton(jwtConfiguration);

// Auth & Security Services
builder.Services.AddScoped<JwtTokenService>();
builder.Services.AddScoped<AuthService>();
builder.Services.AddScoped<RefreshTokenService>();
builder.Services.AddScoped<Aserona.Api.Features.Auth.Services.ISecretsManagerService, Aserona.Api.Features.Auth.Services.SecretsManagerService>();
builder.Services.AddScoped<Aserona.Api.Features.Auth.Services.IMfaService, Aserona.Api.Features.Auth.Services.MfaService>();
builder.Services.AddScoped<Aserona.Api.Features.Auth.Services.ISessionManagementService, Aserona.Api.Features.Auth.Services.SessionManagementService>();
builder.Services.AddScoped<Aserona.Api.Features.Auth.Services.ISsoService, Aserona.Api.Features.Auth.Services.SsoService>();
builder.Services.AddScoped<Aserona.Api.Features.Auth.Services.IScimService, Aserona.Api.Features.Auth.Services.ScimService>();
builder.Services.AddScoped<SupplierService>();
builder.Services.AddScoped<ProcurementService>();
builder.Services.AddScoped<Aserona.Api.Features.Procurement.Services.IAsnVerificationService, Aserona.Api.Features.Procurement.Services.AsnVerificationService>();
builder.Services.AddScoped<DeliveryService>();
builder.Services.AddScoped<CurrentUserService>();
builder.Services.AddScoped<ITenantContext>(sp => sp.GetRequiredService<CurrentUserService>());
builder.Services.AddScoped<FacilityAuthorizationService>();
builder.Services.AddScoped<PolicyValidationService>();
builder.Services.AddHttpContextAccessor();

builder.Services
    .AddAuthentication(options =>
    {
        options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
        options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
    })
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtConfiguration.Issuer,
            ValidateAudience = true,
            ValidAudience = jwtConfiguration.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtConfiguration.SigningKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.Zero
        };

        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                var accessToken = context.Request.Query["access_token"];
                var path = context.HttpContext.Request.Path;
                if (!string.IsNullOrEmpty(accessToken) && path.StartsWithSegments("/hubs"))
                {
                    context.Token = accessToken;
                }
                return Task.CompletedTask;
            }
        };
    });

builder.Services.AddAuthorization(options =>
{
    // 1. Core Role-Based Policies
    options.AddPolicy(Aserona.Api.Security.AuthorizationPolicies.RequireAdministrator, policy =>
        policy.RequireAssertion(ctx => ctx.User.IsInRole(Constants.Roles.Admin) || ctx.User.IsInRole("Administrator")));

    options.AddPolicy(Aserona.Api.Security.AuthorizationPolicies.RequireFacilityManager, policy =>
        policy.RequireAssertion(ctx => ctx.User.IsInRole(Constants.Roles.FacilityManager) || ctx.User.IsInRole("FacilityManager")));

    options.AddPolicy(Aserona.Api.Security.AuthorizationPolicies.RequirePharmacist, policy =>
        policy.RequireAssertion(ctx => ctx.User.IsInRole(Constants.Roles.StoreOfficer) || ctx.User.IsInRole("StoreOfficer") || ctx.User.IsInRole("OperationalStaff")));

    options.AddPolicy(Aserona.Api.Security.AuthorizationPolicies.RequireProcurementManager, policy =>
        policy.RequireAssertion(ctx => ctx.User.IsInRole(Constants.Roles.SupplierOfficer) || ctx.User.IsInRole("SupplierOfficer")));

    // 2. Add Medicine & Expiry Management: Strictly Administrator and Store Officer. Facility Manager and Supplier Officer cannot.
    options.AddPolicy("AddMedicineAndExpiryAccess", policy =>
        policy.RequireAssertion(ctx =>
        {
            if (ctx.User.Identity?.IsAuthenticated != true) return false;
            return ctx.User.IsInRole(Constants.Roles.Admin) ||
                   ctx.User.IsInRole("Administrator") ||
                   ctx.User.IsInRole(Constants.Roles.StoreOfficer) ||
                   ctx.User.IsInRole("StoreOfficer") ||
                   ctx.User.IsInRole("OperationalStaff") ||
                   ctx.User.IsInRole("StoreOperator");
        }));

    // 3. Facility Inventory Access: Administrator, Facility Manager, Store Officer. Supplier Officer cannot.
    options.AddPolicy("FacilityInventoryAccess", policy =>
        policy.RequireAssertion(ctx =>
        {
            if (ctx.User.Identity?.IsAuthenticated != true) return false;
            if (ctx.User.FindFirst("tenant_type")?.Value == "Supplier") return false;
            return ctx.User.IsInRole(Constants.Roles.Admin) ||
                   ctx.User.IsInRole("Administrator") ||
                   ctx.User.IsInRole(Constants.Roles.FacilityManager) ||
                   ctx.User.IsInRole("FacilityManager") ||
                   ctx.User.IsInRole(Constants.Roles.StoreOfficer) ||
                   ctx.User.IsInRole("OperationalStaff") ||
                   ctx.User.IsInRole("StoreOfficer") ||
                   ctx.User.IsInRole("StoreOperator");
        }));

    // 4. Procurement & Transfer Approvals: Administrator and Facility Manager within assigned authority. Store & Supplier Officers cannot approve.
    options.AddPolicy("ProcurementApprovalAccess", policy =>
        policy.RequireAssertion(ctx =>
        {
            if (ctx.User.Identity?.IsAuthenticated != true) return false;
            return ctx.User.IsInRole(Constants.Roles.Admin) ||
                   ctx.User.IsInRole("Administrator") ||
                   ctx.User.IsInRole(Constants.Roles.FacilityManager) ||
                   ctx.User.IsInRole("FacilityManager");
        }));

    // 5. User & System Administration: Strictly restricted to Administrator
    options.AddPolicy("UserAdministrationAccess", policy =>
        policy.RequireAssertion(ctx =>
        {
            if (ctx.User.Identity?.IsAuthenticated != true) return false;
            return ctx.User.IsInRole(Constants.Roles.Admin) ||
                   ctx.User.IsInRole("Administrator");
        }));

    // 6. Supplier Portal Access: Strictly restricted to Supplier Officers and Administrators
    options.AddPolicy("SupplierPortalAccess", policy =>
        policy.RequireAssertion(ctx =>
        {
            if (ctx.User.Identity?.IsAuthenticated != true) return false;
            return ctx.User.IsInRole(Constants.Roles.Admin) ||
                   ctx.User.IsInRole("Administrator") ||
                   ctx.User.IsInRole("SupplierOfficer") ||
                   ctx.User.IsInRole("SUPPLIER_OFFICER") ||
                   ctx.User.FindFirst("tenant_type")?.Value == "Supplier";
        }));
});

// SignalR
builder.Services.AddSignalR(options =>
{
    options.EnableDetailedErrors = true;
    options.KeepAliveInterval = TimeSpan.FromSeconds(15);
    options.ClientTimeoutInterval = TimeSpan.FromSeconds(30);
});

// Inventory Vertical Slice
builder.Services.AddScoped<InventoryService>();
builder.Services.AddScoped<BatchService>();
builder.Services.AddScoped<StockTransactionService>();
builder.Services.AddScoped<MedicineService>();
builder.Services.AddScoped<Aserona.Api.Features.Inventory.Services.IExpiryRescueService, Aserona.Api.Features.Inventory.Services.ExpiryRescueService>();
builder.Services.AddScoped<Aserona.Api.Features.Inventory.Services.IColdChainService, Aserona.Api.Features.Inventory.Services.ColdChainService>();
builder.Services.AddScoped<Aserona.Api.Features.Reporting.Services.ReportingService>();

// Traceability & Serialization Slice (Phase 09)
builder.Services.AddScoped<Aserona.Api.Features.Traceability.Services.ITraceabilityService, Aserona.Api.Features.Traceability.Services.TraceabilityService>();
builder.Services.AddScoped<Aserona.Api.Features.Traceability.Epcis.Services.IEpcisEventService, Aserona.Api.Features.Traceability.Epcis.Services.EpcisEventService>();
builder.Services.AddScoped<Aserona.Api.Features.Compliance.Audit.IAuditIntegrityService, Aserona.Api.Features.Compliance.Audit.AuditIntegrityService>();
builder.Services.AddScoped<Aserona.Api.Features.Compliance.DualApproval.IDualApprovalService, Aserona.Api.Features.Compliance.DualApproval.DualApprovalService>();
builder.Services.AddScoped<Aserona.Api.Features.Interoperability.Edi.Services.IEdiGatewayService, Aserona.Api.Features.Interoperability.Edi.Services.EdiGatewayService>();
builder.Services.AddScoped<Aserona.Api.Features.Interoperability.Edi.Services.IAs2TransportService, Aserona.Api.Features.Interoperability.Edi.Services.As2TransportService>();
builder.Services.AddScoped<Aserona.Api.Features.Interoperability.Fhir.Services.IFhirMappingService, Aserona.Api.Features.Interoperability.Fhir.Services.FhirMappingService>();
builder.Services.AddScoped<Aserona.Api.Features.Compliance.Governance.Services.ICompliancePolicyService, Aserona.Api.Features.Compliance.Governance.Services.CompliancePolicyService>();

// Package 09: Enterprise Supply Intelligence Business Workflows & KPI Engine
builder.Services.AddScoped<Aserona.Api.Features.SupplyIntelligence.Services.ISupplyIntelligenceWorkflowService, Aserona.Api.Features.SupplyIntelligence.Services.SupplyIntelligenceWorkflowService>();
builder.Services.AddScoped<Aserona.Api.Features.SupplyIntelligence.Services.ISupplyKpiService, Aserona.Api.Features.SupplyIntelligence.Services.SupplyKpiService>();

// Demand & Shortage Vertical Slice
builder.Services.AddScoped<ConsumptionService>();
builder.Services.AddScoped<ForecastService>();
builder.Services.AddScoped<ShortageService>();
builder.Services.AddScoped<Aserona.Api.Features.Demand.Services.ISafetyStockService, Aserona.Api.Features.Demand.Services.SafetyStockService>();
builder.Services.AddScoped<ShortageEvaluationService>();
builder.Services.AddScoped<DemandValidator>();
builder.Services.AddSingleton<IForecastCalibrationStore, InMemoryForecastCalibrationStore>();
builder.Services.AddScoped<ForecastCalibrationService>();
builder.Services.AddHostedService<ForecastCalibrationBackgroundService>();
builder.Services.AddScoped<Aserona.Api.Features.Notifications.Services.INotificationService, Aserona.Api.Features.Notifications.Services.NotificationService>();
builder.Services.AddScoped<Aserona.Api.Common.Audit.IAuditService, Aserona.Api.Common.Audit.AuditService>();
builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<Aserona.Api.Security.CurrentUserService>();
builder.Services.AddScoped<Aserona.Api.Security.FacilityAuthorizationService>();
builder.Services.AddScoped<Aserona.Api.Features.Validation.Services.PolicyValidationService>();
builder.Services.AddScoped<Aserona.Api.Features.Procurement.Services.SupplierService>();
builder.Services.AddScoped<Aserona.Api.Features.Procurement.Services.ProcurementService>();
builder.Services.AddScoped<Aserona.Api.Features.Procurement.Services.DeliveryService>();
builder.Services.AddScoped<Aserona.Api.Features.Procurement.Services.IDeliveryService, Aserona.Api.Features.Procurement.Services.DeliveryService>();
builder.Services.AddScoped<Aserona.Api.Features.Subscriptions.Services.IEntitlementGateService, Aserona.Api.Features.Subscriptions.Services.EntitlementGateService>();


// AI & External HttpClients
builder.Services.Configure<AgentServiceOptions>(builder.Configuration.GetSection(AgentServiceOptions.SectionName));
builder.Services.AddHttpClient<AgentServiceClient>((serviceProvider, client) =>
{
    var agentOptions = serviceProvider.GetRequiredService<IOptions<AgentServiceOptions>>().Value;
    if (Uri.TryCreate(agentOptions.BaseUrl, UriKind.Absolute, out var agentBaseAddress))
    {
        client.BaseAddress = agentBaseAddress;
    }
    client.Timeout = TimeSpan.FromSeconds(agentOptions.TimeoutSeconds > 0 ? agentOptions.TimeoutSeconds : 30);
});

builder.Services.AddHttpClient<IRoutingService, RoutingService>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(8);
});

builder.Services.AddHttpClient<IAgentGateway, AgentGateway>(client =>
{
    client.Timeout = TimeSpan.FromSeconds(10);
});

// Redistribution & Workflow Services
builder.Services.AddSingleton<Aserona.Api.Features.Redistribution.Validators.TransferValidator>();
builder.Services.AddScoped<Aserona.Api.Features.Redistribution.Services.ITransferNotificationService, Aserona.Api.Features.Redistribution.Services.TransferNotificationService>();
builder.Services.AddScoped<Aserona.Api.Features.Redistribution.Services.ICandidateFacilityService, Aserona.Api.Features.Redistribution.Services.CandidateFacilityService>();
builder.Services.AddScoped<Aserona.Api.Features.Redistribution.Services.ITransferService, Aserona.Api.Features.Redistribution.Services.TransferService>();
builder.Services.AddScoped<Aserona.Api.Features.Redistribution.Services.IMultiStopRouteService, Aserona.Api.Features.Redistribution.Services.MultiStopRouteService>();
builder.Services.AddScoped<Aserona.Api.Features.Workflow.Services.IWorkflowStateService, Aserona.Api.Features.Workflow.Services.WorkflowStateService>();
builder.Services.AddScoped<Aserona.Api.Features.Workflow.Services.IApprovalService, Aserona.Api.Features.Workflow.Services.ApprovalService>();
builder.Services.AddScoped<Aserona.Api.Features.Workflow.Services.IWorkflowService, Aserona.Api.Features.Workflow.Services.WorkflowService>();
builder.Services.AddScoped<Aserona.Api.Features.Demand.Services.ShortageNotificationService>();
builder.Services.AddScoped<Aserona.Api.Features.Demand.Services.IShortageRedistributionBridge, Aserona.Api.Features.Demand.Services.ShortageRedistributionBridge>();
builder.Services.AddScoped<Aserona.Api.Features.Redistribution.Services.IOfficerAssignmentService, Aserona.Api.Features.Redistribution.Services.OfficerAssignmentService>();
builder.Services.AddScoped<Aserona.Api.Features.Procurement.Services.IProcurementBridgeService, Aserona.Api.Features.Procurement.Services.ProcurementBridgeService>();
// Phase 05: Proactive Intelligence, Supply-Shock Simulation & National Exchange
builder.Services.AddScoped<Aserona.Api.Features.Proactive.Services.IProactiveSweepService, Aserona.Api.Features.Proactive.Services.ProactiveSweepService>();
builder.Services.AddScoped<Aserona.Api.Features.Proactive.Services.INextBestActionService, Aserona.Api.Features.Proactive.Services.NextBestActionService>();
builder.Services.AddHostedService<Aserona.Api.Features.Proactive.Services.ProactiveSweepBackgroundService>();
builder.Services.AddHostedService<Aserona.Api.Features.Compliance.Audit.AuditIntegrityBackgroundService>();
builder.Services.AddScoped<Aserona.Api.Features.Simulation.Services.ISupplyShockSimulatorService, Aserona.Api.Features.Simulation.Services.SupplyShockSimulatorService>();
builder.Services.AddScoped<Aserona.Api.Features.Exchange.Services.INationalSupplyExchangeService, Aserona.Api.Features.Exchange.Services.NationalSupplyExchangeService>();

// Capability Registry (Phase 2 Architectural Foundation)
builder.Services.AddSingleton<Aserona.Api.Common.Capabilities.ICapabilityRegistry, Aserona.Api.Common.Capabilities.CapabilityRegistry>();

// Error Handling
builder.Services.AddExceptionHandler<AseronaExceptionHandler>();

builder.Services.AddProblemDetails();

// CORS
builder.Services.AddCors(options =>
{
    options.AddPolicy("MobileApp", policy =>
    {
        policy.SetIsOriginAllowed(_ => true)
              .AllowAnyMethod()
              .AllowAnyHeader()
              .AllowCredentials();
    });
    options.AddPolicy("LocalWeb", policy =>
    {
        policy.SetIsOriginAllowed(_ => true)
              .AllowAnyHeader()
              .AllowAnyMethod()
              .AllowCredentials();
    });
    options.AddPolicy("AllowAllOrigins", policy =>
    {
        policy.SetIsOriginAllowed(_ => true)
              .AllowAnyMethod()
              .AllowAnyHeader()
              .AllowCredentials();
    });
});


// Rate Limiting (Phase 06 Hardening)
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddFixedWindowLimiter("DefaultPolicy", opt =>
    {
        opt.PermitLimit = 120;
        opt.Window = TimeSpan.FromMinutes(1);
        opt.QueueProcessingOrder = System.Threading.RateLimiting.QueueProcessingOrder.OldestFirst;
        opt.QueueLimit = 20;
    });
});

// Swagger / OpenAPI
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.SwaggerDoc("v1", new OpenApiInfo
    {
        Title = "Aserona API",
        Version = "v1",
        Description = "Aserona Healthcare Supply Coordination & Redistribution Platform API"
    });

    options.ResolveConflictingActions(apiDescriptions => apiDescriptions.First());

    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header,
        Description = "Enter your JWT access token."
    });

    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        {
            new OpenApiSecurityScheme
            {
                Reference = new OpenApiReference
                {
                    Type = ReferenceType.SecurityScheme,
                    Id = "Bearer"
                }
            },
            Array.Empty<string>()
        }
    });
});

var app = builder.Build();

// Database Initialization & Seed
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    var logger = services.GetRequiredService<ILogger<Program>>();
    var aseronaDb = services.GetRequiredService<AseronaDbContext>();

    if (aseronaDb.Database.IsRelational() && aseronaDb.Database.GetMigrations().Any())
    {
        try
        {
            aseronaDb.Database.Migrate();
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Failed to execute EF migrations automatically. Falling back to EnsureCreated.");
            aseronaDb.Database.EnsureCreated();
        }
    }
    else
    {
        aseronaDb.Database.EnsureCreated();
    }

    await DbInitializer.InitializeAsync(aseronaDb, logger, app.Configuration);

    SeedData.Apply(aseronaDb);
    DemandSeedData.Apply(aseronaDb);
}

await SeedUsers.SeedAsync(app.Services);

// HTTP Pipeline (Phase 06 Hardening)
app.UseMiddleware<GlobalExceptionMiddleware>();
app.UseMiddleware<CorrelationIdMiddleware>();
app.UseMiddleware<SecurityHeadersMiddleware>();
app.UseMiddleware<RequestLoggingMiddleware>();
app.UseMiddleware<IdempotencyMiddleware>();

// Swagger stays on in deployed builds: the assignment requires a working Swagger URL
// for evaluators. Set Swagger__Enabled=false to switch it off.
if (app.Environment.IsDevelopment() || app.Configuration.GetValue("Swagger:Enabled", true))
{
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "Aserona API v1");
    });
}

app.UseRouting();

app.UseCors("MobileApp");
app.UseRateLimiter();

app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHub<Aserona.Api.Features.Redistribution.Hubs.TransferHub>("/hubs/transfers").RequireCors("MobileApp").RequireAuthorization();

app.MapGet("/", () => Results.Redirect("/swagger"));
app.MapGet("/health", () => Results.Ok(new { status = "Healthy", service = "Aserona.Api", timestamp = DateTime.UtcNow }));

app.MapGet("/health/ready", async (Aserona.Api.Infrastructure.Persistence.AseronaDbContext dbContext, IServiceProvider sp, CancellationToken ct) =>
{
    var checks = new Dictionary<string, string>();
    bool isHealthy = true;

    try
    {
        bool dbCanConnect = await dbContext.Database.CanConnectAsync(ct);
        checks["database"] = dbCanConnect ? "Healthy" : "Unhealthy";
        if (!dbCanConnect) isHealthy = false;
    }
    catch (Exception ex)
    {
        checks["database"] = $"Unhealthy: {ex.Message}";
        isHealthy = false;
    }

    try
    {
        var agentClient = sp.GetService<Aserona.Api.Infrastructure.AI.AgentServiceClient>();
        if (agentClient != null)
        {
            var isAgentReachable = await agentClient.IsHealthyAsync(ct);
            checks["agentService"] = isAgentReachable ? "Healthy" : "Degraded (Fallback Active)";
        }
    }
    catch
    {
        checks["agentService"] = "Unavailable (Fallback Active)";
    }

    var result = new
    {
        status = isHealthy ? "Ready" : "Degraded",
        timestamp = DateTime.UtcNow,
        dependencies = checks
    };

    return isHealthy ? Results.Ok(result) : Results.Json(result, statusCode: StatusCodes.Status503ServiceUnavailable);
});

app.Run();

public partial class Program;
