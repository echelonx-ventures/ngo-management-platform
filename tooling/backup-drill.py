"""Backup and restore drill: python3 tooling/backup-drill.py <api image>

Runs the same scripts and images as the scheduled backup, against throwaway containers on this computer.
It never connects to a real database or bucket. Exits with 1 if anything fails.
"""
import base64, hashlib, json, os, secrets, subprocess, sys, tempfile, time, urllib.error, urllib.request
from pathlib import Path

IMAGE = sys.argv[1] if len(sys.argv) > 1 else 'vf-api:check'
SCRIPTS = Path(__file__).resolve().parent.parent / 'k8s/base/backup'
TMP = tempfile.TemporaryDirectory(prefix='vf-drill-', ignore_cleanup_errors=True)
W = TMP.name
os.chmod(W, 0o777)
NET = 'vfdrill-' + secrets.token_hex(3)
names, failed = [], []


def ok(n, c, extra=''):
    print(('PASS ' if c else 'FAIL ') + n, extra, flush=True)
    if not c: failed.append(n)


def sh(*a, check=True, inp=None):
    r = subprocess.run(a, capture_output=True, text=True, input=inp)
    if check and r.returncode: raise SystemExit(f"{a[:6]} failed: {(r.stderr or r.stdout)[-600:]}")
    return r
def run(name, image, *opts, cmd=()):
    full = f'{NET}-{name}'; sh('docker', 'run', '-d', '--rm', '--name', full, '--network', NET, '--network-alias', name, *opts, image, *cmd); names.append(full); return full
def psql(host, q, check=True): return sh('docker', 'exec', f'{NET}-{host}', 'PGPASSWORD={PG_PASSWORD}', 'psql', '-U', 'vf', '-d', 'vf', '-AtX', '-v', 'ON_ERROR_STOP=1', '-c', q, check=check)
KEY = base64.b64encode(secrets.token_bytes(32)).decode(); JWT = secrets.token_hex(32)
PG_PASSWORD = os.environ.get('DRILL_PG_PASSWORD', secrets.token_hex(16))
ADMIN_EMAIL = os.environ.get('DRILL_ADMIN_EMAIL', 'admin@example.org')
ADMIN_PASSWORD = os.environ.get('DRILL_ADMIN_PASSWORD', secrets.token_urlsafe(24))
def api(name, db, port, key=KEY):
    run(name, IMAGE, '-p', f'127.0.0.1:{port}:3000', '-e', 'NODE_ENV=development', '-e', f'DATABASE_URL=postgresql://vf:{PG_PASSWORD}@{db}:5432/vf', '-e', 'REDIS_URL=redis://redis:6379', '-e', f'JWT_SECRET={JWT}', '-e', f'ENCRYPTION_KEY={key}', '-e', 'DEFAULT_TENANT_SLUG=vashundhara', '-e', 'WORKER_ENABLED=false')
    for _ in range(40):
        try: urllib.request.urlopen(f'http://localhost:{port}/health/ready', timeout=2); return
        except Exception: time.sleep(1)
    raise SystemExit(name + ' not ready: ' + sh('docker', 'logs', f'{NET}-{name}', check=False).stderr[-500:])
class C:
    def __init__(s, port): s.p = port; s.t = None
    def __call__(s, m, path, body=None, raw=False):
        h = {'content-type': 'application/json'};
        if s.t: h['authorization'] = 'Bearer ' + s.t
        r = urllib.request.Request(f'http://localhost:{s.p}/api/v1/{path}', method=m, headers=h, data=None if body is None else json.dumps(body).encode())
        try:
            with urllib.request.urlopen(r, timeout=60) as x: b = x.read(); return x.status, (b if raw else json.loads(b or b'null'))
        except urllib.error.HTTPError as e: return e.code, e.read()[:300]
    def login(s): st, b = s('POST', 'auth/login', {'email': ADMIN_EMAIL, 'password': ADMIN_PASSWORD}); s.t = b.get('accessToken') if isinstance(b, dict) else None; return st
