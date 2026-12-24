/** International Standard Atmosphere up to 20 km. */
export interface Air { rho: number; p: number; T: number; a: number }
export function airAt(h: number, out: Air): Air {
  if (h < 11000) { out.T = 288.15 - 0.0065 * h; out.p = 101325 * Math.pow(out.T / 288.15, 5.25588); }
  else { out.T = 216.65; out.p = 22632 * Math.exp(-(h - 11000) / 6341.6); }
  out.rho = out.p / (287.053 * out.T);
  out.a = Math.sqrt(401.874 * out.T);
  return out;
}
export const RHO0 = 1.225, G = 9.80665;
