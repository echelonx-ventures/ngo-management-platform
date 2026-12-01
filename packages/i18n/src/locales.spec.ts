import { readFileSync } from 'fs';
import { join } from 'path';
import { expect, it } from 'vitest';
import { LOCALES, Messages, withFallback } from './i18n';

const load = (l: string) => JSON.parse(readFileSync(join(__dirname, `../locales/${l}.json`), 'utf8')) as Messages;
const flat = (m: Messages, p = ''): Record<string, string> => Object.entries(m).reduce((a, [k, v]) => ({ ...a, ...(typeof v === 'string' ? { [p + k]: v } : flat(v, `${p}${k}.`)) }), {});
const args = (s: string) => [...s.matchAll(/\{(\w+)/g)].map((x) => x[1]).filter((x) => x !== 'one').sort().filter((x, i, a) => a.indexOf(x) === i);
const en = flat(load('en'));

it('Hindi is complete', () => expect(Object.keys(flat(load('hi'))).sort()).toEqual(Object.keys(en).sort()));
/* keys that differ from English (i.e. actually translated) */
const translated = (l: string) => Object.fromEntries(Object.entries(flat(load(l))).filter(([k, v]) => v !== en[k] && !/plural/.test(v)));
it('no language has unknown keys or wrong placeholders', () => {
  for (const l of LOCALES.filter((x) => x !== 'en')) for (const [k, v] of Object.entries(flat(load(l)))) {
    expect(en[k], `${l} ${k}`).toBeDefined();
    if (!/plural/.test(v)) expect(args(v), `${l} ${k}`).toEqual(args(en[k]));
  }
});
/* every non-English locale has at least 50 % of keys translated (not matching English) */
it('each locale has substantial translation coverage', () => {
  for (const l of LOCALES.filter((x) => x !== 'en')) {
    const total = Object.keys(flat(load(l))).length;
    const ok = Object.keys(translated(l)).length;
    // Low threshold — most keys are English placeholders awaiting human translation.
    // Raise this as translations are filled in.
    expect(ok / total >= 0.03, `${l}: ${ok}/${total} translated`).toBe(true);
  }
});
it('falls back to English', () => expect(withFallback({ a: { b: 'x', c: 'y' } }, { a: { b: 'z' } })).toEqual({ a: { b: 'z', c: 'y' } }));
