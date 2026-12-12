export const filters = {
  digits: {
    fn: (v) => v.replace(/\D/g, ''),
    message: 'Only numbers are allowed',
    inputMode: 'numeric',
  },
  decimal: {
    fn: (v) => {
      const s = v.replace(/[^\d.]/g, '')
      const i = s.indexOf('.')
      return i === -1 ? s : s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '')
    },
    message: 'Only numbers and one decimal point are allowed',
    inputMode: 'decimal',
  },
  letters: {
    fn: (v) => v.replace(/[^\p{L}\s]/gu, ''),
    message: 'Only letters are allowed',
  },
  name: {
    fn: (v) => v.replace(/[^\p{L}\s.'-]/gu, ''),
    message: 'Only letters, spaces, . - and apostrophe are allowed',
  },
  phone: {
    fn: (v) => v.replace(/[^\d+\-\s()]/g, ''),
    message: 'Only digits, +, -, spaces and brackets are allowed',
    inputMode: 'tel',
  },
  email: {
    fn: (v) => v.replace(/[^A-Za-z0-9@._%+\-]/g, ''),
    message: 'Spaces and special characters are not allowed in email',
    inputMode: 'email',
  },
  alphanumeric: {
    fn: (v) => v.replace(/[^\p{L}\p{N}\s]/gu, ''),
    message: 'Only letters and numbers are allowed',
  },
  gstin: {
  fn: (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, ''),
  message: 'GSTIN has only capital letters and numbers',
},
// Manufacturer short code: sirf capital letters (chhote khud capital ho jate hain)
shortCode: {
  fn: (v) => v.toUpperCase().replace(/[^A-Z]/g, ''),
  message: 'Only letters A-Z are allowed',
},
// Document prefix (INV, PRO...): capital letters aur digits
prefix: {
  fn: (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, ''),
  message: 'Only letters and numbers are allowed',
},
regNo: {
  fn: (v) => v.replace(/[^A-Za-z0-9\-/.]/g, ''),
  message: 'Only letters, numbers and - / . are allowed',
},
}
// Range wala number filter. max se bada number type hi nahi hota.
// decimals = kitne digit dashmlav ke baad allow (0 = sirf poore number)
export const numberRange = ({ max, decimals = 0 }) => ({
  fn: (v) => {
    let s = v.replace(decimals ? /[^\d.]/g : /\D/g, '')

    if (decimals) {
      const i = s.indexOf('.')
      if (i !== -1) {
        // sirf ek dot, aur dot ke baad decimals tak digits
        s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '').slice(0, decimals)
      }
      if (s.startsWith('.')) s = '0' + s // ".5" -> "0.5"
    }

    s = s.replace(/^0+(?=\d)/, '') // "007" -> "7"

    // Value max se badi ho to akhri akshar hatate jao
    while (s.length && Number(s) > max) s = s.slice(0, -1)

    return s
  },
  message: decimals
    ? `Enter a number from 0 to ${max} (up to ${decimals} decimals)`
    : `Enter a whole number up to ${max}`,
  inputMode: decimals ? 'decimal' : 'numeric',
})
