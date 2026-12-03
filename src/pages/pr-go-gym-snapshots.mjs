export const GYM_SNAPSHOT_SOURCES = [
  { id: 'test-beta-20261129', label: 'Beta aislada' },
  { id: 'test-mobile-outings-20261130', label: 'Prueba móvil aislada' },
]

const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null

export function gymSnapshots(summary) {
  return GYM_SNAPSHOT_SOURCES.map(source => {
    const detailed = summary?.gym_snapshots?.[source.id]
    const record = detailed ?? (summary?.namespace === source.id ? summary : null)
    const available = record?.namespace === source.id && record.snapshot_exists === true
    const gymCounts = Object.fromEntries(['blue', 'green', 'pink'].map(id => [
      id, available ? count(record.gym_counts?.[id]) : null,
    ]))
    const updatedAt = available && typeof record.updated_at === 'string' &&
      Number.isFinite(Date.parse(record.updated_at)) ? record.updated_at : null
    return { ...source, available, updatedAt, revision: available ? count(record.revision) : null,
      players: available ? count(record.players) : null,
      unassigned: available ? count(record.unassigned) : null, gymCounts }
  })
}

export function gymSnapshotMembership(snapshot, gym) {
  const members = snapshot?.gymCounts?.[gym] ?? null
  if (members === null) return { members, students: null, leader: 'snapshot_unavailable' }
  if (members === 0) return { members, students: 0, leader: 'not_in_gym_snapshot' }
  // A count does not identify a leader or distinguish students from staff.
  return { members, students: null, leader: 'identity_unavailable' }
}
