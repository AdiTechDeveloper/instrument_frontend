import toast from 'react-hot-toast'

const numbers = (n) => `${n} number${n === 1 ? '' : 's'}`

/**
 * Toast of what really went on WhatsApp (the server counts only the messages the provider accepted).
 * prefix: what was saved, e.g. "Invoice INV/2026-27/0004 created."; what: "Bill", "Proof", "Sale message and bill".
 * A failed number shows as an error, so nobody thinks the customer got it.
 */
export function toastWhatsApp(prefix, what, sent = 0, failed = 0) {
  const lead = prefix ? `${prefix} ` : ''
  if (!sent && !failed) return toast.success(`${lead}Nothing was sent on WhatsApp.`, { duration: 6000 })
  if (!failed) return toast.success(`${lead}${what} sent to ${numbers(sent)} on WhatsApp.`, { duration: 6000 })
  const missed = sent ? `${what} sent to ${sent} of ${sent + failed} numbers; ${numbers(failed)} did not get it` : `${what} NOT sent on WhatsApp (${numbers(failed)})`
  return toast.error(`${lead}${missed}. WhatsApp did not take it: the Message log shows why.`, { duration: 10000 })
}
