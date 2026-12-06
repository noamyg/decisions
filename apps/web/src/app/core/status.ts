export interface StatusMeta {
  color: string;
  label: string;
  hint: string;
}

const META: Record<string, StatusMeta> = {
  Decided: { color: 'var(--mint)', label: 'Decided', hint: 'In force' },
  Proposed: { color: 'var(--sun)', label: 'Proposed', hint: 'Recommended, awaiting the owner' },
  Open: { color: 'var(--blue)', label: 'Open', hint: 'Still being discussed' },
  Superseded: { color: 'var(--lilac)', label: 'Superseded', hint: 'Replaced by a later decision' },
  Withdrawn: { color: 'var(--rose)', label: 'Withdrawn', hint: 'Taken back' },
  Closed: { color: 'var(--stone)', label: 'Closed', hint: 'Settled, no longer active' },
};

export function statusMeta(status: string): StatusMeta {
  return META[status] ?? { color: 'var(--stone-soft)', label: status, hint: 'Custom status' };
}
