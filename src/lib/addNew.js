/**
 * "+ Add new ..." in a dropdown.
 *
 * The form that asks (the origin) saves what is typed so far as a draft in sessionStorage and opens the page where the
 * thing is created, with ?new=1&for=<draft key>. That page opens its "Add" form straight away. Saving or cancelling it
 * goes back one step in the browser history (the browser's Back button does the same), and the origin restores its
 * draft and selects the new record.
 *
 * A draft belongs to one history entry (location.key), so opening the same form fresh later starts empty.
 */

export const ADD_NEW = '__add_new__'

export const ENTITIES = {
  manufacturer: { label: 'manufacturer', path: '/manufacturers', permission: 'manufacturers.create' },
  category: { label: 'category', path: '/categories', permission: 'categories.create' },
  subcategory: { label: 'subcategory', path: '/subcategories', permission: 'subcategories.create' },
  product: { label: 'product', path: '/products', permission: 'products.create' },
  hospital: { label: 'hospital', path: '/hospitals', permission: 'hospitals.create' },
  doctor: { label: 'doctor', path: '/doctors', permission: 'doctors.create' },
  vendor: { label: 'repair vendor', path: '/vendors', permission: 'vendors.create' },
}

const storageKey = (key) => `add-new:${key}`

const read = (key) => {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey(key)) ?? 'null')
  } catch {
    return null
  }
}

export const saveDraft = (key, draft) => sessionStorage.setItem(storageKey(key), JSON.stringify(draft))

export const clearDraft = (key) => sessionStorage.removeItem(storageKey(key))

// The draft of this history entry, or null. `any` skips the entry check (sent back without a history entry).
export const readDraft = (key, navKey, any = false) => {
  const draft = read(key)
  return draft && (any || draft.navKey === navKey) ? draft : null
}

// Where the origin form was (used when there is no history entry to go back to)
export const draftOrigin = (key) => read(key)?.from ?? null

// The record just created: the origin selects it when it restores its draft
export const setPicked = (key, id) => {
  const draft = read(key)
  if (draft) saveDraft(key, { ...draft, picked: String(id) })
}

// setPath({ lines: [{ a: 1 }] }, 'lines.0.a', 2) -> a copy with lines[0].a = 2
export const setPath = (obj, path, value) => {
  const copy = structuredClone(obj)
  const parts = path.split('.')
  let node = copy
  for (const part of parts.slice(0, -1)) {
    if (node[part] == null) return copy
    node = node[part]
  }
  node[parts.at(-1)] = value
  return copy
}
