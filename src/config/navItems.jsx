import {
  LayoutDashboard,
  Factory,
  Tags,
  Layers,
  Package,
  Building2,
  Stethoscope,
  Users,
} from "lucide-react";

export const navGroups = [
  {
    title: null,
    items: [
      { label: "Dashboard", to: "/", icon: LayoutDashboard, permission: null },
    ],
  },
  {
    title: "Administration",
    items: [
      { label: "Users", to: "/users", icon: Users, permission: "users.view" },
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
    ],
  },
];
