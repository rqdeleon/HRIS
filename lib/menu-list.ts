import { useParams } from "next/navigation";

import {
  ShieldCheck,
  Clock,
  Settings,
  LayoutDashboard,
  DollarSign,
  LucideIcon,
  UsersIcon,
  FileChartLine,
  Receipt,
  User2,
  Upload
} from "lucide-react";

type Submenu = {
  href: string;
  label: string;
  active: boolean;
};

type Menu = {
  href: string;
  label: string;
  active: boolean;
  icon: LucideIcon
  submenus: Submenu[];
};

type Group = {
  groupLabel: string;
  menus: Menu[];
};

export function getMenuList(pathname: string): Group[] {
  const params = useParams();

  return [
    {
      groupLabel: "",
      menus: [
        {
          href: `/dashboard/`,
          label: "Dashboard",
          active: pathname === `/dashboard`,
          icon: LayoutDashboard,
          submenus: []
        },
        {
          href: `/employees/`,
          label: "Employees",
          active: false,
          icon: UsersIcon,
          submenus: [
            {
              href:'/employees',
              label: "Employees",
              active: pathname === "/employees"
            },
            {
              href:'/employees/upload',
              label: "Bulk Upload",
              active: pathname === "/employees/upload"
            },

          ]
        },
        {
          href: `/attendance/`,
          label: "Attendance",
          active: false,
          icon: Clock,
          submenus: [
            {
              href: "/attendance/",
              label: "Records",
              active: pathname === "/attendance",
            },
            {
              href: "/attendance/upload",
              label: "Upload",
              active: pathname === "/attendance/upload",
            }
          ]
        },
        {
          href: `/payroll/`,
          label: "Payroll",
          active: pathname === `/payroll`,
          icon: DollarSign,
          submenus: []
        },
      ]
    },
    {
      groupLabel: "Reports",
      menus: [
        {
          href: `/report/`,
          label: "Report",
          active: pathname.includes("/report"),
          icon: FileChartLine,
          submenus: []
        },
        {
          href: `/payslip`,
          label: "Payslip",
          active: pathname.includes("/Payslip"),
          icon: Receipt,
          submenus: []
        }
      ]
    },    
    {
      groupLabel: "Settings",
      menus: [
        {
          href: `/setup/`,
          label: "Setup",
          active: pathname.includes("/setup/"),
          icon: Settings,
          submenus: []
        },
        {
          href: `/users/`,
          label: "User",
          active: pathname.includes("/users/"),
          icon: User2,
          submenus: []
        },
        {
          href: `/admin`,
          label: "Session",
          active: pathname.includes("/admin"),
          icon: ShieldCheck,
          submenus: []
        }
      ]
    }
  ];
}
