// Isolated server-to-server intake proof. No live endpoint, credential or reward path.
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';

const reject = reason => ({ outcome:'rejected', reason });
const field = (source, key) => Object.getOwnPropertyDescriptor(source ?? {}, key)?.value;
const id = v => typeof v === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v);
const uint = v => Number.isSafeInteger(v) && v >= 0;
const digest = v => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const text = (v, max) => typeof v === 'string' && v.length <= max && !/[\x00-\x1f\x7f]/.test(v);
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|\+00:00)$/;
const time = v => typeof v === 'string' && ISO.test(v) ? Date.parse(v) : NaN;

// A live read adapter should select only these columns; it must never fetch the private data JSON.
export const SOURCE_COLUMNS = Object.freeze([
  'user_id','client_id','version','deleted_at','name','kind','modality','mode',
  'started_at','ended_at','distance_m','duration_s','moving_s',
]);

// Alpha 3.2's normal columns are client-authored even when read from the server.
// A validated source identity never means GPS trust or permission to award.
function project(row, moveId, activityId) {
  const at = k => field(row,k);
  if (at('user_id') !== moveId || at('client_id') !== activityId)
    return reject('source_identity_mismatch');
  const revision = at('version');
  if (!uint(revision) || revision === 0) return reject('source_revision_required');
  const deleted = at('deleted_at');
  if (deleted !== null) return Number.isFinite(time(deleted))
    ? { revision, state:'deleted', body:null } : reject('invalid_tombstone');
  const title = at('name'), kind = at('kind'), modality = at('modality'), mode = at('mode');
  const start = time(at('started_at')), end = time(at('ended_at')), distanceM = at('distance_m');
  const activeSeconds = at('duration_s'), movingSeconds = at('moving_s');
  if (!text(title,120) || !title.trim() || !id(modality)
      || !['ruta','entrenamiento','sesion'].includes(kind)
      || ![null,'outdoor','indoor','track'].includes(mode)
      || !Number.isFinite(start) || !Number.isFinite(end) || end < start || end-start > 86400000
      || typeof distanceM !== 'number' || !Number.isFinite(distanceM) || distanceM < 0 || distanceM > 999999
      || !uint(activeSeconds) || activeSeconds > Math.ceil((end-start)/1000) + 1
      || !uint(movingSeconds) || movingSeconds > activeSeconds)
    return reject('invalid_source_activity');
  return {
    revision, state:'shadow_pending', body:{
      title, kind, modality, mode,
      startedAt:new Date(start).toISOString(), endedAt:new Date(end).toISOString(),
      distanceM, activeSeconds, movingSeconds, validation:'device_unverified',
    },
  };
}

