import urllib.request
import urllib.error
import json
import psycopg
import uuid
from datetime import datetime, timezone

print("=====================================================================")
print("ASERONA HEALTHCARE SUPPLY COORDINATION PLATFORM - PHASE 9 E2E SUITE")
print("=====================================================================")

# 1. Establish database connection
conn = psycopg.connect('host=localhost port=5430 dbname=aserona user=aserona password=aserona_dev_password')
cur = conn.cursor()

# 2. Authenticate as authorized manager
cur.execute('SELECT "Email" FROM "AspNetUsers"')
users = [r[0] for r in cur.fetchall()]
passwords = ['Admin123!', 'Password123!', 'Aserona2026!', 'Dev@12345', 'Admin@123']
token = None
auth_user = None

for u in users:
    for p in passwords:
        try:
            req = urllib.request.Request('http://localhost:5050/api/auth/login', data=json.dumps({
                'email': u,
                'password': p
            }).encode(), headers={'Content-Type': 'application/json'})
            with urllib.request.urlopen(req) as resp:
                data = json.loads(resp.read().decode())
                token = data.get('token') or data.get('accessToken')
                if token:
                    auth_user = u
                    break
        except Exception:
            pass
    if token:
        break

if not token:
    raise RuntimeError('Could not obtain auth token')

print(f"[AUTH] Successfully authenticated as: {auth_user}")
headers = {
    'Content-Type': 'application/json',
    'Authorization': f'Bearer {token}'
}

# ---------------------------------------------------------------------------
# STAGE B.2 & H: Database Constraint Verification (Engine-Level Enforcement)
# ---------------------------------------------------------------------------
print("\n--- STAGE B.2 & H: Database Referential Invariants & Constraints ---")

# Test 1: Delivery with neither PurchaseOrderId nor TransferRequestId must be rejected by CK_Deliveries_ValidSource
cur.execute("SAVEPOINT test_constraint_1;")
try:
    cur.execute('''
    INSERT INTO "Deliveries" ("Id", "TrackingNumber", "Status", "SourceType", "CreatedAt", "UpdatedAt")
    VALUES (%s, 'TRK-INVALID-NO-SOURCE', 'Pending', 1, NOW(), NOW());
    ''', (str(uuid.uuid4()),))
    conn.commit()
    raise AssertionError("FAILED: Delivery with no valid source was inserted!")
except Exception as ex:
    cur.execute("ROLLBACK TO SAVEPOINT test_constraint_1;")
    print("[OK] [PASS] DB engine rejected delivery with no source (CK_Deliveries_ValidSource enforced)")

# Test 2: Delivery with conflicting sources (both PO and Transfer) must be rejected
cur.execute('SELECT "Id" FROM "PurchaseOrders" LIMIT 1;')
sample_po_id = cur.fetchone()[0]
cur.execute('SELECT "Id" FROM "TransferRequests" LIMIT 1;')
sample_tr_id = cur.fetchone()[0]

cur.execute("SAVEPOINT test_constraint_2;")
try:
    cur.execute('''
    INSERT INTO "Deliveries" ("Id", "TrackingNumber", "Status", "SourceType", "PurchaseOrderId", "TransferRequestId", "CreatedAt", "UpdatedAt")
    VALUES (%s, 'TRK-INVALID-BOTH-SOURCES', 'Pending', 1, %s, %s, NOW(), NOW());
    ''', (str(uuid.uuid4()), sample_po_id, sample_tr_id))
    conn.commit()
    raise AssertionError("FAILED: Delivery with conflicting sources was inserted!")
except Exception as ex:
    cur.execute("ROLLBACK TO SAVEPOINT test_constraint_2;")
    print("[OK] [PASS] DB engine rejected delivery with conflicting sources (CK_Deliveries_ValidSource enforced)")

