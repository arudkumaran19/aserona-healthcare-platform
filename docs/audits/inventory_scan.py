import os, re

root = r'c:\Users\arudk\Downloads\aserona'
exclude_dirs = {
    '.git', 'node_modules', '.venv', 'bin', 'obj', '.dart_tool', 
    '__pycache__', '.pytest_cache', 'build', 'dist', '.agents', '.idea'
}

named_matches = []
content_matches = {}

pattern = re.compile(r'aserona', re.IGNORECASE)

for dirpath, dirnames, filenames in os.walk(root):
    dirnames[:] = [d for d in dirnames if d not in exclude_dirs]
    rel_dir = os.path.relpath(dirpath, root)
    if rel_dir != '.':
        for d in dirnames:
            if pattern.search(d):
                named_matches.append(('DIR', os.path.relpath(os.path.join(dirpath, d), root)))
    for f in filenames:
        full_path = os.path.join(dirpath, f)
        rel_path = os.path.relpath(full_path, root)
        if pattern.search(f):
            named_matches.append(('FILE', rel_path))
        # Skip binary / non-text
        if not (f.endswith(('.png', '.ico', '.jpg', '.jpeg', '.woff', '.woff2', '.ttf', '.eot', '.dll', '.exe', '.pdb'))):
            try:
                with open(full_path, 'r', encoding='utf-8', errors='ignore') as fp:
                    count = sum(1 for line in fp if pattern.search(line))
                    if count > 0:
                        content_matches[rel_path] = count
            except Exception:
                pass

output_path = r'c:\Users\arudk\Downloads\aserona\docs\audits\inventory_scan.txt'
with open(output_path, 'w', encoding='utf-8') as out:
    out.write('=== NAMED MATCHES ===\n')
    for kind, path in named_matches:
        out.write(f'{kind}: {path}\n')
    out.write(f'\n=== CONTENT MATCHES: {len(content_matches)} files ===\n')
    for path, count in sorted(content_matches.items()):
        out.write(f'{path} ({count})\n')

print(f'Done! Found {len(named_matches)} named matches and {len(content_matches)} content files.')
