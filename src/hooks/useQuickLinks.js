import { ArrowDownToLine, ArrowUpFromLine, Factory, FileText, PackagePlus, Presentation, Repeat, Replace, ShoppingCart, Siren, Wrench } from 'lucide-react'

import usePermission from './usePermission'

// Dashboard part 1: one click to start any job. Inward = what comes into the office, outward = what goes out.
// A tile opens the "new" form when the user may create, else the list; with both, a small "View all" link too.
const GROUPS = [
  {
    key: 'inward',
    title: 'Inward',
    hint: 'Coming into the office',
    icon: ArrowDownToLine,
    links: [
      { label: 'Purchase', icon: PackagePlus, list: '/purchases', create: '/purchases/new', view: 'purchases.view', make: ['purchases.create'] },
      { label: 'Repair-in', icon: Wrench, list: '/repairs', create: '/repairs/new', view: 'repairs.view', make: ['repairs.create'] },
    ],
  },
  {
    key: 'outward',
    title: 'Outward',
    hint: 'Going out to hospitals and vendors',
    icon: ArrowUpFromLine,
    links: [
      { label: 'Sale', icon: ShoppingCart, list: '/sales', create: '/sales/new', view: 'sales.view', make: ['sales.create', 'prices.view'] },
      // Buyback: a repair machine's customer takes a new machine (starts from the repair job)
      { label: 'Buyback', icon: Replace, list: '/buybacks', create: '/buybacks/new', view: 'sales.view', make: ['sales.create', 'repairs.update', 'prices.view'] },
      // Challans waiting for their tax invoice: "Make bill" on each (no "new" form, so the tile and "View all" open the same list)
      { label: 'Challan', icon: FileText, list: '/challans', create: '/challans', view: 'sales.view', make: ['sales.update', 'prices.view'], action: 'Make a bill from a challan' },
      { label: 'Demo', icon: Presentation, list: '/demos', create: '/demos/new', view: 'demos.view', make: ['demos.create', 'prices.view'] },
      { label: 'Emergency', icon: Siren, list: '/emergencies', create: '/emergencies/new', view: 'emergencies.view', make: ['emergencies.create'] },
      { label: 'Standby', icon: Repeat, list: '/standby', create: '/standby/new', view: 'standby.view', make: ['standby.create'] },
      { label: 'Vendor repair', icon: Factory, list: '/vendor-repairs', create: '/vendor-repairs/new', view: 'repairs.view', make: ['repairs.create'] },
    ],
  },
]

/** The groups and tiles this user may use (an empty list hides the whole part). */
export default function useQuickLinks() {
  const { can } = usePermission()
  return GROUPS.map((g) => ({
    ...g,
    links: g.links
      .map((l) => {
        const canMake = l.make.every((perm) => can(perm))
        const canView = can(l.view)
        if (!canMake && !canView) return null
        const action = canMake ? (l.action ?? `New ${l.label.toLowerCase()}`) : `Open ${l.label.toLowerCase()} list`
        return { ...l, to: canMake ? l.create : l.list, action, showList: canMake && canView }
      })
      .filter(Boolean),
  })).filter((g) => g.links.length)
}