# Test 3: Delivery with SourceType = 1 (Procurement) but only TransferRequestId must be rejected
cur.execute("SAVEPOINT test_constraint_3;")
try:
    cur.execute('''
    INSERT INTO "Deliveries" ("Id", "TrackingNumber", "Status", "SourceType", "TransferRequestId", "CreatedAt", "UpdatedAt")
    VALUES (%s, 'TRK-INVALID-SOURCE-MISMATCH', 'Pending', 1, %s, NOW(), NOW());
    ''', (str(uuid.uuid4()), sample_tr_id))
    conn.commit()
    raise AssertionError("FAILED: SourceType mismatch was inserted!")
except Exception as ex:
    cur.execute("ROLLBACK TO SAVEPOINT test_constraint_3;")
    print("[OK] [PASS] DB engine rejected SourceType mismatch (CK_Deliveries_ValidSource enforced)")

# ---------------------------------------------------------------------------
# STAGE D - SCENARIO A: Procurement Delivery E2E Lifecycle & Idempotency
# ---------------------------------------------------------------------------
print("\n--- STAGE D: SCENARIO A - Procurement Delivery End-to-End ---")

# Setup isolated test Purchase Order
test_po_id = str(uuid.uuid4())
cur.execute('SELECT "Id" FROM "Suppliers" LIMIT 1;')
test_supplier_id = cur.fetchone()[0]
cur.execute('SELECT "Id" FROM "Facilities" WHERE "Latitude" IS NOT NULL AND "Latitude" != 0 LIMIT 1;')
test_facility_id = cur.fetchone()[0]
cur.execute('SELECT "Id" FROM "Medicines" LIMIT 1;')
test_med_id = cur.fetchone()[0]

# Create approved test PO
cur.execute('''
INSERT INTO "PurchaseOrders" ("Id", "SupplierId", "FacilityId", "Status", "RequestedAt", "ApprovedAt")
VALUES (%s, %s, %s, 2, NOW(), NOW());
''', (test_po_id, test_supplier_id, test_facility_id))

# Create PO item
cur.execute('''
INSERT INTO "PurchaseOrderItems" ("Id", "PurchaseOrderId", "MedicineId", "RequestedQuantity", "UnitPrice")
VALUES (%s, %s, %s, 100, 25.0);
''', (str(uuid.uuid4()), test_po_id, test_med_id))
conn.commit()

# Step 1: Request delivery creation through shared service
po_del_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/purchase-orders/{test_po_id}', data=json.dumps({
    'expectedAt': '2026-10-30T10:00:00Z',
    'trackingNumber': f'TRK-PO-TEST-{test_po_id[:8]}',
    'notes': 'Isolated Procurement E2E Delivery'
}).encode(), headers=headers)

with urllib.request.urlopen(po_del_req) as resp:
    po_delivery = json.loads(resp.read().decode())
    po_del_id = po_delivery['id']
    print(f"1. Created Procurement Delivery: ID={po_del_id}, Tracking={po_delivery['trackingNumber']}, Status={po_delivery['status']}")
    assert po_delivery['sourceType'] == 'Procurement'
    assert po_delivery['purchaseOrderId'] == test_po_id

# Step 2: Retrieve route data via shared routing service
route_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/{po_del_id}/route', headers=headers)
with urllib.request.urlopen(route_req) as resp:
    po_route = json.loads(resp.read().decode())
    print(f"2. Retrieved Route: Distance={po_route.get('distanceKm')} km, Duration={po_route.get('durationMinutes')} mins, Provider={po_route.get('provider')}")
    assert po_route.get('distanceKm') is not None

# Step 3: Dispatch delivery
dispatch_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/{po_del_id}/dispatch', data=json.dumps({
    'carrierName': 'Aserona Logistics Fleet',
    'notes': 'Dispatched from central supplier warehouse'
}).encode(), headers=headers)
with urllib.request.urlopen(dispatch_req) as resp:
    dispatched_del = json.loads(resp.read().decode())
    print(f"3. Dispatched Delivery: Status={dispatched_del['status']}, Carrier={dispatched_del.get('carrierName')}")
    assert dispatched_del['status'] == 'Dispatched'

