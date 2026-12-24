/** Builds squares of ground on request, away from the thread that draws. */
import { build } from './tile';
self.onmessage = (e: MessageEvent<[string, number, number, number]>) => {
  const [key, x, z, size] = e.data, b = build(x, z, size);
  (self as unknown as Worker).postMessage([key, b], [b.pos.buffer, b.col.buffer, b.nor.buffer]);
};
