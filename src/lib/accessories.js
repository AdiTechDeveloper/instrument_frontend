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
    if (!Number.isInteger(q) || q < 1) e[`${field}.${i}.qty`] = 'Enter 1 or more'
    if (withPrice && !isOptionalMoney(a.unit_price)) e[`${field}.${i}.unit_price`] = OPTIONAL_PRICE_ERROR
  })
  return e
}

/** Stock accessories: API body */
export const stockAccessoriesBody = (lines, withPrice = false) =>
  lines.map((a) => ({ product_id: Number(a.product_id), qty: Number(a.qty), ...(withPrice ? { unit_price: priceOrNull(a.unit_price) } : {}) }))

/** The list that came with the customer's machine: API body without empty names */
export const accessoryListBody = (rows) =>
  rows.filter((a) => a.name.trim()).map((a) => ({ name: a.name.trim(), qty: Math.max(1, Number(a.qty) || 1) }))

/** For display: "Power cable x1, Pedal x2" */
export const accessoryText = (list) => (list ?? []).map((a) => `${a.name} x${a.qty}`).join(', ')
