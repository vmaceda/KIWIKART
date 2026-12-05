/**
 * AAA player progression: Racer Rank, Win Streaks, and Career Missions with Kiwifruit rewards.
 */
import type { SaveData } from './save';

export interface MissionDef {
  id: string;
  title: string;
  reward: number;
  check: (s: SaveData) => boolean;
}

export const MISSIONS: MissionDef[] = [
  { id: 'firstWin', title: 'First Podium Victory', reward: 10, check: (s) => s.bestStreak >= 1 },
  { id: 'streak3', title: '3-Race Win Streak', reward: 20, check: (s) => s.bestStreak >= 3 },
  { id: 'cupChamp', title: 'Grand Prix Cup Champion', reward: 25, check: (s) => s.cupWins >= 1 },
  {
    id: 'dailyFinisher',
    title: 'Daily Challenge Finisher',
    reward: 15,
    check: (s) => Object.keys(s.dailyDone).length >= 1,
  },
  { id: 'kiwiCollector', title: 'Bank 100 Kiwifruit', reward: 25, check: (s) => s.kiwifruitBank >= 100 },
  { id: 'veteran', title: 'Complete 10 Races', reward: 20, check: (s) => s.racesRun >= 10 },
];

export function racerRank(s: SaveData): { title: string; points: number } {
  const points = s.racesRun * 10 + s.cupWins * 40 + s.bestStreak * 15 + s.kiwifruitBank;
  if (points >= 350) return { title: 'Aotearoa Legend', points };
  if (points >= 150) return { title: 'National Pro', points };
  if (points >= 50) return { title: 'Club Driver', points };
  return { title: 'Rookie', points };
}

export function evaluateMissions(s: SaveData): MissionDef[] {
  const newlyDone: MissionDef[] = [];
  for (const m of MISSIONS) {
    if (s.missionsDone.includes(m.id)) continue;
    if (m.check(s)) {
      s.missionsDone.push(m.id);
      s.kiwifruitBank += m.reward;
      newlyDone.push(m);
    }
  }
  return newlyDone;
}
