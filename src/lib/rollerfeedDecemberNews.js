import { isPRAwardsVotingClosed } from './prAwardsDeadline.js'
export const CLASS_NEWS_ID = '48d4f77a-44d5-4fb7-b4e4-ee6384201612'
export const BENEFIT_NEWS_ID = 'a1708fe0-1eff-4bc7-b813-0b09fec0b5e3'
export const RANKING_NEWS_ID = 'db586d10-d9aa-4170-9be0-86f04ef69e63'
export const CURRENT_NEWS_IDS = [BENEFIT_NEWS_ID,RANKING_NEWS_ID]
export const AWARDS_REMINDER_NEWS_ID = 'e497c91f-47b9-4722-ac0b-f63322a6087a'
export const getCurrentNewsIds = (now = Date.now()) => isPRAwardsVotingClosed(now) ? CURRENT_NEWS_IDS : [AWARDS_REMINDER_NEWS_ID,...CURRENT_NEWS_IDS]
