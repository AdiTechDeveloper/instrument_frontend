import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'

import usePermission from './usePermission'
import { ADD_NEW, ENTITIES, clearDraft, draftOrigin, readDraft, saveDraft, setPath, setPicked } from '../lib/addNew'

/**
 * "+ Add new ..." in a form's dropdowns, in two parts:
 *
 *   const { draft, picked } = useDraft('sale-create')             // before the form's useState calls
 *   const [hospitalId, setHospitalId] = useState(draft?.hospitalId ?? '')
 *   ...
 *   const { newOption, onSelect } = useAddNew('sale-create', () => ({ hospitalId, doctorId }))   // after them
 *   <SearchSelect value={hospitalId} onChange={onSelect('hospital', 'hospitalId', setHospitalId)}>
 *     {newOption('hospital')}
 *
 * draft:  the values saved before leaving (with the new record already set at `field`), or null.
 * picked: { field, id } of the record just created, or null.
 */
export function useDraft(key) {
  const location = useLocation()

  const [restored] = useState(() => {
    const saved = readDraft(key, location.key, location.state?.restoreDraft === key)
    if (!saved) return { draft: null, picked: null }
    const hasPick = saved.picked != null && saved.field
    return {
      draft: hasPick ? setPath(saved.values, saved.field, saved.picked) : saved.values,
      picked: hasPick ? { field: saved.field, id: saved.picked } : null,
    }
  })

  // Used once: a later visit to this form starts empty
  useEffect(() => {
    if (restored.draft) clearDraft(key)
  }, [restored, key])

  return restored
}

// getValues: returns the form's current values (plain JSON). It runs only when "+ Add new" is chosen.
export default function useAddNew(key, getValues) {
  const location = useLocation()
  const navigate = useNavigate()
  const { can } = usePermission()

  const canAdd = (entity) => can(ENTITIES[entity].permission)

  // prefill: values for the new record's form (e.g. the hospital of a new doctor)
  const addNew = (entity, field, prefill) => {
    saveDraft(key, {
      navKey: location.key,
      from: location.pathname + location.search,
      values: getValues(),
      field,
    })
    const params = new URLSearchParams({ new: '1', for: key })
    if (prefill) params.set('prefill', JSON.stringify(prefill))
    navigate(`${ENTITIES[entity].path}?${params}`)
  }

  // The first option of a dropdown (nothing when the user cannot create it)
  const newOption = (entity) =>
    canAdd(entity) ? <option value={ADD_NEW}>+ Add new {ENTITIES[entity].label}</option> : null

  // onChange for a SearchSelect: "+ Add new" leaves the page, anything else goes to setValue
  const onSelect = (entity, field, setValue, prefill) => (e) => {
    if (e.target.value === ADD_NEW) addNew(entity, field, typeof prefill === 'function' ? prefill() : prefill)
    else setValue(e.target.value)
  }

  // The same for a FormSelect: an options entry, and a react-hook-form registration that catches "+ Add new"
  const newItem = (entity) =>
    canAdd(entity) ? [{ value: ADD_NEW, label: `+ Add new ${ENTITIES[entity].label}` }] : []
  const catchNew = (registration, entity, field, prefill) => ({
    ...registration,
    onChange: (e) => {
      if (e.target.value === ADD_NEW) return addNew(entity, field, typeof prefill === 'function' ? prefill() : prefill)
      return registration.onChange(e)
    },
  })

  return { canAdd, addNew, newOption, onSelect, newItem, catchNew }
}

// A list page whose modal form used "+ Add new": the draft values, so the page can reopen that modal (does not use it up)
export function usePeekDraft(key) {
  const location = useLocation()
  const [values] = useState(() => readDraft(key, location.key, location.state?.restoreDraft === key)?.values ?? null)
  return values
}

/**
 * For a page whose "Add" form can be opened from another form's dropdown (?new=1&for=<key>).
 *
 * open:    open the "Add" form straight away (only on the first render).
 * prefill: values for that form.
 * finish(created): call when the form closes; it goes back to the form that asked.
 */
export function useCreateLink(permission) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { can } = usePermission()

  const forKey = params.get('for')
  const [open] = useState(() => params.get('new') === '1' && can(permission))
  const [prefill] = useState(() => {
    try {
      return JSON.parse(params.get('prefill') ?? 'null') ?? undefined
    } catch {
      return undefined
    }
  })

  const finish = (created) => {
    if (!forKey) {
      navigate(location.pathname, { replace: true })
      return
    }
    if (created?.id != null) setPicked(forKey, created.id)
    // React Router counts the entries of this tab: go back if there is somewhere to go
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1)
    else navigate(draftOrigin(forKey) ?? '/', { replace: true, state: { restoreDraft: forKey } })
  }

  return { open, prefill, finish }
}
