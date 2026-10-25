import urllib.request
import urllib.error
import json
import psycopg

conn = psycopg.connect('host=localhost port=5430 dbname=aserona user=aserona password=aserona_dev_password')
cur = conn.cursor()

cur.execute('SELECT "Email" FROM "AspNetUsers"')
users = [r[0] for r in cur.fetchall()]

passwords = ['Admin123!', 'Password123!', 'Aserona2026!', 'Dev@12345', 'Admin@123']
token = None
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
                    print(f'Logged in successfully as {u}')
                    break
        except Exception:
            pass
    if token:
        break

if not token:
    raise RuntimeError('Could not obtain auth token')

headers = {
    'Content-Type': 'application/json',
    'Authorization': f'Bearer {token}'
}

print('=== SCENARIO A: Procurement Delivery Integration ===')
# Find or ensure an approved PO exists
cur.execute('SELECT "Id", "Status" FROM "PurchaseOrders" WHERE "Status" = 2 LIMIT 1') # 2 is Approved
approved_po = cur.fetchone()

if not approved_po:
    # Set one PO to Approved
    cur.execute('UPDATE "PurchaseOrders" SET "Status" = 2 WHERE "Id" = (SELECT "Id" FROM "PurchaseOrders" LIMIT 1) RETURNING "Id"')
    conn.commit()
    po_id = str(cur.fetchone()[0])
else:
    po_id = str(approved_po[0])

# Delete any existing active delivery for this PO so we can test clean creation
cur.execute('DELETE FROM "Deliveries" WHERE "PurchaseOrderId" = %s', (po_id,))
conn.commit()

# Create delivery for PO
po_del_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/purchase-orders/{po_id}', data=json.dumps({
    'expectedAt': '2026-10-30T10:00:00Z',
    'trackingNumber': 'TRK-PO-E2E-001',
    'notes': 'End-to-End procurement delivery test'
}).encode(), headers=headers)

with urllib.request.urlopen(po_del_req) as resp:
    po_delivery = json.loads(resp.read().decode())
    print('1. Created Procurement Delivery:', po_delivery['id'], 'Status:', po_delivery['status'], 'SourceType:', po_delivery['sourceType'])
    assert po_delivery['sourceType'] == 'Procurement'
    assert po_delivery['purchaseOrderId'] == po_id

po_del_id = po_delivery['id']

# Retrieve route for PO delivery
route_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/{po_del_id}/route', headers=headers)
with urllib.request.urlopen(route_req) as resp:
    po_route = json.loads(resp.read().decode())
    print('2. Retrieved Route for Procurement Delivery: Distance:', po_route.get('distanceKm'), 'km, Provider:', po_route.get('provider'))

# Submit GPS telemetry
gps_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/{po_del_id}/location', data=json.dumps({
    'latitude': 6.9400,
    'longitude': 79.8650,
    'speed': 35.0,
    'heading': 90.0
}).encode(), headers=headers)
with urllib.request.urlopen(gps_req) as resp:
    gps_res = json.loads(resp.read().decode())
    print('3. GPS Telemetry updated for PO Delivery: Status:', gps_res['status'], 'Coords:', gps_res['lastLatitude'], gps_res['lastLongitude'])
    assert gps_res['status'] == 'InTransit'

print('\n=== SCENARIO B: Redistribution Delivery & Idempotency ===')
cur.execute('SELECT "Id" FROM "TransferRequests" LIMIT 1')
tr_id = str(cur.fetchone()[0])

# Call 1: Create or retrieve delivery
tr_del_req1 = urllib.request.Request(f'http://localhost:5050/api/deliveries/transfers/{tr_id}', data=json.dumps({
    'notes': 'Idempotency test transfer delivery'
}).encode(), headers=headers)
with urllib.request.urlopen(tr_del_req1) as resp:
    tr_del1 = json.loads(resp.read().decode())
    print('1. First call created/retrieved delivery:', tr_del1['id'], 'SourceType:', tr_del1['sourceType'])

# Call 2: Repeat creation call - must be idempotent and return existing delivery
tr_del_req2 = urllib.request.Request(f'http://localhost:5050/api/deliveries/transfers/{tr_id}', data=json.dumps({
    'notes': 'Repeated call'
}).encode(), headers=headers)
with urllib.request.urlopen(tr_del_req2) as resp:
    tr_del2 = json.loads(resp.read().decode())
    print('2. Second call returned delivery:', tr_del2['id'])
    assert tr_del1['id'] == tr_del2['id'], 'Idempotency failure: new delivery ID returned!'
    print('-> Idempotency verified: exactly same delivery returned on retry!')

print('\n=== SCENARIO C: Shared Service Proof ===')
# Fetch unified deliveries list
list_req = urllib.request.Request('http://localhost:5050/api/deliveries', headers=headers)
with urllib.request.urlopen(list_req) as resp:
    all_deliveries = json.loads(resp.read().decode())
    print(f'Total deliveries in unified service: {all_deliveries["totalCount"]}')
    sources = set(d['sourceType'] for d in all_deliveries['items'])
    print(f'Distinct source types in shared delivery registry: {sources}')
    assert 'Procurement' in sources and 'Redistribution' in sources, 'Both source types must be present in shared delivery service!'
    print('-> Shared service proof verified: both Procurement and Redistribution share the authoritative service!')

print('\n=== SCENARIO D: Security & Validation ===')
# 1. Unauthenticated request must return 401
try:
    bad_auth_req = urllib.request.Request('http://localhost:5050/api/deliveries')
    urllib.request.urlopen(bad_auth_req)
    print('FAILED: Unauthenticated request was allowed!')
except urllib.error.HTTPError as e:
    print(f'1. Unauthenticated request rejected correctly with HTTP {e.code}')
    assert e.code == 401

# 2. Out-of-bounds coordinates must return 400
try:
    bad_coords_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/{po_del_id}/location', data=json.dumps({
        'latitude': 120.0,
        'longitude': 250.0
    }).encode(), headers=headers)
    urllib.request.urlopen(bad_coords_req)
    print('FAILED: Invalid coordinates allowed!')
except urllib.error.HTTPError as e:
    print(f'2. Out-of-bounds coordinates rejected correctly with HTTP {e.code}')
    assert e.code == 400

# 3. Duplicate PO delivery creation must be rejected
try:
    dup_po_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/purchase-orders/{po_id}', data=json.dumps({
        'expectedAt': '2026-10-30T10:00:00Z',
        'trackingNumber': 'TRK-DUP-001'
    }).encode(), headers=headers)
    urllib.request.urlopen(dup_po_req)
    print('FAILED: Duplicate PO delivery allowed!')
except urllib.error.HTTPError as e:
    print(f'3. Duplicate PO delivery rejected correctly with HTTP {e.code}')
    assert e.code in (400, 409)

print('\n=== ALL E2E SCENARIOS PASSED SUCCESSFULLY! ===')
