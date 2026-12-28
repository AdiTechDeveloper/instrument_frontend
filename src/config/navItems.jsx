import {
  LayoutDashboard,
  Factory,
  Tags,
  Layers,
  Package,
  Building2,
  Stethoscope,
  Users,
  Wrench,
  Settings,
  ShoppingCart,
  Boxes,
  Hammer,
  ClipboardList,
  ScanLine,
  Truck,
  Receipt,
  Presentation,
  LifeBuoy,
  Siren,
  MessageSquareText,
  ScrollText,
  FileSpreadsheet,
  CalendarCheck,
  Sparkles,
  FileText,
  Repeat,
} from "lucide-react";

export const navGroups = [
  {
    title: null,
    items: [
      { label: "Dashboard", to: "/", icon: LayoutDashboard, permission: null },
      // superAdmin: shown only to the super admin (business chat with Gemini)
      { label: "AI assistant", to: "/ai", icon: Sparkles, permission: null, superAdmin: true },
    ],
  },
  {
    title: "Operations",
    items: [
      { label: "My jobs", to: "/my-jobs", icon: ClipboardList, permission: null },
      { label: "Scan", to: "/scan", icon: ScanLine, permission: "units.scan" },
      { label: "Dispatches", to: "/dispatches", icon: Truck, permission: "dispatches.view" },
    ],
  },
  {
    title: "Sales",
    items: [
      { label: "Sales", to: "/sales", icon: Receipt, permission: "sales.view" },
      { label: "Challans (bill pending)", to: "/challans", icon: FileText, permission: "sales.view" },
      { label: "Buybacks", to: "/buybacks", icon: Repeat, permission: "sales.view" },
      { label: "Warranty & AMC", to: "/amc", icon: CalendarCheck, permission: "sales.view" },
      { label: "Demos", to: "/demos", icon: Presentation, permission: "demos.view" },
    ],
  },
  {
    title: "Service",
    items: [
      { label: "Vendor repairs", to: "/vendor-repairs", icon: Wrench, permission: "repairs.view" },
      { label: "Standby", to: "/standby", icon: LifeBuoy, permission: "standby.view" },
      { label: "Emergencies", to: "/emergencies", icon: Siren, permission: "emergencies.view" },
    ],
  },
  {
    title: "Inventory",
    items: [
      { label: "Purchases", to: "/purchases", icon: ShoppingCart, permission: "purchases.view" },
      // Stock: shown with either units.view or stock.view
      { label: "Stock", to: "/stock", icon: Boxes, permission: ["units.view", "stock.view"] },
      { label: "Repairs", to: "/repairs", icon: Hammer, permission: "repairs.view" },
    ],
  },
  {
    title: "Administration",
    items: [
      { label: "Reports", to: "/reports", icon: FileSpreadsheet, permission: "reports.view" },
      { label: "Users", to: "/users", icon: Users, permission: "users.view" },
      { label: "Settings", to: "/settings", icon: Settings, permission: "settings.view" },
      { label: "Message templates", to: "/message-templates", icon: MessageSquareText, permission: "settings.view" },
      { label: "Message log", to: "/message-log", icon: ScrollText, permission: "settings.view" },
    ],
  },
  {
    title: "Master data",
    items: [
      {
        label: "Manufacturers",
        to: "/manufacturers",
        icon: Factory,
        permission: "manufacturers.view",
      },
      {
        label: "Categories",
        to: "/categories",
        icon: Tags,
        permission: "categories.view",
      },
      {
        label: "Subcategories",
        to: "/subcategories",
        icon: Layers,
        permission: "subcategories.view",
      },
      {
        label: "Products",
        to: "/products",
        icon: Package,
        permission: "products.view",
      },
      {
        label: "Hospitals",
        to: "/hospitals",
        icon: Building2,
        permission: "hospitals.view",
      },
      {
        label: "Doctors",
        to: "/doctors",
        icon: Stethoscope,
        permission: "doctors.view",
      },
      {
        label: "Repair vendors",
        to: "/vendors",
        icon: Wrench,
        permission: "vendors.view",
      },
    ],
  },
];
