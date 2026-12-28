// Prices that may be left empty when they are not known yet (sale, demo, purchase). They are added later on the
// record's page: the tax invoice / proforma is made then.

/** Empty, or a number with at most 2 decimals */
export const isOptionalMoney = (v) => v === '' || v == null || /^\d+(\.\d{1,2})?$/.test(String(v))

/** API value: an empty box is sent as null (not known yet) */
export const priceOrNull = (v) => (v === '' || v == null ? null : v)

/** A box with a price in it */
export const hasPrice = (v) => !(v === '' || v == null)

export const OPTIONAL_PRICE_ERROR = 'Enter a number (max 2 decimals), or leave it empty'
