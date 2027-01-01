// Everything a level number decides (design/numbers.md section 8).
import type { KindId, LevelSpec, Tables, Tune } from './types';

/** The groups as later levels change them: earwigs and cocoons come in here. */
function changed(tables: Tables, L: number, groups: string[]): string[] {
  for (const c of tables.changes) if (L >= c.from) for (const g of c.groups) if (groups[g - 1]) groups[g - 1] = c.token ?? c.first + groups[g - 1].slice(1);
  return groups;
}

export function levelSpec(tune: Tune, tables: Tables, L: number): LevelSpec {
  const ten = tables.levels, row = (L - 1) % tables.tubes.length;
  const mirrored = Math.floor((L - 1) / tables.tubes.length) % 2 === 1;
  if (L <= ten.length) {
    const t = ten[L - 1];
    return { tube: row, mirrored: false, f: t.f, gap: t.gap, spits: t.spits, groups: changed(tables, L, t.groups.split(' ')), place: t.place || {} };
  }
  const k = L - ten.length, last = ten[ten.length - 1], extra = tables.lateGroups.split(' ');
  const groups = ten[tables.lateFrom - 1 + ((k - 1) % tables.lateCycle)].groups.split(' ');
  for (let i = 0; i < Math.min(k, tune.lateGroupsMax); i++) groups.push(extra[i % extra.length]);
  return {
    tube: row, mirrored, groups: changed(tables, L, groups), place: {},
    f: Math.min(tune.lateSpeedMax, last.f + tune.lateSpeedStep * k),
    gap: Math.max(tune.lateGapMin, last.gap - tune.lateGapStep * k),
    spits: Math.min(tune.lateSpitsMax, last.spits + Math.floor(k / tune.lateSpitsEvery)),
  };
}

/** The kinds of a group's token, in order. */
export const members = (token: string): KindId[] => token.split('') as KindId[];
