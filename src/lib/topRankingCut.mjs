// Dec 31 2026 is the last competition day. Uruguay midnight = 03:00 UTC.
export const TOP_RANKING_END = Date.parse('2027-01-01T03:00:00Z')
export function isTopRankingClosed(now=Date.now()) { return Number(now)>=TOP_RANKING_END }
export function millisToRankingClose(now=Date.now()) { return Math.max(0,TOP_RANKING_END-Number(now)) }

