using System;
using System.Diagnostics;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Aserona.Api.Domain.Entities;
using Aserona.Api.Domain.Enums;
using Aserona.Api.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Aserona.Api.Controllers;

[ApiController]
[AllowAnonymous]
public sealed class TelemetryMetricsController(AseronaDbContext db) : ControllerBase
{
    private static readonly DateTimeOffset ProcessStartTime = DateTimeOffset.UtcNow;

    [HttpGet("/metrics")]
    [Produces("text/plain")]
    public async Task<IActionResult> GetPrometheusMetrics(CancellationToken ct = default)
    {
        var sb = new StringBuilder();
        var process = Process.GetCurrentProcess();
        var uptimeSeconds = (DateTimeOffset.UtcNow - ProcessStartTime).TotalSeconds;
        var workingSet = process.WorkingSet64;
        var gcMemory = GC.GetTotalMemory(false);

        // Core Process & Runtime Metrics
        sb.AppendLine("# HELP process_uptime_seconds Total seconds elapsed since API service process started.");
        sb.AppendLine("# TYPE process_uptime_seconds gauge");
        sb.AppendLine($"process_uptime_seconds {uptimeSeconds:F2}");

        sb.AppendLine("# HELP process_working_set_bytes Resident working set memory in bytes.");
        sb.AppendLine("# TYPE process_working_set_bytes gauge");
        sb.AppendLine($"process_working_set_bytes {workingSet}");

        sb.AppendLine("# HELP dotnet_total_memory_bytes Managed heap memory allocated in bytes.");
        sb.AppendLine("# TYPE dotnet_total_memory_bytes gauge");
        sb.AppendLine($"dotnet_total_memory_bytes {gcMemory}");

        sb.AppendLine("# HELP dotnet_gc_collections_total Garbage collection cycles by generation.");
        sb.AppendLine("# TYPE dotnet_gc_collections_total counter");
        sb.AppendLine($"dotnet_gc_collections_total{{gen=\"0\"}} {GC.CollectionCount(0)}");
        sb.AppendLine($"dotnet_gc_collections_total{{gen=\"1\"}} {GC.CollectionCount(1)}");
        sb.AppendLine($"dotnet_gc_collections_total{{gen=\"2\"}} {GC.CollectionCount(2)}");

        // Database & Domain Invariant Metrics
        bool dbConnected = false;
        int activeWorkflows = 0;
        int pendingReplenishments = 0;
        int quarantinedBatches = 0;
        int openAlerts = 0;

        try
        {
            dbConnected = await db.Database.CanConnectAsync(ct);
            if (dbConnected)
            {
                activeWorkflows = await db.WorkflowRuns
                    .AsNoTracking()
                    .CountAsync(w => w.Status == WorkflowStatus.Running || w.Status == WorkflowStatus.WaitingForApproval, ct);

                pendingReplenishments = await db.ReplenishmentRequests
                    .AsNoTracking()
                    .CountAsync(r => r.Status == "PendingPO", ct);

                quarantinedBatches = await db.QuarantineRecords
                    .AsNoTracking()
                    .CountAsync(q => q.Status == QuarantineStatus.Quarantined || q.Status == QuarantineStatus.UnderInvestigation, ct);

                openAlerts = await db.ShortageAlerts
                    .AsNoTracking()
                    .CountAsync(a => a.Status == "Open" || a.Status == "Active", ct);
            }
        }
        catch
        {
            dbConnected = false;
        }

        sb.AppendLine("# HELP aserona_database_can_connect Authoritative PostgreSQL connection status (1 = connected, 0 = unreachable).");
        sb.AppendLine("# TYPE aserona_database_can_connect gauge");
        sb.AppendLine($"aserona_database_can_connect {(dbConnected ? 1 : 0)}");

        sb.AppendLine("# HELP aserona_active_workflows_total Currently executing agentic and swarm workflow runs.");
        sb.AppendLine("# TYPE aserona_active_workflows_total gauge");
        sb.AppendLine($"aserona_active_workflows_total {activeWorkflows}");

        sb.AppendLine("# HELP aserona_pending_replenishments_total Outstanding replenishment orders awaiting PO dispatch.");
        sb.AppendLine("# TYPE aserona_pending_replenishments_total gauge");
        sb.AppendLine($"aserona_pending_replenishments_total {pendingReplenishments}");

        sb.AppendLine("# HELP aserona_quarantined_batches_total Quarantined pharmaceutical lots pending chief pharmacist disposition.");
        sb.AppendLine("# TYPE aserona_quarantined_batches_total gauge");
        sb.AppendLine($"aserona_quarantined_batches_total {quarantinedBatches}");

        sb.AppendLine("# HELP aserona_open_shortage_alerts_total Active inventory stockout and shortage warnings.");
        sb.AppendLine("# TYPE aserona_open_shortage_alerts_total gauge");
        sb.AppendLine($"aserona_open_shortage_alerts_total {openAlerts}");

        return Content(sb.ToString(), "text/plain; version=0.0.4; charset=utf-8", Encoding.UTF8);
    }

