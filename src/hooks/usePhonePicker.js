import { useCallback, useState } from 'react'

export const MOBILE = /^[6-9]\d{9}$/

/** Keeps valid mobiles only, each once (the first label wins). Items: { phone, label, checked }. */
export function uniqueContacts(list) {
  const seen = new Set()
  return list.filter((c) => c.phone && MOBILE.test(c.phone) && (seen.has(c.phone) ? false : seen.add(c.phone)))
}

/**
 * A customer's bill numbers: the OT contact (else the hospital phone) and the doctor are ticked; the hospital phone
 * can be ticked too. hospital: { phone, ot_contact_name, ot_contact_phone }, doctor: { name, phone }.
 */
export function customerContacts(hospital, doctor) {
  return uniqueContacts([
    { phone: hospital?.ot_contact_phone, label: `OT contact${hospital?.ot_contact_name ? ` (${hospital.ot_contact_name})` : ''}`, checked: true },
    { phone: hospital?.phone, label: 'Hospital phone', checked: !hospital?.ot_contact_phone },
    { phone: doctor?.phone, label: `Doctor${doctor?.name ? ` (${doctor.name})` : ''}`, checked: true },
  ])
}

/**
 * State for <PhonePicker>: the suggested numbers (tick / untick) plus numbers typed in.
 * check() returns an error text when the typed number was not added yet, else null.
 * reset(list) swaps the suggested numbers (another hospital or doctor chosen); numbers added by hand stay.
 */
export default function usePhonePicker(initial) {
  const [contacts, setContacts] = useState(initial)
  const [extra, setExtra] = useState('')
  const [error, setError] = useState('')

  const toggle = (phone) => setContacts((list) => list.map((c) => (c.phone === phone ? { ...c, checked: !c.checked } : c)))

  const addExtra = () => {
    const phone = extra.trim()
    if (!MOBILE.test(phone)) return setError('Enter a 10-digit mobile number (starting with 6, 7, 8 or 9).')
    setContacts((list) => (list.some((c) => c.phone === phone)
      ? list.map((c) => (c.phone === phone ? { ...c, checked: true } : c))
      : [...list, { phone, label: 'Added number', checked: true, added: true }]))
    setExtra('')
    setError('')
  }

  const reset = useCallback((list) => setContacts((old) => uniqueContacts([...list, ...old.filter((c) => c.added)])), [])

  const check = () => (extra.trim() ? 'Press "Add" to add the typed number, or clear the box.' : null)

  return { contacts, chosen: contacts.filter((c) => c.checked).map((c) => c.phone), extra, setExtra, toggle, addExtra, error, setError, check, reset }
}
