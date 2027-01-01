// Every number and list, from data/: config.json (each value with min, max and step, read live through
// tune.<name>) and tables.json (tube shapes, enemy kinds, levels). Their notes: data/config-notes.md.
// The tweak panel is on the dev server only: no build has it.
import data from '../data/config.json';
import tables from '../data/tables.json';
import type { Tables, Tune, TuneKey } from './game/types';

export const CONFIG = data;
export const TABLES = tables as unknown as Tables;
export const tune: Tune = new Proxy({} as Tune, { get: (_, k) => CONFIG[k as TuneKey].value });
if (import.meta.env.DEV) await import('./dev/tune');
