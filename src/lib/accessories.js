// Accessory helpers (used by forms and pages)
import { isOptionalMoney, OPTIONAL_PRICE_ERROR, priceOrNull } from './price'

/** Stock accessories form check: each line needs an accessory and qty 1+, no duplicates (withPrice: a valid price, or empty = not known yet). Returns an errors object. */
export function checkStockAccessories(lines, field = 'accessories', withPrice = false) {
  const e = {}
  const seen = new Set()
  lines.forEach((a, i) => {
    if (!a.product_id) e[`${field}.${i}.product_id`] = 'Select an accessory'
    else if (seen.has(String(a.product_id))) e[`${field}.${i}.product_id`] = 'This accessory is added twice'
    seen.add(String(a.product_id))
    const q = Number(a.qty)
    const scanned = a.pack_codes?.length ?? 0
    if (!Number.isInteger(q) || q < 1) e[`${field}.${i}.qty`] = 'Enter 1 or more'
    else if (q < scanned) e[`${field}.${i}.qty`] = `${scanned} packs are scanned: qty must be at least ${scanned}`
    if (withPrice && !isOptionalMoney(a.unit_price)) e[`${field}.${i}.unit_price`] = OPTIONAL_PRICE_ERROR
  })
  return e
}

/** Stock accessories: API body */
export const stockAccessoriesBody = (lines, withPrice = false) =>
  lines.map((a) => ({
    product_id: Number(a.product_id),
    qty: Number(a.qty),
    ...(withPrice ? { unit_price: priceOrNull(a.unit_price) } : {}),
    // The packs scanned in the form go out first; the rest are the oldest packs in stock.
    ...(a.pack_codes?.length ? { pack_codes: a.pack_codes } : {}),
  }))

/**
 * A scanned pack (from /packs/lookup) joins its accessory's line, or starts a new line (extra: more fields for it).
 * The qty goes up when there are more scanned packs than the qty. Returns the new lines, or an error text.
 */
export function addScannedPack(lines, pack, extra = {}) {
  if (pack.status !== 'in_stock') return `Pack ${pack.code} is "${pack.status_label}", not in stock.`
  if (lines.some((l) => (l.pack_codes ?? []).includes(pack.code))) return `Pack ${pack.code} is already added.`
  const productId = String(pack.product.id)
  const i = lines.findIndex((l) => String(l.product_id) === productId)
  if (i === -1) return [...lines, { key: crypto.randomUUID(), product_id: productId, qty: '1', pack_codes: [pack.code], ...extra }]
  return lines.map((l, j) => {
    if (j !== i) return l
    const codes = [...(l.pack_codes ?? []), pack.code]
    return { ...l, pack_codes: codes, qty: String(Math.max(Number(l.qty) || 0, codes.length)) }
  })
}

/** A line without one scanned pack (the qty stays as typed). */
export const removeScannedPack = (lines, i, code) =>
  lines.map((l, j) => (j === i ? { ...l, pack_codes: (l.pack_codes ?? []).filter((c) => c !== code) } : l))

/** The list that came with the customer's machine: API body without empty names */
export const accessoryListBody = (rows) =>
  rows.filter((a) => a.name.trim()).map((a) => ({ name: a.name.trim(), qty: Math.max(1, Number(a.qty) || 1) }))

/** For display: "Power cable x1, Pedal x2" */
export const accessoryText = (list) => (list ?? []).map((a) => `${a.name} x${a.qty}`).join(', ')
