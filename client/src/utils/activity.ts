import type { Shipment } from '../types/api';

export interface Mine {
  id: string;
  shipment: Shipment;
  /** true = I posted it, false = I am carrying it. */
  mine: boolean;
}

const ACTIVE = new Set(['OPEN', 'MATCHED', 'HANDED_OVER', 'ON_WAY']);

/** My posted packages plus the ones I am carrying, newest first. `activeOnly` hides finished and cancelled ones. */
export function mergeActivity(sent: Shipment[], carrying: Shipment[], activeOnly = false): Mine[] {
  const seen = new Set<string>();
  const out: Mine[] = [];
  const add = (s: Shipment, mine: boolean) => {
    if (seen.has(s.id) || (activeOnly && !ACTIVE.has(s.status))) return;
    seen.add(s.id);
    out.push({ id: `${mine ? 'm' : 'c'}-${s.id}`, shipment: s, mine });
  };
  sent.forEach((s) => add(s, true));
  carrying.forEach((s) => add(s, false));
  return out.sort((a, b) => new Date(b.shipment.createdAt).getTime() - new Date(a.shipment.createdAt).getTime());
}
