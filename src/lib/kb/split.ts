// Ticket #4471 split into its problems. causes.ts says which bug a report belongs to by tenant;
// desk-notes.json says which reports the desk read as a one-day move. A one-day move is not a
// month/day swap, so it is its own problem with its own ticket; like CauseTable, its reports still
// count under the cause they are filed by.
import { groupByCause, uniqueById, type Cause, type Report, type Tenant } from '#lib/kb/causes';

export type Problem = Cause | 'move';

export const PROBLEMS: Record<Problem, string> = {
  parser: 'Shared parser reads day-first dates month first',
  hint: 'booking-v3 form hint says MM/DD/YYYY to day-first tenants',
  move: 'Bookings shift by one day (time zone), not a swap',
};

export type ProblemGroup = { problem: Problem | 'unplaced'; reports: Report[]; tenants: number; firstSeen: string; lastSeen: string };

export function splitTicket(
  all: Report[],
  ticket: number,
  tenantOf: (r: Report) => Tenant | undefined,
  oneDayMove: readonly string[],
): { merged: number; rows: number; groups: ProblemGroup[] } {
  const merged = uniqueById(all).filter((r) => r.mergedInto === ticket);
  // Counted the desk's way (CauseTable): every report stays under the cause it is filed by.
  const groups: ProblemGroup[] = groupByCause(merged, tenantOf).map((g) => ({
    problem: g.cause, reports: g.reports, tenants: g.tenants, firstSeen: g.firstSeen, lastSeen: g.lastSeen,
  }));
  // The one-day moves get their own row and ticket; they are also counted under the cause they are filed by.
  const moved = merged.filter((r) => oneDayMove.includes(r.id));
  if (moved.length) {
    const days = moved.map((r) => r.receivedAt.slice(0, 10)).sort();
    groups.push({ problem: 'move', reports: moved, tenants: new Set(moved.map((r) => r.tenant)).size, firstSeen: days[0], lastSeen: days[days.length - 1] });
  }
  groups.sort((a, b) => b.reports.length - a.reports.length);
  return { merged: merged.length, rows: all.filter((r) => r.mergedInto === ticket).length, groups };
}
