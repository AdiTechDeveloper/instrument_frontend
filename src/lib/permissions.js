// Permission ke code (jaise "sales.create", "units.scan") ki jagah user ko dikhne wale naam.

const MODULE_NAMES = {
  manufacturers: 'Manufacturers', categories: 'Categories', subcategories: 'Subcategories', products: 'Products',
  hospitals: 'Hospitals', doctors: 'Doctors', vendors: 'Repair vendors', purchases: 'Purchases', units: 'Machines (units)',
  stock: 'Accessory stock', sales: 'Sales', demos: 'Demos', repairs: 'Repairs', standby: 'Standby', emergencies: 'Emergencies',
  dispatches: 'Deliveries & pickups', returns: 'Returns', invoices: 'Invoices', reports: 'Reports', settings: 'Settings', users: 'Users',
}

const ACTION_NAMES = { view: 'View', create: 'Create', update: 'Edit', delete: 'Delete' }

const SPECIAL_NAMES = {
  'prices.view': 'See prices and costs',
  'vendors.view_identity': "See repair vendors' real name and contact",
  'units.scan': 'Scan machines (Scan page)',
  'dispatches.otp_override': 'Complete a delivery without OTP',
  'units.status_reverse': "Undo a machine's last status change",
}

export const moduleLabel = (module) => MODULE_NAMES[module] ?? module.replace(/[-_]/g, ' ')
export const actionLabel = (action) => ACTION_NAMES[action] ?? action

/** "sales.create" -> "Sales: Create", "prices.view" -> "See prices and costs" */
export function permissionLabel(name) {
  if (SPECIAL_NAMES[name]) return SPECIAL_NAMES[name]
  const [module, action] = name.split('.')
  return `${moduleLabel(module)}: ${actionLabel(action)}`
}
