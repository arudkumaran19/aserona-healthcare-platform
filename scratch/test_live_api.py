import urllib.request
import json
import psycopg

conn = psycopg.connect('host=localhost port=5430 dbname=aserona user=aserona password=aserona_dev_password')
cur = conn.cursor()
cur.execute('SELECT "Email" FROM "AspNetUsers"')
users = [r[0] for r in cur.fetchall()]
print('Existing users:', users)

# Let's test login with admin / coordinator user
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
                    print(f'Logged in successfully as {u} with {p}')
                    break
        except Exception:
            pass
    if token:
        break

if not token:
    print('Could not login with default passwords. Let us check SeedData.')
else:
    # Test GET /api/deliveries
    req = urllib.request.Request('http://localhost:5050/api/deliveries', headers={
        'Authorization': f'Bearer {token}'
    })
    with urllib.request.urlopen(req) as resp:
        del_data = json.loads(resp.read().decode())
        print('GET /api/deliveries response:', del_data)

    # Check active purchase orders
    cur.execute('SELECT "Id", "Status" FROM "PurchaseOrders" LIMIT 5')
    pos = cur.fetchall()
    print('PurchaseOrders:', pos)

    # Check active transfer requests
    cur.execute('SELECT "Id", "Status", "TransferNumber" FROM "TransferRequests" LIMIT 5')
    trs = cur.fetchall()
    print('TransferRequests:', trs)

    if trs:
        tr_id = str(trs[0][0])
        print(f'Testing CreateForTransferAsync via POST /api/deliveries/transfers/{tr_id}...')
        req = urllib.request.Request(f'http://localhost:5050/api/deliveries/transfers/{tr_id}', data=json.dumps({
            'notes': 'Phase 8 test transfer delivery'
        }).encode(), headers={
            'Content-Type': 'application/json',
            'Authorization': f'Bearer {token}'
        })
        with urllib.request.urlopen(req) as resp:
            created_del = json.loads(resp.read().decode())
            print('Created Transfer Delivery:', created_del)
            del_id = created_del['id']

            # Test live GPS update via POST /api/deliveries/{del_id}/location
            print(f'Testing GPS telemetry via POST /api/deliveries/{del_id}/location...')
            loc_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/{del_id}/location', data=json.dumps({
                'latitude': 6.9350,
                'longitude': 79.8700,
                'speed': 45.2,
                'heading': 120.0
            }).encode(), headers={
                'Content-Type': 'application/json',
                'Authorization': f'Bearer {token}'
            })
            with urllib.request.urlopen(loc_req) as loc_resp:
                updated_del = json.loads(loc_resp.read().decode())
                print('Updated GPS Delivery:', updated_del)

            # Test route retrieval via GET /api/deliveries/{del_id}/route
            print(f'Testing route retrieval via GET /api/deliveries/{del_id}/route...')
            route_req = urllib.request.Request(f'http://localhost:5050/api/deliveries/{del_id}/route', headers={
                'Authorization': f'Bearer {token}'
            })
            with urllib.request.urlopen(route_req) as route_resp:
                route_data = json.loads(route_resp.read().decode())
                print('Retrieved Route:', route_data.get('distanceKm'), 'km, Provider:', route_data.get('provider'))