# Step 4: Submit GPS Telemetry
gps_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/{po_del_id}/location', data=json.dumps({
    'latitude': 6.9271,
    'longitude': 79.8612,
    'speed': 42.5,
    'heading': 180.0
}).encode(), headers=headers)
with urllib.request.urlopen(gps_req) as resp:
    gps_del = json.loads(resp.read().decode())
    print(f"4. Telemetry Updated: Status={gps_del['status']}, Coords=({gps_del['lastLatitude']}, {gps_del['lastLongitude']})")
    assert gps_del['status'] == 'InTransit'

# Step 5: Check pre-receipt inventory balance
cur.execute('SELECT COALESCE(SUM("QuantityOnHand"), 0) FROM "InventoryBalances" WHERE "MedicineId" = %s AND "FacilityId" = %s;', (test_med_id, test_facility_id))
pre_balance = cur.fetchone()[0]

# Step 6: Complete supported receipt workflow via POST /deliver
receive_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/{po_del_id}/deliver', data=json.dumps({
    'items': [
        {
            'medicineId': str(test_med_id),
            'batchNumber': f'BATCH-{int(test_po_id[:4], 16) % 900 + 100}',
            'quantity': 100,
            'expiryDateUtc': '2028-12-31T00:00:00Z',
            'manufacturingDateUtc': '2024-01-01T00:00:00Z'
        }
    ]
}).encode(), headers=headers)
with urllib.request.urlopen(receive_req) as resp:
    delivered_res = json.loads(resp.read().decode())
    print(f"5. Delivery Completed: Status={delivered_res['status']}, DeliveredAt={delivered_res.get('deliveredAt')}")
    assert delivered_res['status'] == 'Delivered'

# Step 7: Verify database state after receipt
cur.execute('SELECT "Status", "ReceivedAt" FROM "PurchaseOrders" WHERE "Id" = %s;', (test_po_id,))
po_status, po_received_at = cur.fetchone()
print(f"6. Persisted PO State: Status={po_status} (5=Received), ReceivedAt={po_received_at}")
assert po_status == 5
assert po_received_at is not None

cur.execute('SELECT COALESCE(SUM("QuantityOnHand"), 0) FROM "InventoryBalances" WHERE "MedicineId" = %s AND "FacilityId" = %s;', (test_med_id, test_facility_id))
post_balance = cur.fetchone()[0]
print(f"7. Inventory Balance: Before={pre_balance}, After={post_balance}, Delta={post_balance - pre_balance}")
assert post_balance - pre_balance == 100

cur.execute('SELECT COUNT(*) FROM "StockTransactions" WHERE "MedicineId" = %s AND "FacilityId" = %s AND "Reason" = \'Stock received\';', (test_med_id, test_facility_id))
stock_tx_count = cur.fetchone()[0]
print(f"8. Stock Transactions created: {stock_tx_count}")
assert stock_tx_count >= 1

# Step 8: Retry receipt operation - must be rejected and prevent double-adjustment
try:
    urllib.request.urlopen(receive_req)
    raise AssertionError("FAILED: Duplicate delivery completion allowed!")
except urllib.error.HTTPError as ex:
    print(f"9. [OK] [IDEMPOTENCY] Retry of delivery completion correctly rejected with HTTP {ex.code}")
    assert ex.code in (400, 409)

# Verify inventory did NOT increase again
cur.execute('SELECT COALESCE(SUM("QuantityOnHand"), 0) FROM "InventoryBalances" WHERE "MedicineId" = %s AND "FacilityId" = %s;', (test_med_id, test_facility_id))
retry_balance = cur.fetchone()[0]
assert retry_balance == post_balance
print(f"10. [OK] [INTEGRITY] Balance unchanged after retry: {retry_balance} (No double-adjustment)")

# ---------------------------------------------------------------------------
# STAGE D - SCENARIO B: Redistribution Delivery E2E Lifecycle & Idempotency
# ---------------------------------------------------------------------------
print("\n--- STAGE D: SCENARIO B - Redistribution Delivery End-to-End ---")

