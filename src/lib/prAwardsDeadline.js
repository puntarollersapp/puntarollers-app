export const PR_AWARDS_VOTING_DEADLINE = Date.parse('2026-12-21T00:00:00-03:00')
export const isPRAwardsVotingClosed = (now = Date.now()) => now >= PR_AWARDS_VOTING_DEADLINE
