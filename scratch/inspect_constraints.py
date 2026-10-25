import psycopg

conn = psycopg.connect('host=localhost port=5430 dbname=aserona user=aserona password=aserona_dev_password')
cur = conn.cursor()

# Get constraints
cur.execute('''
SELECT conname, contype, pg_get_constraintdef(oid)
FROM pg_constraint
WHERE conrelid = '"Deliveries"'::regclass;
''')
print('=== CONSTRAINTS ===')
for row in cur.fetchall():
    print(f"Name: {row[0]}, Type: {row[1]}, Def: {row[2]}")

# Get indexes
cur.execute('''
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'Deliveries';
''')
print('\n=== INDEXES ===')
for row in cur.fetchall():
    print(f"Index: {row[0]}")
    print(f"  Def: {row[1]}")

conn.close()
