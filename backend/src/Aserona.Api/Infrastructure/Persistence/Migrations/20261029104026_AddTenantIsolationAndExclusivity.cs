using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aserona.Api.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddTenantIsolationAndExclusivity : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "TenantType",
                table: "AspNetUsers",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<Guid>(
                name: "FacilityId",
                table: "AspNetUsers",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "SupplierId",
                table: "AspNetUsers",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_AspNetUsers_TenantType_FacilityId",
                table: "AspNetUsers",
                columns: new[] { "TenantType", "FacilityId" });

            migrationBuilder.CreateIndex(
                name: "IX_AspNetUsers_TenantType_SupplierId",
                table: "AspNetUsers",
                columns: new[] { "TenantType", "SupplierId" });

            migrationBuilder.AddCheckConstraint(
                name: "CK_User_TenantExclusivity",
                table: "AspNetUsers",
                sql: "(\"TenantType\" = 0 AND \"SupplierId\" IS NULL) OR (\"TenantType\" = 1 AND \"SupplierId\" IS NOT NULL AND \"FacilityId\" IS NULL) OR (\"TenantType\" NOT IN (0, 1))");

            migrationBuilder.AddForeignKey(
                name: "FK_AspNetUsers_Facilities_FacilityId",
                table: "AspNetUsers",
                column: "FacilityId",
                principalTable: "Facilities",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_AspNetUsers_Suppliers_SupplierId",
                table: "AspNetUsers",
                column: "SupplierId",
                principalTable: "Suppliers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.DropForeignKey(
                name: "FK_Deliveries_PurchaseOrders_PurchaseOrderId",
                table: "Deliveries");

            migrationBuilder.DropPrimaryKey(
                name: "PK_ValidationResults",
                table: "ValidationResults");

            migrationBuilder.DropPrimaryKey(
                name: "PK_ToolExecutions",
                table: "ToolExecutions");

            migrationBuilder.DropPrimaryKey(
                name: "PK_AgentExecutions",
                table: "AgentExecutions");

            migrationBuilder.RenameTable(
                name: "ValidationResults",
                newName: "validation_results");

            migrationBuilder.RenameTable(
                name: "ToolExecutions",
                newName: "tool_executions");

            migrationBuilder.RenameTable(
                name: "AgentExecutions",
                newName: "agent_executions");

            migrationBuilder.AlterColumn<Guid>(
                name: "ChangedByUserId",
                table: "TransferStatusHistory",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.AlterColumn<Guid>(
                name: "RequestedByUserId",
                table: "TransferRequests",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "AssignedAt",
                table: "TransferRequests",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "AssignedOfficerId",
                table: "TransferRequests",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "CreatedAt",
                table: "TransferRequests",
                type: "timestamp with time zone",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified));

            migrationBuilder.AddColumn<DateTime>(
                name: "DispatchedAt",
                table: "TransferRequests",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "LastLatitude",
                table: "TransferRequests",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "LastLocationAt",
                table: "TransferRequests",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "LastLongitude",
                table: "TransferRequests",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ReceivedAt",
                table: "TransferRequests",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RoutePolyline",
                table: "TransferRequests",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "UpdatedAt",
                table: "TransferRequests",
                type: "timestamp with time zone",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified));

            migrationBuilder.AddColumn<Guid>(
                name: "WorkflowRunId",
                table: "TransferRequests",
                type: "uuid",
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "VerifiedBy",
                table: "ShortageAlerts",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(256)",
                oldMaxLength: 256,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "VerificationNotes",
                table: "ShortageAlerts",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(1000)",
                oldMaxLength: 1000,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "VerificationMethod",
                table: "ShortageAlerts",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(64)",
                oldMaxLength: 64,
                oldNullable: true);

            migrationBuilder.AlterColumn<bool>(
                name: "ResolutionVerified",
                table: "ShortageAlerts",
                type: "boolean",
                nullable: false,
                oldClrType: typeof(bool),
                oldType: "boolean",
                oldDefaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "DismissReason",
                table: "ShortageAlerts",
                type: "character varying(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "DismissedAt",
                table: "ShortageAlerts",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "DismissedByUserId",
                table: "ShortageAlerts",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "RelatedTransferId",
                table: "ShortageAlerts",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Category",
                table: "Medicines",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "GenericName",
                table: "Medicines",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<bool>(
                name: "RequiresRefrigeration",
                table: "Medicines",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Sku",
                table: "Medicines",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "UnitOfMeasure",
                table: "Medicines",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AlterColumn<Guid>(
                name: "PurchaseOrderId",
                table: "Deliveries",
                type: "uuid",
                nullable: true,
                oldClrType: typeof(Guid),
                oldType: "uuid");

            migrationBuilder.AddColumn<Guid>(
                name: "AssignedCourierId",
                table: "Deliveries",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "DestinationFacilityId",
                table: "Deliveries",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "DispatchedAt",
                table: "Deliveries",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "EstimatedDistanceKm",
                table: "Deliveries",
                type: "numeric",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "EstimatedDurationMinutes",
                table: "Deliveries",
                type: "numeric",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "LastLatitude",
                table: "Deliveries",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "LastLocationAt",
                table: "Deliveries",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<double>(
                name: "LastLongitude",
                table: "Deliveries",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "OriginFacilityId",
                table: "Deliveries",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RoutePolyline",
                table: "Deliveries",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RoutingProvider",
                table: "Deliveries",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "SourceType",
                table: "Deliveries",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<Guid>(
                name: "TransferRequestId",
                table: "Deliveries",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "FacilityId",
                table: "AspNetUsers",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "SupplierId",
                table: "AspNetUsers",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "TenantType",
                table: "AspNetUsers",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AlterColumn<string>(
                name: "PolicyName",
                table: "validation_results",
                type: "character varying(200)",
                maxLength: 200,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.AlterColumn<string>(
                name: "ToolName",
                table: "tool_executions",
                type: "character varying(100)",
                maxLength: 100,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.AlterColumn<string>(
                name: "AgentName",
                table: "agent_executions",
                type: "character varying(100)",
                maxLength: 100,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.AddPrimaryKey(
                name: "PK_validation_results",
                table: "validation_results",
                column: "Id");

            migrationBuilder.AddPrimaryKey(
                name: "PK_tool_executions",
                table: "tool_executions",
                column: "Id");

            migrationBuilder.AddPrimaryKey(
                name: "PK_agent_executions",
                table: "agent_executions",
                column: "Id");

            migrationBuilder.CreateTable(
                name: "Medicine",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "text", nullable: false),
                    GenericName = table.Column<string>(type: "text", nullable: false),
                    Sku = table.Column<string>(type: "text", nullable: false),
                    UnitOfMeasure = table.Column<string>(type: "text", nullable: false),
                    Category = table.Column<string>(type: "text", nullable: false),
                    RequiresRefrigeration = table.Column<bool>(type: "boolean", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Medicine", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "transfer_items",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TransferRequestId = table.Column<Guid>(type: "uuid", nullable: false),
                    MedicineId = table.Column<Guid>(type: "uuid", nullable: false),
                    MedicineName = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    RequestedQuantity = table.Column<int>(type: "integer", nullable: false),
                    AllocatedQuantity = table.Column<int>(type: "integer", nullable: false),
                    ReceivedQuantity = table.Column<int>(type: "integer", nullable: true),
                    UnitOfMeasure = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    BatchNumber = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: true),
                    ExpiryDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_transfer_items", x => x.Id);
                    table.ForeignKey(
                        name: "FK_transfer_items_TransferRequests_TransferRequestId",
                        column: x => x.TransferRequestId,
                        principalTable: "TransferRequests",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "transfer_notifications",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    TransferId = table.Column<Guid>(type: "uuid", nullable: true),
                    Audience = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false),
                    RecipientUserId = table.Column<Guid>(type: "uuid", nullable: true),
                    Title = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Message = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                    IsRead = table.Column<bool>(type: "boolean", nullable: false, defaultValue: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_transfer_notifications", x => x.Id);
                    table.ForeignKey(
                        name: "FK_transfer_notifications_TransferRequests_TransferId",
                        column: x => x.TransferId,
                        principalTable: "TransferRequests",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "facility_inventories",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    FacilityId = table.Column<Guid>(type: "uuid", nullable: false),
                    MedicineId = table.Column<Guid>(type: "uuid", nullable: false),
                    StockOnHand = table.Column<int>(type: "integer", nullable: false),
                    SafetyStockThreshold = table.Column<int>(type: "integer", nullable: false),
                    ReservedStock = table.Column<int>(type: "integer", nullable: false),
                    BatchNumber = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    ExpiryDate = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_facility_inventories", x => x.Id);
                    table.ForeignKey(
                        name: "FK_facility_inventories_Facilities_FacilityId",
                        column: x => x.FacilityId,
                        principalTable: "Facilities",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_facility_inventories_Medicine_MedicineId",
                        column: x => x.MedicineId,
                        principalTable: "Medicine",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ShortageAlerts_Facility_Medicine_DismissedAt",
                table: "ShortageAlerts",
                columns: new[] { "FacilityId", "MedicineId", "DismissedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_Deliveries_DestinationFacilityId",
                table: "Deliveries",
                column: "DestinationFacilityId");

            migrationBuilder.CreateIndex(
                name: "IX_Deliveries_OriginFacilityId",
                table: "Deliveries",
                column: "OriginFacilityId");

            migrationBuilder.CreateIndex(
                name: "IX_Deliveries_Status",
                table: "Deliveries",
                column: "Status");

            migrationBuilder.CreateIndex(
                name: "IX_Deliveries_TrackingNumber",
                table: "Deliveries",
                column: "TrackingNumber");

            migrationBuilder.CreateIndex(
                name: "IX_Deliveries_TransferRequestId",
                table: "Deliveries",
                column: "TransferRequestId");

            migrationBuilder.AddCheckConstraint(
                name: "CK_Deliveries_ValidSource",
                table: "Deliveries",
                sql: "(\"PurchaseOrderId\" IS NOT NULL AND \"TransferRequestId\" IS NULL AND \"SourceType\" = 1) OR (\"TransferRequestId\" IS NOT NULL AND \"PurchaseOrderId\" IS NULL AND \"SourceType\" = 2)");

            migrationBuilder.CreateIndex(
                name: "IX_AspNetUsers_FacilityId",
                table: "AspNetUsers",
                column: "FacilityId");

            migrationBuilder.CreateIndex(
                name: "IX_AspNetUsers_SupplierId",
                table: "AspNetUsers",
                column: "SupplierId");

            migrationBuilder.CreateIndex(
                name: "IX_AspNetUsers_TenantType_FacilityId",
                table: "AspNetUsers",
                columns: new[] { "TenantType", "FacilityId" });

            migrationBuilder.CreateIndex(
                name: "IX_AspNetUsers_TenantType_SupplierId",
                table: "AspNetUsers",
                columns: new[] { "TenantType", "SupplierId" });

            migrationBuilder.AddCheckConstraint(
                name: "CK_User_TenantExclusivity",
                table: "AspNetUsers",
                sql: "(\"TenantType\" = 0 AND \"SupplierId\" IS NULL) OR (\"TenantType\" = 1 AND \"SupplierId\" IS NOT NULL AND \"FacilityId\" IS NULL) OR (\"TenantType\" NOT IN (0, 1))");

            migrationBuilder.CreateIndex(
                name: "IX_facility_inventories_FacilityId_MedicineId",
                table: "facility_inventories",
                columns: new[] { "FacilityId", "MedicineId" });

            migrationBuilder.CreateIndex(
                name: "IX_facility_inventories_MedicineId",
                table: "facility_inventories",
                column: "MedicineId");

            migrationBuilder.CreateIndex(
                name: "IX_transfer_items_MedicineId",
                table: "transfer_items",
                column: "MedicineId");

            migrationBuilder.CreateIndex(
                name: "IX_transfer_items_TransferRequestId",
                table: "transfer_items",
                column: "TransferRequestId");

            migrationBuilder.CreateIndex(
                name: "IX_transfer_notifications_Audience",
                table: "transfer_notifications",
                column: "Audience");

            migrationBuilder.CreateIndex(
                name: "IX_transfer_notifications_CreatedAt",
                table: "transfer_notifications",
                column: "CreatedAt");

            migrationBuilder.CreateIndex(
                name: "IX_transfer_notifications_IsRead",
                table: "transfer_notifications",
                column: "IsRead");

            migrationBuilder.CreateIndex(
                name: "IX_transfer_notifications_RecipientUserId",
                table: "transfer_notifications",
                column: "RecipientUserId");

            migrationBuilder.CreateIndex(
                name: "IX_transfer_notifications_TransferId",
                table: "transfer_notifications",
                column: "TransferId");

            migrationBuilder.AddForeignKey(
                name: "FK_AspNetUsers_Facilities_FacilityId",
                table: "AspNetUsers",
                column: "FacilityId",
                principalTable: "Facilities",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_AspNetUsers_Suppliers_SupplierId",
                table: "AspNetUsers",
                column: "SupplierId",
                principalTable: "Suppliers",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_Deliveries_Facilities_DestinationFacilityId",
                table: "Deliveries",
                column: "DestinationFacilityId",
                principalTable: "Facilities",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_Deliveries_Facilities_OriginFacilityId",
                table: "Deliveries",
                column: "OriginFacilityId",
                principalTable: "Facilities",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_Deliveries_PurchaseOrders_PurchaseOrderId",
                table: "Deliveries",
                column: "PurchaseOrderId",
                principalTable: "PurchaseOrders",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_Deliveries_TransferRequests_TransferRequestId",
                table: "Deliveries",
                column: "TransferRequestId",
                principalTable: "TransferRequests",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_replenishment_requests_Facilities_FacilityId",
                table: "replenishment_requests",
                column: "FacilityId",
                principalTable: "Facilities",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_replenishment_requests_Medicine_MedicineId",
                table: "replenishment_requests",
                column: "MedicineId",
                principalTable: "Medicine",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);

            migrationBuilder.AddForeignKey(
                name: "FK_replenishment_requests_PurchaseOrders_PurchaseOrderId",
                table: "replenishment_requests",
                column: "PurchaseOrderId",
                principalTable: "PurchaseOrders",
                principalColumn: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_replenishment_requests_TransferRequests_SourceTransferId",
                table: "replenishment_requests",
                column: "SourceTransferId",
                principalTable: "TransferRequests",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_AspNetUsers_Facilities_FacilityId",
                table: "AspNetUsers");

            migrationBuilder.DropForeignKey(
                name: "FK_AspNetUsers_Suppliers_SupplierId",
                table: "AspNetUsers");

            migrationBuilder.DropForeignKey(
                name: "FK_Deliveries_Facilities_DestinationFacilityId",
                table: "Deliveries");

            migrationBuilder.DropForeignKey(
                name: "FK_Deliveries_Facilities_OriginFacilityId",
                table: "Deliveries");

            migrationBuilder.DropForeignKey(
                name: "FK_Deliveries_PurchaseOrders_PurchaseOrderId",
                table: "Deliveries");

            migrationBuilder.DropForeignKey(
                name: "FK_Deliveries_TransferRequests_TransferRequestId",
                table: "Deliveries");

            migrationBuilder.DropForeignKey(
                name: "FK_replenishment_requests_Facilities_FacilityId",
                table: "replenishment_requests");

            migrationBuilder.DropForeignKey(
                name: "FK_replenishment_requests_Medicine_MedicineId",
                table: "replenishment_requests");

            migrationBuilder.DropForeignKey(
                name: "FK_replenishment_requests_PurchaseOrders_PurchaseOrderId",
                table: "replenishment_requests");

            migrationBuilder.DropForeignKey(
                name: "FK_replenishment_requests_TransferRequests_SourceTransferId",
                table: "replenishment_requests");

            migrationBuilder.DropTable(
                name: "facility_inventories");

            migrationBuilder.DropTable(
                name: "transfer_items");

            migrationBuilder.DropTable(
                name: "transfer_notifications");

            migrationBuilder.DropTable(
                name: "Medicine");

            migrationBuilder.DropIndex(
                name: "IX_ShortageAlerts_Facility_Medicine_DismissedAt",
                table: "ShortageAlerts");

            migrationBuilder.DropIndex(
                name: "IX_Deliveries_DestinationFacilityId",
                table: "Deliveries");

            migrationBuilder.DropIndex(
                name: "IX_Deliveries_OriginFacilityId",
                table: "Deliveries");

            migrationBuilder.DropIndex(
                name: "IX_Deliveries_Status",
                table: "Deliveries");

            migrationBuilder.DropIndex(
                name: "IX_Deliveries_TrackingNumber",
                table: "Deliveries");

            migrationBuilder.DropIndex(
                name: "IX_Deliveries_TransferRequestId",
                table: "Deliveries");

            migrationBuilder.DropCheckConstraint(
                name: "CK_Deliveries_ValidSource",
                table: "Deliveries");

            migrationBuilder.DropIndex(
                name: "IX_AspNetUsers_FacilityId",
                table: "AspNetUsers");

            migrationBuilder.DropIndex(
                name: "IX_AspNetUsers_SupplierId",
                table: "AspNetUsers");

            migrationBuilder.DropIndex(
                name: "IX_AspNetUsers_TenantType_FacilityId",
                table: "AspNetUsers");

            migrationBuilder.DropIndex(
                name: "IX_AspNetUsers_TenantType_SupplierId",
                table: "AspNetUsers");

            migrationBuilder.DropCheckConstraint(
                name: "CK_User_TenantExclusivity",
                table: "AspNetUsers");

            migrationBuilder.DropPrimaryKey(
                name: "PK_validation_results",
                table: "validation_results");

            migrationBuilder.DropPrimaryKey(
                name: "PK_tool_executions",
                table: "tool_executions");

            migrationBuilder.DropPrimaryKey(
                name: "PK_agent_executions",
                table: "agent_executions");

            migrationBuilder.DropColumn(
                name: "AssignedAt",
                table: "TransferRequests");

            migrationBuilder.DropColumn(
                name: "AssignedOfficerId",
                table: "TransferRequests");

            migrationBuilder.DropColumn(
                name: "CreatedAt",
                table: "TransferRequests");

            migrationBuilder.DropColumn(
                name: "DispatchedAt",
                table: "TransferRequests");

            migrationBuilder.DropColumn(
                name: "LastLatitude",
                table: "TransferRequests");

            migrationBuilder.DropColumn(
                name: "LastLocationAt",
                table: "TransferRequests");

            migrationBuilder.DropColumn(
                name: "LastLongitude",
                table: "TransferRequests");

            migrationBuilder.DropColumn(
                name: "ReceivedAt",
                table: "TransferRequests");

            migrationBuilder.DropColumn(
                name: "RoutePolyline",
                table: "TransferRequests");

            migrationBuilder.DropColumn(
                name: "UpdatedAt",
                table: "TransferRequests");

            migrationBuilder.DropColumn(
                name: "WorkflowRunId",
                table: "TransferRequests");

            migrationBuilder.DropColumn(
                name: "DismissReason",
                table: "ShortageAlerts");

            migrationBuilder.DropColumn(
                name: "DismissedAt",
                table: "ShortageAlerts");

            migrationBuilder.DropColumn(
                name: "DismissedByUserId",
                table: "ShortageAlerts");

            migrationBuilder.DropColumn(
                name: "RelatedTransferId",
                table: "ShortageAlerts");

            migrationBuilder.DropColumn(
                name: "Category",
                table: "Medicines");

            migrationBuilder.DropColumn(
                name: "GenericName",
                table: "Medicines");

            migrationBuilder.DropColumn(
                name: "RequiresRefrigeration",
                table: "Medicines");

            migrationBuilder.DropColumn(
                name: "Sku",
                table: "Medicines");

            migrationBuilder.DropColumn(
                name: "UnitOfMeasure",
                table: "Medicines");

            migrationBuilder.DropColumn(
                name: "AssignedCourierId",
                table: "Deliveries");

            migrationBuilder.DropColumn(
                name: "DestinationFacilityId",
                table: "Deliveries");

            migrationBuilder.DropColumn(
                name: "DispatchedAt",
                table: "Deliveries");

            migrationBuilder.DropColumn(
                name: "EstimatedDistanceKm",
                table: "Deliveries");

            migrationBuilder.DropColumn(
                name: "EstimatedDurationMinutes",
                table: "Deliveries");

            migrationBuilder.DropColumn(
                name: "LastLatitude",
                table: "Deliveries");

            migrationBuilder.DropColumn(
                name: "LastLocationAt",
                table: "Deliveries");

            migrationBuilder.DropColumn(
                name: "LastLongitude",
                table: "Deliveries");

            migrationBuilder.DropColumn(
                name: "OriginFacilityId",
                table: "Deliveries");

            migrationBuilder.DropColumn(
                name: "RoutePolyline",
                table: "Deliveries");

            migrationBuilder.DropColumn(
                name: "RoutingProvider",
                table: "Deliveries");

            migrationBuilder.DropColumn(
                name: "SourceType",
                table: "Deliveries");

            migrationBuilder.DropColumn(
                name: "TransferRequestId",
                table: "Deliveries");

            migrationBuilder.DropColumn(
                name: "FacilityId",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "SupplierId",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "TenantType",
                table: "AspNetUsers");

            migrationBuilder.RenameTable(
                name: "validation_results",
                newName: "ValidationResults");

            migrationBuilder.RenameTable(
                name: "tool_executions",
                newName: "ToolExecutions");

            migrationBuilder.RenameTable(
                name: "agent_executions",
                newName: "AgentExecutions");

            migrationBuilder.AlterColumn<Guid>(
                name: "ChangedByUserId",
                table: "TransferStatusHistory",
                type: "uuid",
                nullable: true,
                oldClrType: typeof(Guid),
                oldType: "uuid");

            migrationBuilder.AlterColumn<Guid>(
                name: "RequestedByUserId",
                table: "TransferRequests",
                type: "uuid",
                nullable: true,
                oldClrType: typeof(Guid),
                oldType: "uuid");

            migrationBuilder.AlterColumn<string>(
                name: "VerifiedBy",
                table: "ShortageAlerts",
                type: "character varying(256)",
                maxLength: 256,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "VerificationNotes",
                table: "ShortageAlerts",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "VerificationMethod",
                table: "ShortageAlerts",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);

            migrationBuilder.AlterColumn<bool>(
                name: "ResolutionVerified",
                table: "ShortageAlerts",
                type: "boolean",
                nullable: false,
                defaultValue: false,
                oldClrType: typeof(bool),
                oldType: "boolean");

            migrationBuilder.AlterColumn<Guid>(
                name: "PurchaseOrderId",
                table: "Deliveries",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"),
                oldClrType: typeof(Guid),
                oldType: "uuid",
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "PolicyName",
                table: "ValidationResults",
                type: "text",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(200)",
                oldMaxLength: 200);

            migrationBuilder.AlterColumn<string>(
                name: "ToolName",
                table: "ToolExecutions",
                type: "text",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(100)",
                oldMaxLength: 100);

            migrationBuilder.AlterColumn<string>(
                name: "AgentName",
                table: "AgentExecutions",
                type: "text",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(100)",
                oldMaxLength: 100);

            migrationBuilder.AddPrimaryKey(
                name: "PK_ValidationResults",
                table: "ValidationResults",
                column: "Id");

            migrationBuilder.AddPrimaryKey(
                name: "PK_ToolExecutions",
                table: "ToolExecutions",
                column: "Id");

            migrationBuilder.AddPrimaryKey(
                name: "PK_AgentExecutions",
                table: "AgentExecutions",
                column: "Id");

            migrationBuilder.AddForeignKey(
                name: "FK_Deliveries_PurchaseOrders_PurchaseOrderId",
                table: "Deliveries",
                column: "PurchaseOrderId",
                principalTable: "PurchaseOrders",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.DropForeignKey(
                name: "FK_AspNetUsers_Suppliers_SupplierId",
                table: "AspNetUsers");

            migrationBuilder.DropForeignKey(
                name: "FK_AspNetUsers_Facilities_FacilityId",
                table: "AspNetUsers");

            migrationBuilder.DropCheckConstraint(
                name: "CK_User_TenantExclusivity",
                table: "AspNetUsers");

            migrationBuilder.DropIndex(
                name: "IX_AspNetUsers_TenantType_SupplierId",
                table: "AspNetUsers");

            migrationBuilder.DropIndex(
                name: "IX_AspNetUsers_TenantType_FacilityId",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "SupplierId",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "FacilityId",
                table: "AspNetUsers");

            migrationBuilder.DropColumn(
                name: "TenantType",
                table: "AspNetUsers");
        }
    }
}
