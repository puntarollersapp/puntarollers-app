// Synthetic SQLite adapter only. Never base real authorization on fixture authorities.
import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes } from 'node:crypto';

const hash = v => createHash('sha256').update(v).digest('hex');
const id = v => typeof v === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127}$/.test(v);
const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
const deny = reason => ({ outcome: 'rejected', reason });
const exact = (o, keys) => o && [Object.prototype, null].includes(Object.getPrototypeOf(o))
  && Reflect.ownKeys(o).length === keys.length && keys.every(k => {
    const descriptor = Object.getOwnPropertyDescriptor(o, k);
    return descriptor?.enumerable && Object.hasOwn(descriptor, 'value');
  });
function normalize(o) {
  if (!exact(o, ['startedAtMs', 'endedAtMs', 'distanceM', 'activeMs', 'movingMs', 'mode', 'evidence'])) return null;
  const { startedAtMs, endedAtMs, distanceM, activeMs, movingMs, mode, evidence } = o;
  if (!Number.isSafeInteger(startedAtMs) || !Number.isSafeInteger(endedAtMs)) return null;
  const elapsed = endedAtMs - startedAtMs;
  if (!integer(startedAtMs, Date.UTC(2000, 0, 1), Date.UTC(2100, 0, 1))
      || !integer(endedAtMs, startedAtMs + 1, Date.UTC(2100, 0, 1)) || elapsed > 86400000
      || !integer(distanceM, 0, 1000000) || !integer(activeMs, 0, elapsed) || !integer(movingMs, 0, activeMs)
      || !['indoor', 'outdoor', 'track'].includes(mode)
      || !['estimated', 'manual', 'device_unverified'].includes(evidence)
      || (mode === 'indoor' && evidence === 'device_unverified')) return null;
  return { startedAtMs, endedAtMs, distanceM, activeMs, movingMs, mode, evidence };
}
export function openDurableFixture({ filename, mode, authority, clock = Date.now } = {}) {
  if (mode !== 'fixture' || process.env.NODE_ENV === 'production'
      || typeof filename !== 'string' || !(filename === ':memory:' || filename.endsWith('.fixture.sqlite'))
      || !authority || ['move', 'schoolProof', 'schoolStatus'].some(k => typeof authority[k] !== 'function'))
    throw Error('Fixture mode, synthetic authority and .fixture.sqlite file required');
  const db = new DatabaseSync(filename, { enableForeignKeyConstraints: true });
  db.exec(`PRAGMA busy_timeout=2000;
    CREATE TABLE IF NOT EXISTS challenges (
      digest TEXT PRIMARY KEY, owner TEXT NOT NULL, until_ms INTEGER NOT NULL, used INTEGER NOT NULL DEFAULT 0
    ) STRICT;
    CREATE TABLE IF NOT EXISTS links (
      owner TEXT PRIMARY KEY, subject TEXT NOT NULL UNIQUE, active INTEGER NOT NULL,
      school_version INTEGER NOT NULL DEFAULT 0, school_until INTEGER NOT NULL DEFAULT 0,
      school_enabled INTEGER NOT NULL DEFAULT 0, school_digest TEXT
    ) STRICT;
    CREATE TABLE IF NOT EXISTS activities (
      owner TEXT NOT NULL REFERENCES links(owner), activity TEXT NOT NULL, revision INTEGER NOT NULL,
      state TEXT NOT NULL, body TEXT, PRIMARY KEY(owner, activity)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS replays (
      owner TEXT NOT NULL REFERENCES links(owner), request TEXT NOT NULL, fingerprint TEXT NOT NULL,
      result TEXT NOT NULL, PRIMARY KEY(owner, request)
    ) STRICT;`);
  const row = (sql, ...parameters) => db.prepare(sql).get(...parameters);
  const write = (sql, ...parameters) => db.prepare(sql).run(...parameters);
  function txn(fn) {
    db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  const ownerOf = token => {
    const owner = authority.move(token);
    return id(owner) ? owner : null;
  };
  const linkOf = owner => row('SELECT * FROM links WHERE owner = ?', owner);
  const begin = token => {
    const owner = ownerOf(token);
    if (!owner) return deny('unauthenticated');
    const state = randomBytes(32).toString('hex');
    write('INSERT INTO challenges(digest,owner,until_ms) VALUES(?,?,?)', hash(state), owner, clock()+300000);
    return { outcome:'accepted', state };
  };
  const complete = (token, state, proof, consent) => {
    const owner = ownerOf(token);
    if (!owner) return deny('unauthenticated');
    if (typeof state !== 'string' || !/^[a-f0-9]{64}$/.test(state) || consent !== true)
      return deny('authorization_required');
    return txn(() => {
      const challenge = row('SELECT * FROM challenges WHERE digest = ?', hash(state));
      if (!challenge || challenge.owner !== owner || challenge.used || challenge.until_ms <= clock())
        return deny('invalid_state');
      // The real adapter must verify issuer, audience, state binding and proof; this stub is not OIDC.
      const identity = authority.schoolProof(proof, state);
      if (!exact(identity,['subject','adult']) || !id(identity.subject) || identity.adult !== true)
        return deny('invalid_proof');
      const { subject } = identity;
      write('UPDATE challenges SET used = 1 WHERE digest = ?', hash(state));
      const existing = linkOf(owner);
      const claimed = row('SELECT owner FROM links WHERE subject = ?', subject);
      if ((existing && existing.subject !== subject) || (claimed && claimed.owner !== owner))
        return deny('identity_conflict');
      write(`INSERT INTO links(owner,subject,active) VALUES(?,?,1)
          ON CONFLICT(owner) DO UPDATE SET active=1`, owner, subject);
      return { outcome:'accepted' };
    });
  };
  function revoke(token) {
    const owner = ownerOf(token);
    if (!owner) return deny('unauthenticated');
    return txn(() => {
      // Invalidate outstanding callbacks as well as the active link.
      write('UPDATE challenges SET used=1 WHERE owner=?', owner);
      write('UPDATE links SET active=0,school_enabled=0,school_until=0 WHERE owner=?', owner);
      return { outcome:'accepted' };
    });
  }
  function refreshSchool(token) {
    const owner = ownerOf(token);
    if (!owner) return deny('unauthenticated');
    return txn(() => {
      const link = linkOf(owner);
      if (!link?.active) return deny('link_required');
      const s = authority.schoolStatus(link.subject);
      if (!exact(s,['version','adult','eligible','untilMs']) || !integer(s.version,1,Number.MAX_SAFE_INTEGER)
          || typeof s.adult !== 'boolean' || typeof s.eligible !== 'boolean' || !integer(s.untilMs,0,Number.MAX_SAFE_INTEGER))
        return deny('school_unavailable');
      const digest = hash(JSON.stringify([s.version,s.adult,s.eligible,s.untilMs]));
      if (s.version < link.school_version || (s.version === link.school_version && digest !== link.school_digest))
        return deny('school_conflict');
      if (s.version > link.school_version) write(`UPDATE links SET school_version=?,school_enabled=?,
          school_until=?,school_digest=? WHERE owner=?`,s.version,Number(s.adult&&s.eligible),
          Math.min(s.untilMs,clock()+300000),digest,owner);
      return { outcome:'accepted', school: school(token) };
    });
  }
  function school(token) {
    const owner = ownerOf(token);
    const link = owner ? linkOf(owner) : null;
    return Boolean(link?.active && link.school_enabled && link.school_until > clock());
  }
  function activity(token, input) {
    const owner = ownerOf(token);
    if (!owner) return deny('unauthenticated');
    const op = Object.getOwnPropertyDescriptor(input ?? {},'op')?.value;
    const keys = ['op','activityId','requestId','baseRevision'];
    if (!['upsert','delete'].includes(op) || !exact(input,op === 'upsert' ? [...keys,'activity'] : keys)
        || !id(input.activityId) || !id(input.requestId)
        || !integer(input.baseRevision,0,Number.MAX_SAFE_INTEGER-1)) return deny('invalid_shape');
    const { activityId, requestId, baseRevision } = input;
    const body = op === 'upsert' ? normalize(input.activity) : null;
    if (op === 'upsert' && !body) return deny('invalid_activity');
    const fingerprint = hash(JSON.stringify([op,activityId,baseRevision,body]));
    return txn(() => {
      const link = linkOf(owner);
      if (!link?.active) return deny('link_required');
      if (op === 'upsert' && (!link.school_enabled || link.school_until <= clock())) return deny('school_required');
      const current = row('SELECT * FROM activities WHERE owner=? AND activity=?', owner, activityId);
      const revision = current?.revision ?? 0;
      const previous = row('SELECT * FROM replays WHERE owner=? AND request=?', owner, requestId);
      if (previous) return previous.fingerprint === fingerprint
        ? { ...JSON.parse(previous.result), replay:true, currentRevision:revision } : deny('idempotency_conflict');
      if (current?.state === 'deleted') return deny('tombstone');
      if (baseRevision !== revision) return deny('revision_conflict');
      const state = op === 'delete' ? 'deleted' : 'shadow_pending';
      const result = { outcome:'accepted', source:'pr_move', activityId, revision:revision+1, state, credit:false };
      write(`INSERT INTO activities VALUES(?,?,?,?,?) ON CONFLICT(owner,activity)
          DO UPDATE SET revision=excluded.revision,state=excluded.state,body=excluded.body`,
      owner,activityId,result.revision,state,body && JSON.stringify(body));
      write('INSERT INTO replays VALUES(?,?,?,?)',owner,requestId,fingerprint,JSON.stringify(result));
      return { ...result, replay:false,currentRevision:result.revision };
    });
  }
  function readHistory(token, activityId) {
    const owner = ownerOf(token);
    if (!owner || !id(activityId)) return null;
    const found = row('SELECT revision,state,body FROM activities WHERE owner=? AND activity=?', owner,activityId);
    return found ? { revision:found.revision, state:found.state, activity:JSON.parse(found.body) } : null;
  }
  return Object.freeze({ begin,complete,revoke,refreshSchool,school,activity,readHistory,close:() => db.close() });
}

// Offline comparison only. Caller supplies a canonical school subject from a trusted fixture.
export function possibleDuplicate(a, b) {
  const left = normalize(a?.metrics), right = normalize(b?.metrics);
  if (!left || !right || !id(a.subject) || a.subject !== b.subject
      || !['pr_move','strava','pr_go'].includes(a.source) || !['pr_move','strava','pr_go'].includes(b.source)
      || a.source === b.source || left.mode !== right.mode || left.mode === 'indoor'
      || left.evidence !== 'device_unverified' || right.evidence !== 'device_unverified'
      || Math.min(left.distanceM,right.distanceM) < 100 || Math.min(left.movingMs,right.movingMs) < 60000)
    return false;
  const overlap = Math.min(left.endedAtMs,right.endedAtMs)-Math.max(left.startedAtMs,right.startedAtMs);
  const longest = Math.max(left.endedAtMs-left.startedAtMs,right.endedAtMs-right.startedAtMs);
  return overlap >= longest*0.8
    && Math.abs(left.distanceM-right.distanceM) <= Math.max(left.distanceM,right.distanceM)*0.1
    && Math.abs(left.movingMs-right.movingMs) <= Math.max(left.movingMs,right.movingMs)*0.2;
}
