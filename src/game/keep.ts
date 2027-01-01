/** A flight as one file, and back. The top of it is plain text that anybody can read; the long rows of figures at the end are packed. */
import { pack, unpack, FORMAT, type Flight, type Packed } from '../sim/recorder';
import type { Strip } from '../sim/track';

const squeeze = async (b: Uint8Array, how: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([b as BlobPart]).stream().pipeThrough(how)).arrayBuffer());
function text64(b: Uint8Array) { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); }
function bytes64(s: string) { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; }
type Text = Omit<Strip, 'bytes'> & { bytes: string };

/** `summary` goes in for whoever opens the file without the tool. */
export async function save(f: Flight, summary: string[]) {
  const p = pack(f), strip = async (s: Strip): Promise<Text> => ({ ...s, bytes: text64(await squeeze(s.bytes, new CompressionStream('gzip'))) }), one = JSON.stringify, lines = (l: unknown[]) => `[\n${l.map((x) => one(x)).join(',\n')}\n]`;
  const crafts = [], extra: Record<string, Text> = {}; for (const c of p.crafts) crafts.push({ ...c, track: await strip(c.track) }); for (const k in p.extra) extra[k] = await strip(p.extra[k]);
  return `{\n"what": "A flight recorded by Fighterplanes. To read all of it: node tools/flight.mjs <this file>, in the fighterplanes repository.",\n"format": ${p.format},\n"about": ${one(p.about)},\n"rate": ${p.rate}, "length": ${p.length}, "cut": ${p.cut},${p.voyages ? `\n"voyages": ${one(p.voyages)},` : ''}\n"summary": ${lines(summary)},\n"entries": ${lines(p.entries)},\n"shots": ${one(await strip(p.shots))},\n"ends": ${one(await strip(p.ends))},\n"parts": ${one(await strip(p.parts))},\n"crafts": ${lines(crafts)},\n"extra": ${one(extra)}\n}\n`;
}
/** Throws in plain words when it is not a flight, or one from a newer game. */
export async function load(text: string): Promise<Flight> {
  let p: any; try { p = JSON.parse(text); } catch { throw new Error('That file is not a saved flight, or it is not complete.'); }
  if (!p || !Array.isArray(p.crafts) || !Array.isArray(p.entries) || !p.shots) throw new Error('That file is not a saved flight.');
  if (p.format > FORMAT) throw new Error('That flight was saved by a newer version of the game.');
  const strip = async (s: Text): Promise<Strip> => ({ ...s, bytes: await squeeze(bytes64(s.bytes), new DecompressionStream('gzip')) }), extra: Record<string, Strip> = {};
  for (const k in p.extra) extra[k] = await strip(p.extra[k]); const crafts = []; for (const c of p.crafts) crafts.push({ ...c, track: await strip(c.track) });
  const { format, about, rate, length, cut, entries, voyages } = p; return unpack({ format, about, rate, length, cut, entries, ...(voyages && { voyages }), crafts, shots: await strip(p.shots), ends: await strip(p.ends), parts: await strip(p.parts), extra } as Packed);
}
