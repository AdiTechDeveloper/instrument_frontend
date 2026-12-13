// Holder: { type: office|hospital|vendor, id, name } -> dikhane wala naam
export function holderText(holder) {
  if (!holder) return '-'
  if (holder.type === 'office') return 'Office'
  return holder.name ?? '-'
}
