export interface StatusMeta {
  color: string;
  label: string;
  hint: string;
}

const META: Record<string, StatusMeta> = {
  Decided: { color: 'var(--s-decided)', label: 'Decided', hint: 'In force' },
  Proposed: { color: 'var(--s-proposed)', label: 'Proposed', hint: 'Recommended, awaiting the owner' },
  Open: { color: 'var(--s-open)', label: 'Open', hint: 'Still being discussed' },
  Superseded: { color: 'var(--s-superseded)', label: 'Superseded', hint: 'Replaced by a later decision' },
  Withdrawn: { color: 'var(--s-withdrawn)', label: 'Withdrawn', hint: 'Taken back' },
  Closed: { color: 'var(--s-closed)', label: 'Closed', hint: 'Settled, no longer active' },
};

export function statusMeta(status: string): StatusMeta {
  return META[status] ?? { color: 'var(--s-unknown)', label: status, hint: 'Custom status' };
}