TABLES = "select string_agg(tablename, ',' order by tablename) from pg_tables where schemaname='public'"
CAT = {
 'triggers': "select sha256(string_agg(pg_get_triggerdef(oid)||tgenabled::text, '|' order by tgrelid::regclass::text, tgname))||count(*) from pg_trigger where not tgisinternal",
 'functions': "select sha256(string_agg(pg_get_functiondef(p.oid), '|' order by p.proname)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and not exists (select 1 from pg_depend d where d.objid=p.oid and d.deptype='e')",
 'constraints': "select sha256(string_agg(conrelid::regclass::text||conname::text||pg_get_constraintdef(oid), '|' order by conrelid::regclass::text, conname)) from pg_constraint where connamespace='public'::regnamespace",
 'indexes': "select sha256(string_agg(indexdef, '|' order by indexname)) from pg_indexes where schemaname='public'",
 'enums': "select sha256(string_agg(t.typname::text||e.enumlabel::text, '|' order by t.typname, e.enumsortorder)) from pg_enum e join pg_type t on t.oid=e.enumtypid",
 'extensions': "select string_agg(extname, ',' order by extname) from pg_extension",
 'columns': "select sha256(string_agg(table_name::text||column_name::text||data_type||is_nullable||coalesce(column_default,''), '|' order by table_name, column_name)) from information_schema.columns where table_schema='public'",
}
def snapshot(h):
    out = {k: psql(h, q).stdout.strip() for k, q in CAT.items()}
    for t in psql(h, TABLES).stdout.strip().split(','):
        out['t:' + t] = psql(h, f"select count(*)||':'||coalesce(md5(string_agg(x::text, '|' order by x::text)),'') from \"{t}\" x").stdout.strip()
    return out