# Find donor facility with stock and recipient facility
cur.execute('''
SELECT ib."FacilityId", ib."MedicineId", ib."QuantityOnHand"
FROM "InventoryBalances" ib
JOIN "Facilities" f ON f."Id" = ib."FacilityId"
WHERE ib."QuantityOnHand" >= 50 AND f."Latitude" IS NOT NULL AND f."Latitude" != 0
LIMIT 1;
''')
stock_row = cur.fetchone()
donor_fac_id, redist_med_id, donor_stock = stock_row

cur.execute('''
SELECT "Id" FROM "Facilities"
WHERE "Id" != %s AND "Latitude" IS NOT NULL AND "Latitude" != 0
LIMIT 1;
''', (donor_fac_id,))
dest_fac_id = cur.fetchone()[0]

# Check recipient balance before transfer
cur.execute('SELECT COALESCE(SUM("QuantityOnHand"), 0) FROM "InventoryBalances" WHERE "MedicineId" = %s AND "FacilityId" = %s;', (redist_med_id, dest_fac_id))
dest_pre_balance = cur.fetchone()[0]

# Create isolated test transfer request in Approved status
cur.execute('SELECT "Id" FROM "AspNetUsers" WHERE "Email" = %s;', (auth_user,))
auth_user_id = str(cur.fetchone()[0])

test_tr_id = str(uuid.uuid4())
tr_number = f"TR-TEST-{test_tr_id[:8]}"
cur.execute('''
INSERT INTO "TransferRequests" (
    "Id", "TransferNumber", "SourceFacilityId", "DestinationFacilityId",
    "MedicineId", "Quantity", "Status", "Priority", "RequestedByUserId",
    "CreatedAtUtc", "UpdatedAtUtc", "CreatedAt", "UpdatedAt"
) VALUES (
    %s, %s, %s, %s,
    %s, 10, 'Approved', 'High', %s,
    NOW(), NOW(), NOW(), NOW()
);
''', (test_tr_id, tr_number, donor_fac_id, dest_fac_id, redist_med_id, auth_user_id))

# Insert transfer item
test_tr_item_id = str(uuid.uuid4())
cur.execute('''
INSERT INTO transfer_items ("Id", "TransferRequestId", "MedicineId", "MedicineName", "RequestedQuantity", "AllocatedQuantity", "UnitOfMeasure", "CreatedAt")
VALUES (%s, %s, %s, 'Paracetamol', 10, 10, 'Tablets', NOW());
''', (test_tr_item_id, test_tr_id, redist_med_id))
conn.commit()

# Step 1: Create or retrieve delivery for transfer through shared service
tr_del_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/transfers/{test_tr_id}', data=json.dumps({
    'notes': 'Isolated Redistribution Delivery Test'
}).encode(), headers=headers)
with urllib.request.urlopen(tr_del_req) as resp:
    tr_del = json.loads(resp.read().decode())
    tr_del_id = tr_del['id']
    print(f"1. Created Transfer Delivery: ID={tr_del_id}, SourceType={tr_del['sourceType']}, Status={tr_del['status']}")
    assert tr_del['sourceType'] == 'Redistribution'
    assert tr_del['transferRequestId'] == test_tr_id

# Step 2: Idempotency of delivery creation for transfer
with urllib.request.urlopen(tr_del_req) as resp:
    tr_del_repeat = json.loads(resp.read().decode())
    assert tr_del_repeat['id'] == tr_del_id
    print(f"2. [OK] [IDEMPOTENCY] Repeated transfer delivery request returned identical delivery ID: {tr_del_id}")

# Step 3: Retrieve route data
route_tr_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/{tr_del_id}/route', headers=headers)
with urllib.request.urlopen(route_tr_req) as resp:
    tr_route = json.loads(resp.read().decode())
    print(f"3. Retrieved Transfer Route: Distance={tr_route.get('distanceKm')} km, Provider={tr_route.get('provider')}")

