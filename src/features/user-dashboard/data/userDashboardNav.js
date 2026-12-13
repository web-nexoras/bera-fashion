import {
  CreditCard,
  LayoutDashboard,
  MapPin,
  Package,
  RotateCcw,
  Settings,
  UserRound,
} from "lucide-react";

export const ACCOUNT_SIDEBAR_TOGGLE = "account:toggle-sidebar";

export const USER_DASHBOARD_NAV_LINKS = [
  { href: "/account", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/dashboard/settings/profile", label: "Profile", icon: UserRound },
  { href: "/account/addresses", label: "Addresses", icon: MapPin },
  { href: "/account/orders", label: "Orders", icon: Package },
  { href: "/account/returns", label: "Returns", icon: RotateCcw },
  { href: "/account/transactions", label: "Transactions", icon: CreditCard },
  { href: "/account/settings", label: "Settings", icon: Settings },
];

export const USER_QUICK_ACTIONS = [
  { href: "/dashboard/settings/profile", label: "Edit profile", description: "Keep your details current", icon: UserRound },
  { href: "/account/addresses", label: "Addresses", description: "Manage delivery locations", icon: MapPin },
  { href: "/account/returns", label: "Returns", description: "Track refund requests", icon: RotateCcw },
  { href: "/account/settings", label: "Settings", description: "Tune your preferences", icon: Settings },
];
