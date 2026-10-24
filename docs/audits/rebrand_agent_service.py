import os, shutil

root = r'c:\Users\arudk\Downloads\aserona'
agent_dir = os.path.join(root, 'agent-service')

# 1. Rename src/aserona_agents -> src/aserona_agents
src_old = os.path.join(agent_dir, 'src', 'aserona_agents')
src_new = os.path.join(agent_dir, 'src', 'aserona_agents')
if os.path.exists(src_old):
    if os.path.exists(src_new):
        shutil.rmtree(src_new)
    os.rename(src_old, src_new)
    print(f"Renamed {src_old} -> {src_new}")

# 2. Remove old egg-info if exists
egg_info = os.path.join(agent_dir, 'src', 'aserona_agents.egg-info')
if os.path.exists(egg_info):
    shutil.rmtree(egg_info)
    print(f"Removed {egg_info}")

# 3. Content replacements across agent-service and root scripts
target_dirs = [agent_dir, os.path.join(root, 'tests')]
target_files = [os.path.join(root, 'start-agent.cmd'), os.path.join(root, 'tests.py')]

def update_file(filepath):
    try:
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
    except Exception:
        return
    
    orig = content
    # Python imports and module names
    content = content.replace('aserona_agents', 'aserona_agents')
    content = content.replace('ASERONA_API_BASE_URL', 'ASERONA_API_BASE_URL')
    content = content.replace('aserona_api_base_url', 'aserona_api_base_url')
    content = content.replace('Aserona Agent Service', 'Aserona Agent Service')
    content = content.replace('Aserona backend', 'Aserona backend')
    content = content.replace('Aserona', 'Aserona')
    content = content.replace('aserona', 'aserona')
    
    if content != orig:
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)
        print(f"Updated {filepath}")

for tdir in target_dirs:
    for dirpath, dirnames, filenames in os.walk(tdir):
        if any(ex in dirpath for ex in ['.venv', '__pycache__', '.pytest_cache', 'egg-info']):
            continue
        for fn in filenames:
            if fn.endswith(('.py', '.ipynb', '.md', '.txt', '.example', 'Dockerfile')):
                update_file(os.path.join(dirpath, fn))

for tf in target_files:
    if os.path.exists(tf):
        update_file(tf)

print("Agent-service rebranding complete!")