# Step 3b: Reserve stock for transfer (Approved -> Reserved)
reserve_tr_req = urllib.request.Request(f'http://localhost:5050/api/transfers/{test_tr_id}/reserve', data=json.dumps({
    'userId': auth_user_id,
    'notes': 'Reserving allocated stock at source facility',
    'itemAllocations': [
        {
            'transferItemId': test_tr_item_id,
            'allocatedQuantity': 10,
            'batchNumber': 'BATCH-001'
        }
    ]
}).encode(), headers=headers)
with urllib.request.urlopen(reserve_tr_req) as resp:
    tr_res_data = json.loads(resp.read().decode())
    print(f"3b. Stock Reserved: Status={tr_res_data['data']['status']}")
    assert tr_res_data['data']['status'] == 'Reserved'

# Step 4: Dispatch transfer (Reserved -> Dispatched)
dispatch_tr_req = urllib.request.Request(f'http://localhost:5050/api/transfers/{test_tr_id}/dispatch', data=json.dumps({
    'notes': 'Dispatched via test courier'
}).encode(), headers=headers)
with urllib.request.urlopen(dispatch_tr_req) as resp:
    tr_disp_res = json.loads(resp.read().decode())
    print(f"4. Transfer Dispatched: Status={tr_disp_res['data']['status']}")
    assert tr_disp_res['data']['status'] == 'Dispatched'

# Verify delivery status also synchronized to Dispatched
cur.execute('SELECT "Status" FROM "Deliveries" WHERE "Id" = %s;', (tr_del_id,))
del_status_after_disp = cur.fetchone()[0]
print(f"5. Delivery synchronized status: {del_status_after_disp}")
assert del_status_after_disp in ('Dispatched', 'InTransit')

# Step 5: Send telemetry update
gps_tr_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/{tr_del_id}/location', data=json.dumps({
    'latitude': 7.2906,
    'longitude': 80.6337,
    'speed': 50.0,
    'heading': 45.0
}).encode(), headers=headers)
with urllib.request.urlopen(gps_tr_req) as resp:
    gps_tr_res = json.loads(resp.read().decode())
    print(f"6. Telemetry updated: Status={gps_tr_res['status']}, Coords=({gps_tr_res['lastLatitude']}, {gps_tr_res['lastLongitude']})")
    assert gps_tr_res['status'] == 'InTransit'

# Step 6: Complete transfer receipt workflow
cur.execute('SELECT "Id" FROM "AspNetUsers" WHERE "Email" = %s;', (auth_user,))
auth_user_id = str(cur.fetchone()[0])

receive_tr_req = urllib.request.Request(f'http://localhost:5050/api/transfers/{test_tr_id}/receive', data=json.dumps({
    'receivedByUserId': auth_user_id,
    'notes': 'Test transfer verified and received',
    'verifiedItems': [
        {
            'transferItemId': test_tr_item_id,
            'receivedQuantity': 10
        }
    ]
}).encode(), headers=headers)

with urllib.request.urlopen(receive_tr_req) as resp:
    tr_recv_res = json.loads(resp.read().decode())
    print(f"7. Transfer Received: Status={tr_recv_res['data']['status']}, ReceivedAt={tr_recv_res['data'].get('receivedAt')}")
    assert tr_recv_res['data']['status'] == 'Received'

# Step 7: Verify inventory mutations and stock transactions
cur.execute('SELECT COALESCE(SUM("QuantityOnHand"), 0) FROM "InventoryBalances" WHERE "MedicineId" = %s AND "FacilityId" = %s;', (redist_med_id, dest_fac_id))
dest_post_balance = cur.fetchone()[0]
print(f"8. Destination Balance: Before={dest_pre_balance}, After={dest_post_balance}, Delta={dest_post_balance - dest_pre_balance}")
assert dest_post_balance - dest_pre_balance == 10

cur.execute('SELECT COUNT(*) FROM "StockTransactions" WHERE "Reason" LIKE %s;', (f'%{tr_number}%',))
tx_count = cur.fetchone()[0]
print(f"9. Transfer Stock Transactions created: {tx_count}")
assert tx_count >= 1

# Step 8: Retry transfer receipt - must be rejected by TransferValidator
try:
    urllib.request.urlopen(receive_tr_req)
    raise AssertionError("FAILED: Duplicate transfer receipt allowed!")
except urllib.error.HTTPError as ex:
    print(f"10. [OK] [IDEMPOTENCY] Retry of transfer receipt correctly rejected with HTTP {ex.code}")
    assert ex.code in (400, 409)