    [HttpGet("api/telemetry/metrics")]
    [Produces("application/json")]
    public async Task<IActionResult> GetTelemetryJson(CancellationToken ct = default)
    {
        var process = Process.GetCurrentProcess();
        var uptime = DateTimeOffset.UtcNow - ProcessStartTime;

        bool dbConnected;
        int activeWorkflows = 0;
        int pendingReplenishments = 0;
        int quarantinedBatches = 0;
        int openAlerts = 0;

        try
        {
            dbConnected = await db.Database.CanConnectAsync(ct);
            if (dbConnected)
            {
                activeWorkflows = await db.WorkflowRuns
                    .AsNoTracking()
                    .CountAsync(w => w.Status == WorkflowStatus.Running || w.Status == WorkflowStatus.WaitingForApproval, ct);

                pendingReplenishments = await db.ReplenishmentRequests
                    .AsNoTracking()
                    .CountAsync(r => r.Status == "PendingPO", ct);

                quarantinedBatches = await db.QuarantineRecords
                    .AsNoTracking()
                    .CountAsync(q => q.Status == QuarantineStatus.Quarantined || q.Status == QuarantineStatus.UnderInvestigation, ct);

                openAlerts = await db.ShortageAlerts
                    .AsNoTracking()
                    .CountAsync(a => a.Status == "Open" || a.Status == "Active", ct);
            }
        }
        catch
        {
            dbConnected = false;
        }

        return Ok(new
        {
            timestamp = DateTimeOffset.UtcNow,
            service = "Aserona.EnterpriseCore",
            runtime = new
            {
                uptimeSeconds = uptime.TotalSeconds,
                uptimeFormatted = uptime.ToString(@"dd\.hh\:mm\:ss"),
                workingSetMegabytes = Math.Round(process.WorkingSet64 / (1024.0 * 1024.0), 2),
                managedHeapMegabytes = Math.Round(GC.GetTotalMemory(false) / (1024.0 * 1024.0), 2),
                gcCollections = new
                {
                    generation0 = GC.CollectionCount(0),
                    generation1 = GC.CollectionCount(1),
                    generation2 = GC.CollectionCount(2)
                }
            },
            database = new
            {
                connected = dbConnected,
                provider = "PostgreSQL / EF Core 8"
            },
            operations = new
            {
                activeWorkflows,
                pendingReplenishments,
                quarantinedBatches,
                openAlerts
            }
        });
    }

    [HttpGet("api/telemetry/health/live")]
    public IActionResult Live() => Ok(new { status = "live", timestamp = DateTimeOffset.UtcNow });

    [HttpGet("api/telemetry/health/ready")]
    public async Task<IActionResult> Ready(CancellationToken ct = default)
    {
        bool dbConnected = await db.Database.CanConnectAsync(ct);
        if (!dbConnected)
        {
            return StatusCode(503, new { status = "degraded", reason = "Database unreachable", timestamp = DateTimeOffset.UtcNow });
        }

        return Ok(new { status = "ready", timestamp = DateTimeOffset.UtcNow });
    }
}
