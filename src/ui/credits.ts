/**
 * Coin box of the cabinet. One coin buys COIN_CREDITS credit (R352: one, it was three since R177; PRESS ENTER TO
 * INSERT A COIN on the title); every
 * race started from the menus or from CONTINUE? spends one, and with none left the game asks for another coin.
 * Kept in memory like a real machine: a reload empties the box.
 */
export const COIN_CREDITS = 1;
export const MAX_CREDITS = 9;

export interface CreditBox {
  readonly count: number;
  /** One coin in: adds COIN_CREDITS (capped at MAX_CREDITS) and returns the new count. */
  insert(): number;
  /** Spends one credit for a race; false when the box is empty. */
  spend(): boolean;
  /** Called with the new count whenever it changes. */
  onChange(listener: (count: number) => void): () => void;
}

export function createCreditBox(initial = 0): CreditBox {
  let count = Math.max(0, Math.min(MAX_CREDITS, Math.floor(initial)));
  const listeners = new Set<(count: number) => void>();
  const emit = () => listeners.forEach(listener => listener(count));
  return {
    get count() { return count; },
    insert() { count = Math.min(MAX_CREDITS, count + COIN_CREDITS); emit(); return count; },
    spend() {
      if (count <= 0) return false;
      count -= 1;
      emit();
      return true;
    },
    onChange(listener) { listeners.add(listener); return () => listeners.delete(listener); },
  };
}

/** The cabinet's single coin box, shared by the menus, the result screen and the race start. */
export const credits = createCreditBox();

/** The cabinet's rate, as the title, the setup and the result print it: "1 COIN · 1 CREDIT" since R352. */
export const coinRate = (separator = ' · ') => `1 COIN${separator}${COIN_CREDITS} CREDIT${COIN_CREDITS === 1 ? '' : 'S'}`;

/** Two-digit credit readout ("CREDIT 03"). */
export const creditLabel = (count: number) => `CREDIT ${String(Math.max(0, count)).padStart(2, '0')}`;
