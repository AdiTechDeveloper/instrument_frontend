// Direct exchange (buyback with no repair job): the old machines entered in the sale form (DirectOldMachines).

export const MAX_OLD_MACHINES = 20
// A known machine can be exchanged only while it is with the customer
const AT_CUSTOMER = ['sold', 'repaired_delivered']
const MFR_SERIAL = /^[A-Za-z0-9][A-Za-z0-9\-/._]*$/

export const newOldMachine = () => ({
  key: crypto.randomUUID(),
  query: '',
  searched: null,
  matches: [],
  searching: false,
  unit: null, // a known machine of the hospital
  newUnit: null, // { product_id, mfr_serial_no }: not in the system yet, registered with our serial on save
  withUs: true, // here at the office now; false = collected at the hospital (also with the delivery)
  to: 'repair', // repair = a check first; stock = it works
})

/** Why a known machine cannot be exchanged for this hospital, or null. */
export const blockedWhy = (unit, hospitalId) => {
  if (unit.ownership === 'own' || !AT_CUSTOMER.includes(unit.status?.value)) {
    return `It is "${unit.status?.label}". Only a customer's machine that is with them (sold or delivered after repair) can be exchanged. A machine on a repair job is bought back from the repair job.`
  }
  if (hospitalId && unit.owner_hospital && String(unit.owner_hospital.id) !== String(hospitalId)) {
    return `It belongs to ${unit.owner_hospital.name}, not the selected hospital.`
  }
  return null
}

/** Client checks before saving: { 'machines.0.unit_id': '...' }. */
export function oldMachineErrors(machines, hospitalId) {
  const e = {}
  if (machines.length === 0) e.machines = 'Add the old machine the customer gives back.'
  const seen = new Set()
  machines.forEach((m, i) => {
    if (m.unit) {
      const why = blockedWhy(m.unit, hospitalId)
      if (why) e[`machines.${i}.unit_id`] = why
      else if (seen.has(m.unit.id)) e[`machines.${i}.unit_id`] = 'This machine is added twice.'
      seen.add(m.unit.id)
    } else if (m.newUnit) {
      if (!m.newUnit.product_id) e[`machines.${i}.product_id`] = 'Select the product.'
      const serial = m.newUnit.mfr_serial_no.trim()
      if (!serial) e[`machines.${i}.mfr_serial_no`] = 'Enter the manufacturer serial.'
      else if (!MFR_SERIAL.test(serial)) e[`machines.${i}.mfr_serial_no`] = 'Use letters, digits and - / . _ only (no spaces).'
    } else {
      e[`machines.${i}.unit_id`] = 'Search the old machine by serial (or register it).'
    }
  })
  return e
}

/** The body for POST /buybacks/direct. */
export const oldMachinesBody = (machines) => machines.map((m) => ({
  ...(m.unit ? { unit_id: m.unit.id } : { product_id: Number(m.newUnit.product_id), mfr_serial_no: m.newUnit.mfr_serial_no.trim() }),
  with_us: m.withUs,
  old_machine: m.to,
}))