sh('docker', 'network', 'create', NET)
try:
    for d in ('src', 'dst'): run(d, 'postgres:16-alpine', '-e', 'POSTGRES_USER=vf', '-e', f'POSTGRES_PASSWORD={PG_PASSWORD}', '-e', 'POSTGRES_DB=vf')
    run('redis', 'redis:7-alpine'); run('s3', 'localstack/localstack:3.8.1', '-e', 'SERVICES=s3,kms'); time.sleep(25)
    sh('docker', 'run', '--rm', '--network', NET, '-w', '/app/packages/database', '-e', f'DATABASE_URL=postgresql://vf:{PG_PASSWORD}@src:5432/vf', '-e', f'ADMIN_EMAIL={ADMIN_EMAIL}', '-e', f'ADMIN_PASSWORD={ADMIN_PASSWORD}', IMAGE, 'sh', '-c', './node_modules/.bin/prisma migrate deploy && ./node_modules/.bin/tsx prisma/seed.ts && ./node_modules/.bin/tsx prisma/create-admin.ts')
    psql('src', "update tenants set status='ACTIVE' where slug='vashundhara'")
    api('a1', 'src', 54001); c = C(54001); print('login', c.login())
    print('compliance', c('PUT', 'compliance', {'legalName': 'वसुंधरा ट्रस्ट', 'pan': 'AAATA1234A', 'reg80G': '80G/1'})[0], 'account', c('PUT', 'compliance/payment-accounts', {'provider': 'MOCK', 'fund': 'DOMESTIC', 'keyId': 'mock', 'keySecret': 'mock-secret-value', 'webhookSecret': 'mock-webhook-secret', 'isActive': True})[0])
    tid = psql('src', "select id from tenants where slug='vashundhara'").stdout.strip()
    s, b = c('PUT', f'platform/structure/ngos/{tid}/manage/draft', {'rev': 0, 'definition': {'entities': {'donors': {'fields': [{'key': 'ward', 'label': 'Ward', 'type': 'text'}]}}, 'tables': [{'key': 'trips', 'title': 'Trips', 'fields': [{'key': 'town', 'label': 'Town', 'type': 'text'}]}], 'forms': [], 'rules': []}})
    print('structure', s, c('POST', f'platform/structure/ngos/{tid}/manage/publish', {'rev': b['rev']})[0], c('POST', 'records/trips', {'town': 'पुणे'})[0], c('POST', 'donors', {'fullName': 'श्री कृष्ण', 'custom': {'ward': '12'}})[0])
    gift = lambda cl, n: cl('POST', 'donations', {'amountMinor': 150000, 'method': 'BANK_TRANSFER', 'receivedAt': time.strftime('%Y-%m-%dT00:00:00+05:30', time.localtime(time.time() - 86400)), 'donor': {'fullName': n, 'isIndianCitizen': True, 'pan': 'ABCDE1234F'}, 'wants80G': True})
    print('gifts', [gift(c, f'ਗੁਰਪ੍ਰੀਤ {i}')[0] for i in range(25)])
    # An email that has not been sent yet.
    print('waiting email', c('POST', 'auth/password/forgot', {'email': 'boss@example.org'})[0])
    rid = psql('src', "select id from receipts order by seq limit 1").stdout.strip(); st, before = c('GET', f'receipts/{rid}/pdf', raw=True); print('pdf', st)
    sh('docker', 'stop', f'{NET}-a1'); src = snapshot('src'); print('source rows', sum(int(v.split(':')[0]) for k, v in src.items() if k.startswith('t:')), 'tables', sum(k.startswith('t:') for k in src))
    # The scheduled job's own scripts and images, as the same unprivileged user.
    def script(image, name, *env, work=W):
        e = [x for k in env for x in ('-e', k)]
        return sh('docker', 'run', '--rm', '--user', '1000', '--cap-drop', 'ALL', '--network', NET, '-v', f'{work}:/work', '-v', f'{SCRIPTS}:/scripts:ro', *e, '--entrypoint', 'sh', image, f'/scripts/{name}', check=False)
    PG, AWS = 'postgres:16-alpine', 'amazon/aws-cli:2.22.0'
    aws_env = ['HOME=/tmp', 'AWS_ACCESS_KEY_ID=x', 'AWS_SECRET_ACCESS_KEY=x', 'AWS_DEFAULT_REGION=ap-south-1', 'AWS_ENDPOINT_URL=http://s3:4566', 'BACKUP_BUCKET=backups']
    def aws(cmd): return sh('docker', 'run', '--rm', '--user', '1000', '--network', NET, '-v', f'{W}:/work', *[x for k in aws_env for x in ('-e', k)], '--entrypoint', 'sh', AWS, '-c', cmd, check=False)
    aws('aws s3 mb s3://backups')
    r = script(PG, 'dump.sh', f'DATABASE_URL=postgresql://vf:{PG_PASSWORD}@src:5432/vf'); ok('dump', r.returncode == 0, r.stderr[-200:])
    r = script(AWS, 'upload.sh', *aws_env); key = r.stdout.strip().split()[-1] if r.stdout.strip() else ''; ok('upload', r.returncode == 0 and key.endswith('.dump'), key + r.stderr[-200:])
    ok('stored encrypted', 'aws:kms' in aws(f'aws s3api head-object --bucket backups --key {key} --query ServerSideEncryption --output text').stdout)
    got = W + '/got'; os.mkdir(got); os.chmod(got, 0o777)
    aws(f'aws s3 cp s3://backups/{key} /work/got/db.dump --only-show-errors; aws s3 cp s3://backups/{key}.sha256 /work/got/db.dump.sha256 --only-show-errors')
    digest = lambda f: hashlib.sha256(Path(f).read_bytes()).hexdigest()
    ok('download is identical', os.path.exists(got + '/db.dump') and digest(got + '/db.dump') == digest(W + '/db.dump'), f"{os.path.getsize(W + '/db.dump')} bytes")
    if os.environ.get('KEEP_DUMP'): Path(os.environ['KEEP_DUMP']).write_bytes(Path(got + '/db.dump').read_bytes())
    DST = f'DATABASE_URL=postgresql://vf:{PG_PASSWORD}@dst:5432/vf'
    raw = Path(got + '/db.dump').read_bytes()
    for label, data in (('cut short', raw[:int(len(raw) * .6)]), ('one byte changed', raw[:len(raw) // 2] + bytes([raw[len(raw) // 2] ^ 255]) + raw[len(raw) // 2 + 1:])):
        hurt = f'{W}/hurt{len(data)}'; os.mkdir(hurt); os.chmod(hurt, 0o777); Path(hurt + '/db.dump').write_bytes(data); Path(hurt + '/db.dump.sha256').write_bytes(Path(got + '/db.dump.sha256').read_bytes())
        ok(f'a damaged backup is refused ({label})', script(PG, 'restore.sh', DST, work=hurt).returncode != 0 and psql('dst', "select count(*) from pg_tables where schemaname='public'").stdout.strip() == '0')
    t = time.time(); r = script(PG, 'restore.sh', DST, work=got); ok('restore', r.returncode == 0, f'{time.time() - t:.1f}s {r.stdout.strip().splitlines()[-2:] if r.returncode == 0 else r.stderr[-300:]}')
    ok('a database with data is refused', script(PG, 'restore.sh', DST, work=got).returncode != 0)
    dst = snapshot('dst'); diff = sorted([k for k in src if src[k] != dst.get(k)] + [k for k in dst if k not in src])
    ok('everything is identical except sign-ins and held jobs', set(diff) <= {'t:sessions', 't:jobs'}, f"{diff}, {sum(int(v.split(':')[0]) for k, v in src.items() if k.startswith('t:'))} rows in {sum(k.startswith('t:') for k in src)} tables")
    ok('old sign-ins are ended', psql('dst', 'select count(*) from sessions where "revokedAt" is null').stdout.strip() == '0' and int(psql('dst', 'select count(*) from sessions').stdout) > 0)
    ok('waiting jobs are held', psql('dst', "select count(*) from jobs where status in ('QUEUED','RUNNING')").stdout.strip() == '0' and int(psql('src', "select count(*) from jobs where status='QUEUED'").stdout) > 0)
    api('a2', 'dst', 54002); d = C(54002); d.t = c.t; ok('an old sign-in no longer works', d('GET', 'receipts')[0] == 401); d.t = None
    ok('sign in on the restored copy', d.login() in (200, 201) and d.t)
    st, after = d('GET', f'receipts/{rid}/pdf', raw=True); ok('receipt with PAN opens', st == 200 and after[:5] == b'%PDF-')
    ok('own table, own field and Hindi text', d('GET', 'records/trips')[1]['items'][0]['custom']['town'] == 'पुणे' and any((x.get('custom') or {}).get('ward') == '12' for x in d('GET', 'donors?limit=100')[1]['items']))
    last = int(psql('dst', "select max(seq) from receipts where kind='SECTION_80G'").stdout); s1 = gift(d, 'After restore')[0]; now = int(psql('dst', "select max(seq) from receipts where kind='SECTION_80G'").stdout); ok('receipt numbers continue without a gap', s1 == 201 and now == last + 1, f'{last} -> {now}')
    ok('ledger still cannot be edited', psql('dst', 'update ledger_entries set "debitMinor"=1', check=False).returncode != 0)
    psql('dst', "insert into tenants(id,slug,name,\"updatedAt\") values ('t2','other','Other',now())"); ok('NGOs still cannot be mixed', 'cross-tenant' in psql('dst', "update donations set \"tenantId\"='t2'", check=False).stderr)
    r = sh('docker', 'run', '--rm', '--network', NET, '-w', '/app/packages/database', '-e', DST, IMAGE, 'sh', '-c', './node_modules/.bin/prisma migrate deploy', check=False); ok('no migrations are pending', 'No pending' in r.stdout)
    api('a3', 'dst', 54003, base64.b64encode(secrets.token_bytes(32)).decode()); e = C(54003); e.login(); st, _ = e('GET', f'receipts/{rid}/pdf', raw=True); ok('without the right ENCRYPTION_KEY protected data stays closed', bool(e.t) and st >= 400, str(st))
finally:
    for n in reversed(names): sh('docker', 'stop', '-t', '3', n, check=False)
    sh('docker', 'network', 'rm', NET, check=False); print('stopped the containers')
print('FAILED: ' + ', '.join(failed) if failed else 'All checks passed')
sys.exit(1 if failed else 0)
