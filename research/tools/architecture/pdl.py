# Work script copied from the architecture batch (2026-12-16). Runs in the work venv
# /workspace/davis-islands/work/architecture/venv (shapely, laspy, pyproj, numpy). Inputs and outputs live in that work dir,
# not in Git. Keys are read from the environment by name only.
import sys, os, urllib.request, time
from concurrent.futures import ThreadPoolExecutor
u, fn, size = sys.argv[1], sys.argv[2], int(sys.argv[3])
CH = 8*1024*1024
os.makedirs(fn + '.parts', exist_ok=True)
def job(i):
    p = fn + '.parts/%05d' % i
    a = i*CH; b = min(size, a+CH) - 1
    if os.path.exists(p) and os.path.getsize(p) == b-a+1: return
    for k in range(8):
        try:
            d = urllib.request.urlopen(urllib.request.Request(u, headers={'Range': 'bytes=%d-%d' % (a, b)}), timeout=300).read()
            if len(d) == b-a+1:
                open(p, 'wb').write(d); return
        except Exception as e: time.sleep(3)
n = (size + CH - 1)//CH
with ThreadPoolExecutor(int(sys.argv[4]) if len(sys.argv) > 4 else 12) as ex: list(ex.map(job, range(n)))
ok = all(os.path.exists(fn + '.parts/%05d' % i) for i in range(n))
if ok:
    with open(fn, 'wb') as o:
        for i in range(n): o.write(open(fn + '.parts/%05d' % i, 'rb').read())
print('DONE' if ok else 'INCOMPLETE', fn)
