import psycopg

conn = psycopg.connect('host=localhost port=5430 dbname=aserona user=aserona password=aserona_dev_password')
cur = conn.cursor()

# Check if constraint exists
cur.execute('''
SELECT conname FROM pg_constraint WHERE conname = 'CK_Deliveries_ValidSource';
''')
exists = cur.fetchone()

if not exists:
    print("Adding CK_Deliveries_ValidSource check constraint...")
    cur.execute('''
    ALTER TABLE "Deliveries"
    ADD CONSTRAINT "CK_Deliveries_ValidSource"
    CHECK (
      ("PurchaseOrderId" IS NOT NULL AND "TransferRequestId" IS NULL AND "SourceType" = 1) OR
      ("TransferRequestId" IS NOT NULL AND "PurchaseOrderId" IS NULL AND "SourceType" = 2)
    );
    ''')
    conn.commit()
    print("Constraint CK_Deliveries_ValidSource added successfully!")
else:
    print("Constraint CK_Deliveries_ValidSource already exists.")

conn.close()
