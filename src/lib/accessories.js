// Accessories ke helpers (forms aur pages dono use karte hain)

/** Stock accessories form check: har line mein accessory aur 1+ qty, do baar nahi. Returns errors object. */
export function checkStockAccessories(lines, field = 'accessories') {
  const e = {}
  const seen = new Set()
  lines.forEach((a, i) => {
    if (!a.product_id) e[`${field}.${i}.product_id`] = 'Select an accessory'
    else if (seen.has(String(a.product_id))) e[`${field}.${i}.product_id`] = 'This accessory is added twice'
    seen.add(String(a.product_id))
    const q = Number(a.qty)
    if (!Number.isInteger(q) || q < 1) e[`${field}.${i}.qty`] = 'Enter 1 or more'
  })
  return e
}

/** Stock accessories: API body */
export const stockAccessoriesBody = (lines) => lines.map((a) => ({ product_id: Number(a.product_id), qty: Number(a.qty) }))

/** Customer ki machine ke saath wali list: khaali naam hata ke API body */
export const accessoryListBody = (rows) =>
  rows.filter((a) => a.name.trim()).map((a) => ({ name: a.name.trim(), qty: Math.max(1, Number(a.qty) || 1) }))

/** Dikhane ke liye: "Power cable x1, Pedal x2" */
export const accessoryText = (list) => (list ?? []).map((a) => `${a.name} x${a.qty}`).join(', ')
