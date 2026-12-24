/**
 * An airscrew by itself against one measured in flight: NACA ACR L4L07, a Curtiss 714-1C2-12 on a P-47C, December 1944 (ntrs.nasa.gov/citations/19930093302), tables I and II.
 * At each speed, turning rate and air density of the report the blades are set to take the measured power; thrust and blade angle must then come out right.
 */
import { Machine } from '../src/sim/machine';
import { p47 } from '../src/vehicles/p47';

const D = 3.708, quiet = process.env.V === undefined;
/** advance ratio, power coefficient, efficiency, turns a second, Mach number, air density over sea level's, blade angle in degrees (0: not recorded) */
const RUNS: number[][] = [
  [.94,.146,.783,22.52,.233,.923,26.6],[1.02,.2,.768,22.44,.255,.756,29.9],[1.12,.238,.758,22.37,.284,.629,32.4],[1.22,.289,.749,22.61,.32,.512,35.2],[1.26,.302,.748,22.49,.334,.489,36.2],
  [1.0,.165,.799,21.36,.24,.838,28.6],[1.2,.24,.79,21.74,.302,.566,33.8],[1.36,.303,.799,21.15,.342,.467,37],[1.46,.346,.787,21.48,.388,.388,40],[1.07,.171,.838,21.16,.254,.832,29],[1.28,.252,.822,21.45,.317,.565,34.4],[1.48,.332,.808,21.58,.389,.407,39.2],[1.56,.379,.764,21.65,.42,.357,41.2],
  [1.59,.343,.792,22.62,.431,.416,39.8],[1.84,.347,.801,22.47,.495,.416,41.4],[2.08,.352,.786,22.44,.557,.418,44.1],[2.21,.351,.759,22.46,.594,.422,45.3],[2.45,.358,.735,22.3,.655,.422,47.5],[2.47,.346,.708,22.48,.666,.432,47.9],[2.69,.144,.395,22.62,.711,.576,0],[2.68,.216,.636,22.3,.701,.539,47.8],[2.68,.282,.672,22.42,.695,.541,0],[2.55,.29,.704,22.45,.662,.521,0],[2.32,.292,.758,22.47,.604,.523,0],[2.14,.291,.797,22.41,.554,.527,0],[1.95,.295,.803,22.49,.508,.515,0],[2.54,.33,.842,17.81,.505,.716,0],
];
const base = p47(1), plan = { ...base, parts: base.parts.filter((p) => p.kind !== 'foil') };
let missed = 0, turned = 0, n = 0;
for (const [J, Cp, eta, rps, M, sigma, beta] of RUNS) {
  // the engine turns a machine's airscrews inside a step; here only that part of it runs, in air made to match the report
  const V = J * rps * D, m = new Machine(plan, [0, 44331 * (1 - Math.pow(sigma, 1 / 4.2559)), 0], [0, 0, 0, 1], [V, 0, 0]) as unknown as { rotors: { pitch: number; vi: number; swirl: number; thrust: number; torque: number }[]; air: { rho: number; a: number }; vb: number[]; shafts: { omega: number }[]; has(): boolean; turnRotors(dt: number, F: number[], T: number[]): void };
  const r = m.rotors[0], w = rps * 2 * Math.PI; m.air.rho = 1.225 * sigma; m.air.a = V / M; m.vb = [V, 0, 0]; m.shafts[0].omega = w; m.has = () => false;
  const takes = (deg: number) => { r.vi = 8; r.swirl = 0; for (let i = 0; i < 60; i++) { r.pitch = deg / 57.2958; m.turnRotors(1 / 120, [0, 0, 0], [0, 0, 0]); } return r.torque * w / (1.225 * sigma * rps ** 3 * D ** 5); };
  let hi = 20; while (hi < 60 && takes(hi) < Cp) hi += 0.5;
  let lo = hi - 0.5; for (let i = 0; i < 10; i++) { const mid = (lo + hi) / 2; if (takes(mid) < Cp) lo = mid; else hi = mid; }
  takes(hi); const got = r.thrust * V / (r.torque * w);
  missed += Math.abs(got - eta); if (beta) { turned += Math.abs(hi - beta); n++; }
  if (!quiet) console.log(`  J ${J.toFixed(2)}  Cp ${Cp.toFixed(3)}  efficiency ${eta} > ${got.toFixed(3)}  blade angle ${beta || '?'} > ${hi.toFixed(1)}`);
}
const e = missed / RUNS.length * 100, b = turned / n, bad = e > 2.5 || b > 1;
console.log(`${bad ? 'BAD' : 'ok '}  Curtiss 714-1C2-12 over ${RUNS.length} runs: efficiency off by ${e.toFixed(1)} points (2.5 allowed), blade angle by ${b.toFixed(1)} degrees (1 allowed)`);
process.exit(bad ? 1 : 0);
