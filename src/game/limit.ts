/** What holds the nose back, in the player's words. */
export const limitText = (limit: string, g: number) => ({ lift: 'wing, near the stall', g: `pilot, ${g} g`, heavy: 'stick too heavy at this speed' }[limit] ?? '');
