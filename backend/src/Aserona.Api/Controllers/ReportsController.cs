using Aserona.Api.Common;
using Aserona.Api.Features.Reporting.DTOs;
using Aserona.Api.Features.Reporting.Services;
using Aserona.Api.Infrastructure.Persistence;
using Aserona.Api.Security;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Aserona.Api.Controllers;

[ApiController]
[Route("api/reports")]
[Authorize(Roles = $"{Constants.Roles.Admin},{Constants.Roles.FacilityManager},Administrator,FacilityManager")]
[Produces("application/json")]
public sealed class ReportsController : ControllerBase
{
    private readonly ReportingService _reportingService;
    private readonly AseronaDbContext _dbContext;
    private readonly CurrentUserService _currentUserService;

    public ReportsController(
        ReportingService reportingService,
        AseronaDbContext dbContext,
        CurrentUserService currentUserService)
    {
        _reportingService = reportingService;
        _dbContext = dbContext;
        _currentUserService = currentUserService;
    }

    /// <summary>
    /// Executive operational summary across inventory, shortages, expiring batches, and logistics.
    /// Scoped by authenticated user's authorized facility permissions.
    /// </summary>
    [HttpGet("summary")]
    [ProducesResponseType(typeof(ApiResponse<OperationalSummaryReport>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetSummary(
        [FromQuery] Guid? facilityId,
        CancellationToken cancellationToken = default)
    {
        var authorizedFacilityIds = await GetAuthorizedFacilityIdsAsync(cancellationToken);

        if (authorizedFacilityIds != null && facilityId.HasValue && !authorizedFacilityIds.Contains(facilityId.Value))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { error = "FORBIDDEN_FACILITY_SCOPE", message = "User is not authorized for the requested facility scope." });
        }

        var report = await _reportingService.GetOperationalSummaryAsync(facilityId, authorizedFacilityIds, cancellationToken);
        return Ok(new ApiResponse<OperationalSummaryReport>(report));
    }

    /// <summary>
    /// Paged, filterable operational inventory status rows.
    /// </summary>
    [HttpGet("inventory")]
    [ProducesResponseType(typeof(ApiResponse<IReadOnlyList<InventoryReportRow>>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetInventoryReport(
        [FromQuery] Guid? facilityId,
        [FromQuery] string? search,
        [FromQuery] string? status,
        [FromQuery] int limit = 1000,
        CancellationToken cancellationToken = default)
    {
        var authorizedFacilityIds = await GetAuthorizedFacilityIdsAsync(cancellationToken);

        if (authorizedFacilityIds != null && facilityId.HasValue && !authorizedFacilityIds.Contains(facilityId.Value))
        {
            return StatusCode(StatusCodes.Status403Forbidden, new { error = "FORBIDDEN_FACILITY_SCOPE", message = "User is not authorized for the requested facility scope." });
        }

        var filter = new ReportFilter(facilityId, search, status, null, null, limit);
        var rows = await _reportingService.GetInventoryReportRowsAsync(filter, authorizedFacilityIds, cancellationToken);
        return Ok(new ApiResponse<IReadOnlyList<InventoryReportRow>>(rows));
    }

    /// <summary>
    /// Export authorized inventory and operational balance records as CSV.
    /// Includes formula injection protection for spreadsheet consumption.
    /// </summary>
    [HttpGet("export")]
    [Produces("text/csv")]
    [ProducesResponseType(typeof(FileContentResult), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> ExportInventoryCsv(
        [FromQuery] Guid? facilityId,
        [FromQuery] string? search,
        [FromQuery] string? status,
        [FromQuery] int limit = 5000,
        CancellationToken cancellationToken = default)
    {
        var authorizedFacilityIds = await GetAuthorizedFacilityIdsAsync(cancellationToken);

        if (authorizedFacilityIds != null && facilityId.HasValue && !authorizedFacilityIds.Contains(facilityId.Value))
        {
            return StatusCode(StatusCodes.Status403Forbidden, "User is not authorized for the requested facility scope.");
        }

        var filter = new ReportFilter(facilityId, search, status, null, null, limit);
        var bytes = await _reportingService.ExportInventoryCsvAsync(filter, authorizedFacilityIds, cancellationToken);

        var filename = $"aserona-inventory-report-{DateTime.UtcNow:yyyyMMddHHmmss}.csv";
        return File(bytes, "text/csv", filename);
    }

    private async Task<IReadOnlyList<Guid>?> GetAuthorizedFacilityIdsAsync(CancellationToken cancellationToken)
    {
        // Admins have unrestricted system-wide facility access
        if (_currentUserService.IsInRole(Constants.Roles.Admin) || _currentUserService.IsInRole("Administrator"))
        {
            return null;
        }

        var userId = _currentUserService.UserId;
        if (!userId.HasValue)
        {
            return Array.Empty<Guid>();
        }

        var facilityIds = await _dbContext.UserFacilities
            .AsNoTracking()
            .Where(uf => uf.UserId == userId.Value)
            .Select(uf => uf.FacilityId)
            .ToListAsync(cancellationToken);

        return facilityIds;
    }
}