export function openServerIngestionFixture({ mode, filename, authorize, readActivity } = {}) {
  if (mode !== 'fixture' || process.env.NODE_ENV === 'production'
      || typeof filename !== 'string' || !(filename === ':memory:' || filename.endsWith('.fixture.sqlite'))
      || typeof authorize !== 'function' || typeof readActivity !== 'function')
    throw new Error('Isolated Connect fixture requires adapters and a .fixture.sqlite database');
  // authorize must verify the credentials outside this module, resolve the canonical identity
  // link, adult/SCHOOL/effective activity consent and return a changing authorization epoch.
  const db = new DatabaseSync(filename);
  db.exec(`PRAGMA busy_timeout=2000;
    CREATE TABLE IF NOT EXISTS connect_import (
      move_id TEXT NOT NULL, activity_id TEXT NOT NULL, school_id TEXT NOT NULL, link_id TEXT NOT NULL,
      revision INTEGER NOT NULL, state TEXT NOT NULL, body TEXT, content_digest TEXT NOT NULL,
      PRIMARY KEY (move_id, activity_id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS connect_receipts (
      move_id TEXT NOT NULL, request_id TEXT NOT NULL, activity_id TEXT NOT NULL, content_digest TEXT NOT NULL,
      result TEXT NOT NULL, PRIMARY KEY (move_id, request_id)
    ) STRICT;`);
  const row = (sql,...args) => db.prepare(sql).get(...args);
  const write = (sql,...args) => db.prepare(sql).run(...args);
  function txn(fn) {
    db.exec('BEGIN IMMEDIATE');
    try { const result=fn(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  function principal(auth) {
    if (!auth || ![auth.moveId,auth.schoolId,auth.linkId,auth.epoch].every(id)
        || auth.active !== true || auth.adult !== true || auth.school !== true || auth.activitiesConsent !== true)
      return null;
    return Object.freeze({ moveId:auth.moveId, schoolId:auth.schoolId, linkId:auth.linkId, epoch:auth.epoch });
  }
  async function ingest(context, input) {
    if (!input || ![Object.prototype,null].includes(Object.getPrototypeOf(input))
        || Reflect.ownKeys(input).length !== 2
        || !id(field(input,'activityId')) || !id(field(input,'requestId')))
      return reject('invalid_request');
    const { activityId, requestId } = input;
    let first, persisted, active;
    try { first = principal(await authorize(context)); }
    catch { return reject('authorization_unavailable'); }
    if (!first) return reject('not_authorized');
    try { persisted = await readActivity(Object.freeze({ moveId:first.moveId, activityId }), SOURCE_COLUMNS); }
    catch { return reject('source_unavailable'); }
    try { active = principal(await authorize(context)); }
    catch { return reject('authorization_unavailable'); }
    if (!active || digest(active) !== digest(first)) return reject('authorization_changed');
    if (!persisted) return reject('activity_not_found');
    const p = project(persisted,active.moveId,activityId);
    if (p.outcome === 'rejected') return p;
    const contentDigest = digest([activityId,p.revision,p.state,p.body]);
    const { moveId,schoolId,linkId } = active;
    return txn(() => {
      const current = row('SELECT * FROM connect_import WHERE move_id=? AND activity_id=?',moveId,activityId);
      if (current && (current.school_id !== schoolId || current.link_id !== linkId)) return reject('link_identity_conflict');
      const prior = row('SELECT * FROM connect_receipts WHERE move_id=? AND request_id=?',moveId,requestId);
      if (prior) return prior.content_digest === contentDigest
        ? { ...JSON.parse(prior.result), replay:true, currentRevision:current.revision, currentState:current.state }
        : reject('idempotency_conflict');
      if (current && p.revision < current.revision) return reject('stale_revision');
      if (current && p.revision === current.revision && current.content_digest !== contentDigest)
        return reject('revision_conflict');
      if (current?.state === 'deleted' && p.state !== 'deleted') return reject('tombstone');
      const duplicate = current?.content_digest === contentDigest;
      const result = { outcome:'accepted', source:'pr_move', activityId, revision:p.revision, state:p.state, credit:false };
      if (!duplicate) write(`INSERT INTO connect_import VALUES(?,?,?,?,?,?,?,?)
        ON CONFLICT(move_id,activity_id) DO UPDATE SET revision=excluded.revision,state=excluded.state,
        body=excluded.body,content_digest=excluded.content_digest`,
        moveId,activityId,schoolId,linkId,p.revision,p.state,p.body && JSON.stringify(p.body),contentDigest);
      write('INSERT INTO connect_receipts VALUES(?,?,?,?,?)',moveId,requestId,activityId,contentDigest,JSON.stringify(result));
      return { ...result, replay:duplicate, currentRevision:p.revision, currentState:p.state };
    });
  }
  // Test-only inspection; never mount over HTTP. No route data exists in this row.
  function inspectFixture(moveId, activityId) {
    if (!id(moveId) || !id(activityId)) return null;
    const r = row('SELECT revision,state,body FROM connect_import WHERE move_id=? AND activity_id=?',moveId,activityId);
    return r ? { revision:r.revision, state:r.state, activity:JSON.parse(r.body) } : null;
  }
  return Object.freeze({ ingest,inspectFixture,close:() => db.close() });
}