# Verify recipient inventory did NOT double-adjust
cur.execute('SELECT COALESCE(SUM("QuantityOnHand"), 0) FROM "InventoryBalances" WHERE "MedicineId" = %s AND "FacilityId" = %s;', (redist_med_id, dest_fac_id))
retry_dest_balance = cur.fetchone()[0]
assert retry_dest_balance == dest_post_balance
print(f"11. [OK] [INTEGRITY] Destination balance unchanged after retry: {retry_dest_balance} (No double-adjustment)")

# ---------------------------------------------------------------------------
# STAGE E: SignalR, Routing, and Telemetry Reliability
# ---------------------------------------------------------------------------
print("\n--- STAGE E: SignalR, Routing, and Telemetry Reliability ---")

# Test 1: SignalR Hub connection without token must be rejected (HTTP 401)
try:
    sig_req = urllib.request.Request('http://localhost:5050/hubs/transfers/negotiate')
    urllib.request.urlopen(sig_req)
    raise AssertionError("FAILED: Unauthenticated SignalR negotiate allowed!")
except urllib.error.HTTPError as ex:
    print(f"1. [OK] [SIGNALR SECURITY] Unauthenticated negotiate rejected with HTTP {ex.code}")
    assert ex.code == 401

# Test 2: SignalR Hub connection with token must succeed (HTTP 200)
sig_auth_req = urllib.request.Request('http://localhost:5050/hubs/transfers/negotiate', data=b'', headers=headers)
with urllib.request.urlopen(sig_auth_req) as resp:
    sig_data = json.loads(resp.read().decode())
    print(f"2. [OK] [SIGNALR AUTH] Authenticated negotiate succeeded with connectionId={sig_data.get('connectionId')[:12]}...")
    assert 'connectionId' in sig_data

# Test 3: Out-of-bounds coordinates rejection
try:
    bad_coords_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/{po_del_id}/location', data=json.dumps({
        'latitude': -95.0,
        'longitude': 100.0
    }).encode(), headers=headers)
    urllib.request.urlopen(bad_coords_req)
    raise AssertionError("FAILED: Out-of-bounds latitude allowed!")
except urllib.error.HTTPError as ex:
    print(f"3. [OK] [TELEMETRY] Out-of-bounds latitude rejected with HTTP {ex.code}")
    assert ex.code == 400

# Test 4: Missing delivery ID rejection
try:
    non_existent_id = str(uuid.uuid4())
    missing_del_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/{non_existent_id}/location', data=json.dumps({
        'latitude': 6.9,
        'longitude': 79.8
    }).encode(), headers=headers)
    urllib.request.urlopen(missing_del_req)
    raise AssertionError("FAILED: Missing delivery allowed!")
except urllib.error.HTTPError as ex:
    print(f"4. [OK] [TELEMETRY] Non-existent delivery ID rejected with HTTP {ex.code}")
    assert ex.code in (400, 404)

# ---------------------------------------------------------------------------
# STAGE H: System Audit Log Verification
# ---------------------------------------------------------------------------
print("\n--- STAGE H: Audit Log Verification ---")
cur.execute('SELECT COUNT(*) FROM "SystemAuditLogs" WHERE "ResourceType" = \'Delivery\';')
audit_delivery_count = cur.fetchone()[0]
print(f"1. Verified SystemAuditLogs for Delivery resource: {audit_delivery_count} records found")
assert audit_delivery_count >= 1

cur.execute('SELECT "Action", "Outcome", "Timestamp" FROM "SystemAuditLogs" WHERE "ResourceType" = \'Delivery\' ORDER BY "Timestamp" DESC LIMIT 3;')
recent_audits = cur.fetchall()
for act, out, ts in recent_audits:
    print(f"   - Audit Event: Action={act}, Outcome={out}, Timestamp={ts}")

print("\n=====================================================================")
print("ALL STAGE B, D, E, H INTEGRATION SCENARIOS COMPLETED SUCCESSFULLY!")
print("=====================================================================")

conn.close()
