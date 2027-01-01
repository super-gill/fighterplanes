/**
 * Straight to a PS5 controller, past the browser's own controller support. Chrome on Windows reads a DualSense but has no code to shake one
 * (Chromium: wgi_data_fetcher_win.cc leaves it to raw input, and hid_haptic_gamepad.cc and dualshock4_controller.cc do not know it). WebHID does
 * reach it, once the player has picked it in a box the browser shows after a click. The layout of the messages is the one in Linux's driver,
 * drivers/hid/hid-playstation.c.
 */
interface Report { reportId: number; items?: { reportSize?: number; reportCount?: number }[] }
interface Device extends EventTarget { opened: boolean; productId: number; vendorId: number; collections: { outputReports?: Report[] }[]; open(): Promise<void>; sendReport(id: number, data: Uint8Array): Promise<void>; receiveFeatureReport(id: number): Promise<DataView> }
interface Hid extends EventTarget { getDevices(): Promise<Device[]>; requestDevice(o: { filters: { vendorId: number; productId: number }[] }): Promise<Device[]> }

const MAKER = 0x054c, PLAIN = 0x0ce6, EDGE = 0x0df2, CABLE = 0x02, RADIO = 0x31;
const ours = (d: Device) => d.vendorId === MAKER && (d.productId === PLAIN || d.productId === EDGE);
/** Is this one of the browser's controllers a DualSense? Chrome puts the maker and product in the name. */
export const isSony = (id: string) => /054c/i.test(id) && /0ce6|0df2/i.test(id);

/** CRC-32 as zip has it, which the controller wants under everything sent by Bluetooth, with one byte 0xA2 put in front. */
export function crc(data: ArrayLike<number>): number {
  let c = 0xffffffff; for (let i = 0; i < data.length; i++) { c ^= data[i]; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0;
}
/** The message that sets both motors, without its number in front. `newer`: firmware from 2.21 on is asked another way. All else is left as it is. */
export function motors(low: number, high: number, radio: boolean, newer: boolean, turn: number, size = 47): Uint8Array<ArrayBuffer> {
  const d = new Uint8Array(radio ? 77 : size), at = radio ? 2 : 0; d[at] = newer ? 0x02 : 0x03; d[at + 2] = Math.round(high * 255); d[at + 3] = Math.round(low * 255); if (newer) d[at + 38] = 0x04;
  if (radio) { d[0] = (turn & 15) << 4; d[1] = 0x10; new DataView(d.buffer).setUint32(73, crc([0xa2, RADIO, ...d.subarray(0, 73)]), true); } return d;
}
/** What the full Bluetooth message says, in the browser's own order of sticks and buttons. */
export function told(d: DataView): Pick<Gamepad, 'axes' | 'buttons'> {
  const b = (i: number) => d.getUint8(1 + i), stick = (i: number) => b(i) / 127.5 - 1, one = b(7), two = b(8), three = b(9), hat = one & 15, key = (on: boolean | number, value = on ? 1 : 0) => ({ pressed: !!on, touched: !!on, value }), way = (...h: number[]) => key(h.includes(hat));
  return { axes: [0, 1, 2, 3].map(stick), buttons: [key(one & 32), key(one & 64), key(one & 16), key(one & 128), key(two & 1), key(two & 2), key(b(4) > 30, b(4) / 255), key(b(5) > 30, b(5) / 255), key(two & 16), key(two & 32), key(two & 64), key(two & 128), way(7, 0, 1), way(3, 4, 5), way(5, 6, 7), way(1, 2, 3), key(three & 1), key(three & 2)] };
}

export class Sony {
  private device?: Device; private radio = false; private newer = true; private size = 47; private turn = 0;
  private want: [number, number] = [0, 0]; private sent = '0,0'; private busy = false; private stop = 0; private seen?: DataView; private heard = -1e9;
  /** called when one comes or goes */
  constructor(private changed: () => void, private hid: Hid | undefined = typeof navigator === 'undefined' ? undefined : (navigator as unknown as { hid?: Hid }).hid) {
    hid?.addEventListener('disconnect', (e) => { if ((e as unknown as { device: Device }).device === this.device) { this.device = undefined; this.seen = undefined; this.changed(); } }); hid?.addEventListener('connect', () => void this.find());
  }
  /** this browser can do it */ get can() { return !!this.hid; }
  get linked() { return !!this.device; }
  /** One the player has allowed before. */
  async find() { try { const d = (await this.hid?.getDevices())?.find(ours); if (d && !this.device) await this.take(d); } catch { /* in use, or gone again */ } }
  /** Let the browser ask. Only works straight from a click. */
  async ask(): Promise<boolean> {
    try { const d = (await this.hid?.requestDevice({ filters: [PLAIN, EDGE].map((productId) => ({ vendorId: MAKER, productId })) }))?.find(ours); if (d) await this.take(d); } catch { /* closed without a choice, or another program has it */ } return this.linked;
  }
  private async take(d: Device) {
    if (!d.opened) await d.open(); const out = d.collections.flatMap((c) => c.outputReports ?? []); this.radio = out.some((r) => r.reportId === RADIO);
    const bits = out.find((r) => r.reportId === CABLE)?.items?.reduce((s, i) => s + (i.reportSize ?? 0) * (i.reportCount ?? 0), 0) ?? 0; this.size = bits >= 47 * 8 ? bits / 8 : 47;
    // the number of the firmware is at byte 44 of this, counting the message's own number
    this.newer = true; if (d.productId === PLAIN) try { const v = await d.receiveFeatureReport(0x20); this.newer = v.getUint16(v.getUint8(0) === 0x20 ? 44 : 43, true) >= 0x0215; } catch { /* nearly all are newer by now */ }
    d.addEventListener('inputreport', (e) => { const r = e as unknown as { reportId: number; data: DataView }; if (r.reportId === RADIO && r.data.byteLength >= 11) { this.seen = r.data; this.heard = performance.now(); } });
    this.device = d; this.sent = '0,0'; this.changed();
  }
  /** Both motors, 0 to 1. They run until told otherwise, so without a word for a moment, such as in the menu, they are stopped. */
  play(low: number, high: number) {
    if (!this.device) return; this.want = [low, high]; clearTimeout(this.stop); if (low || high) this.stop = setTimeout(() => this.play(0, 0), 250) as unknown as number; void this.send();
  }
  private async send() {
    if (this.busy) return; this.busy = true;
    try { while (this.device && this.sent !== this.want.join()) { const [low, high] = this.want; this.sent = this.want.join(); await this.device.sendReport(this.radio ? RADIO : CABLE, motors(low, high, this.radio, this.newer, this.turn++, this.size)); } } catch { /* gone: the browser says so next */ } finally { this.busy = false; }
  }
  /**
   * Once spoken to over Bluetooth, the controller answers in its full language, which the browser's own support cannot read: what that shows then
   * stands still. So while the full messages come in, this one takes its place.
   */
  amid(all: readonly (Gamepad | null)[]): readonly (Gamepad | null)[] {
    if (!this.seen || !this.device || performance.now() - this.heard > 1000) return all;
    return [...all.filter((p) => p && !isSony(p.id)), { id: 'DualSense (Vendor: 054c Product: 0ce6)', index: 100, connected: true, mapping: 'standard', timestamp: this.heard, ...told(this.seen) } as unknown as Gamepad];
  }
}
