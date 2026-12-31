/**
 * Digits only of a phone number, up to max. For 10: a leading +91 / 91 (12 digits) or 0 (11 digits) is dropped.
 * Old saved numbers ("+91 98765-43210") are cleaned the same way when a form opens.
 */
export const phoneDigits = (v, max = 10) => {
  let d = String(v ?? '').replace(/\D/g, '')
  if (max === 10) {
    if (d.length === 12 && d.startsWith('91')) d = d.slice(2)
    else if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
  }
  return d.slice(0, max)
}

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
  // Mobile / phone: digits only, no more than 10 can be typed. Paste "+91 98765 43210" -> 9876543210
  phone: {
    fn: (v) => phoneDigits(v),
    message: 'Only digits are allowed, 10 at most',
    inputMode: 'numeric',
    max: 10,
  },
  // Foreign number (manufacturer): digits only, up to 15 with the country code
  intlPhone: {
    fn: (v) => phoneDigits(v, 15),
    message: 'Only digits are allowed, 15 at most (with the country code)',
    inputMode: 'numeric',
    max: 15,
  },
  // Sign in name: capitals are turned to small letters
  username: {
    fn: (v) => v.toLowerCase().replace(/[^a-z0-9._-]/g, ''),
    message: 'Only small letters, numbers and . _ - are allowed',
  },
  // Sign in box: a username or an email (like Instagram), small letters, no spaces
  login: {
    fn: (v) => v.toLowerCase().replace(/[^a-z0-9@._%+-]/g, ''),
    message: 'Spaces and special characters are not allowed',
    inputMode: 'email',
  },
  email: {
    fn: (v) => v.replace(/[^A-Za-z0-9@._%+-]/g, ''),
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
// Manufacturer short code: capital letters only (lower case is turned to capitals)
shortCode: {
  fn: (v) => v.toUpperCase().replace(/[^A-Z]/g, ''),
  message: 'Only letters A-Z are allowed',
},
// Document prefix (INV, PRO...): capital letters and digits
prefix: {
  fn: (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, ''),
  message: 'Only letters and numbers are allowed',
},
regNo: {
  fn: (v) => v.replace(/[^A-Za-z0-9\-/.]/g, ''),
  message: 'Only letters, numbers and - / . are allowed',
},
}
// Number filter with a range. A number above max cannot be typed.
// decimals = digits allowed after the decimal point (0 = whole numbers only)
export const numberRange = ({ max, decimals = 0 }) => ({
  fn: (v) => {
    let s = v.replace(decimals ? /[^\d.]/g : /\D/g, '')

    if (decimals) {
      const i = s.indexOf('.')
      if (i !== -1) {
        // one dot only, and up to `decimals` digits after it
        s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '').slice(0, decimals)
      }
      if (s.startsWith('.')) s = '0' + s // ".5" -> "0.5"
    }

    s = s.replace(/^0+(?=\d)/, '') // "007" -> "7"

    // While the value is above max, drop the last character
    while (s.length && Number(s) > max) s = s.slice(0, -1)

    return s
  },
  message: decimals
    ? `Enter a number from 0 to ${max} (up to ${decimals} decimals)`
    : `Enter a whole number up to ${max}`,
  inputMode: decimals ? 'decimal' : 'numeric',
})
