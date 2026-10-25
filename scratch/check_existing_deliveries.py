import psycopg

conn = psycopg.connect('host=localhost port=5430 dbname=aserona user=aserona password=aserona_dev_password')
cur = conn.cursor()

cur.execute('''
SELECT "Id", "TrackingNumber", "SourceType", "PurchaseOrderId", "TransferRequestId", "Status"
FROM "Deliveries";
''')
rows = cur.fetchall()
print(f"Total deliveries: {len(rows)}")
for r in rows:
    print(r)

# Check for violations of the proposed constraint
cur.execute('''
SELECT count(*)
FROM "Deliveries"
WHERE NOT (
  ("PurchaseOrderId" IS NOT NULL AND "TransferRequestId" IS NULL AND "SourceType" = 1) OR
  ("TransferRequestId" IS NOT NULL AND "PurchaseOrderId" IS NULL AND "SourceType" = 2)
);
''')
violations = cur.fetchone()[0]
print(f"\nViolations of exclusive valid source constraint: {violations}")

conn.close()
