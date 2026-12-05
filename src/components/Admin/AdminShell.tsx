"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Menu,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";

import { BrandLogo } from "@/components/Brand";
import { AdminHeaderActionsContext } from "@/components/Admin/AdminHeaderActions";
import AdminLogoutButton from "@/components/Admin/AdminLogoutButton";
import { AdminPermissionsProvider } from "@/components/Admin/AdminPermissionsContext";
import { NotificationBell } from "@/components/Layout/Navbar/NotificationBell";
import {
  ADMIN_ROLE_LABELS,
  getPermissionsForUser,
  resolveAdminRole,
  type AdminUser,
} from "@/lib/admin/permissions";
import {
  adminDashboardNavItem,
  adminNavGroups,
  adminNavItems,
  getActiveAdminNavHref,
  getAdminBreadcrumbs,
  type AdminNavItem,
} from "@/lib/admin/nav";
import { cn } from "@/lib/utils";

type AdminShellProps = {
  user: AdminUser;
  initialUnreadCount?: number;
  children: React.ReactNode;
};

export default function AdminShell({
  user,
  initialUnreadCount = 0,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const shouldReduceMotion = useReducedMotion();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [headerActionsEl, setHeaderActionsEl] = useState<HTMLDivElement | null>(null);

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [groupId]: !(prev[groupId] ?? true),
    }));
  };

  const permissions = useMemo(() => getPermissionsForUser(user), [user]);
  const roleLabel = ADMIN_ROLE_LABELS[resolveAdminRole(user.adminRole)];

  const visibleNav = useMemo(
    () =>
      adminNavItems.filter((item) => {
        const required = item.anyOfPermissions ?? [item.permission];
        return required.some((permission) => permissions.includes(permission));
      }),
    [permissions],
  );

  const activeHref = useMemo(
    () => getActiveAdminNavHref(pathname, visibleNav),
    [visibleNav, pathname],
  );

  const closeMobile = () => setMobileOpen(false);

  const sidebarContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col">
      <div className={cn("mb-3 flex items-center gap-3 border-b border-slate-200/80 px-4 py-4", collapsed && "justify-center px-2")}>
        <BrandLogo compact={collapsed} href="/admin" />
        {!collapsed ? (
          <div className="min-w-0">
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-blue-700">
              Admin Panel
            </p>
            <p className="truncate text-xs text-slate-500">{roleLabel}</p>
          </div>
        ) : null}
      </div>

      <nav aria-label="Admin navigation" className="admin-sidebar-scroll min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 pb-4">
        <ul className="space-y-1">
          <AdminSidebarLink
            item={adminDashboardNavItem}
            active={pathname === adminDashboardNavItem.href}
            collapsed={collapsed}
            onSelect={closeMobile}
          />
        </ul>

        {adminNavGroups.map((group) => {
          const items = visibleNav.filter((item) => item.group === group.id);
          if (items.length === 0) return null;

          const isGroupOpen = openGroups[group.id] ?? true;
          const showItems = collapsed || isGroupOpen;

          return (
            <div key={group.id}>
              {!collapsed ? (
                <button
                  type="button"
                  onClick={() => toggleGroup(group.id)}
                  aria-expanded={isGroupOpen}
                  className="mb-1.5 flex w-full items-center justify-between rounded-lg px-3 py-1 text-left text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500 transition hover:bg-slate-100 hover:text-navy"
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    className={cn(
                      "h-3.5 w-3.5 text-slate-400 transition-transform duration-200",
                      !isGroupOpen && "-rotate-90",
                    )}
                  />
                </button>
              ) : null}
              <AnimatePresence initial={false}>
                {showItems ? (
                  <motion.div
                    key="group-items"
                    initial={shouldReduceMotion ? false : { height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={shouldReduceMotion ? undefined : { height: 0, opacity: 0 }}
                    transition={{ duration: 0.18, ease: "easeOut" }}
                    className="overflow-hidden"
                  >
                    <ul className="space-y-1">
                      {items.map((item) => (
                        <AdminSidebarLink
                          key={item.href}
                          item={item}
                          active={activeHref === item.href}
                          collapsed={collapsed}
                          onSelect={closeMobile}
                        />
                      ))}
                    </ul>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          );
        })}
      </nav>

      <div className="border-t border-slate-200/80 p-3">
        <Link
          href="/"
          target="_blank" aria-label="View website"
          className={cn(
            "mb-2 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-navy",
            collapsed && "justify-center px-2",
          )}
        >
          <ExternalLink className="h-4 w-4" />
          {!collapsed ? "View Website" : null}
        </Link>
        <AdminLogoutButton collapsed={collapsed} />
      </div>
    </div>
  );

  return (
    <div data-admin-shell className="min-h-screen bg-[#f6f8fc]">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden border-r border-slate-200/90 bg-white text-navy transition-all duration-300 lg:block",
          collapsed ? "w-[76px]" : "w-[270px]",
        )}
      >
        {sidebarContent(collapsed)}
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          className="absolute -right-3 top-20 flex h-6 w-6 items-center justify-center rounded-full border border-slate-200 bg-white text-navy shadow-sm"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronLeft className="h-3.5 w-3.5" />
          )}
        </button>
      </aside>

      {mobileOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-navy/50 lg:hidden"
          aria-label="Close menu"
          onClick={closeMobile}
        />
      ) : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-[min(280px,calc(100vw-2rem))] border-r border-slate-200 bg-white shadow-xl transition-transform duration-300 lg:hidden",
          mobileOpen ? "translate-x-0" : "invisible -translate-x-full",
        )}
      >
        <button
          type="button"
          className="absolute right-3 top-4 rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          onClick={closeMobile}
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
        {sidebarContent(false)}
      </aside>

      <div
        className={cn(
          "min-h-screen pt-16 transition-all duration-300",
          collapsed ? "lg:pl-[76px]" : "lg:pl-[270px]",
        )}
      >
        <header
          className={cn(
            "fixed top-0 right-0 left-0 z-30 h-16 border-b border-slate-200/80 bg-white/95 backdrop-blur-md transition-all duration-300",
            collapsed ? "lg:left-[76px]" : "lg:left-[270px]",
          )}
        >
          <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                className="shrink-0 rounded-xl border border-slate-200 p-2 text-navy lg:hidden"
                onClick={() => setMobileOpen(true)}
                aria-label="Open menu"
              >
                <Menu className="h-5 w-5" />
              </button>
              <AdminBreadcrumbs pathname={pathname} />
            </div>
            <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
              <div ref={setHeaderActionsEl} className="flex items-center gap-2" />
              <NotificationBell
                variant="light"
                initialUnreadCount={initialUnreadCount}
              />
            </div>
          </div>
        </header>

        <motion.main
          initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className="px-4 py-6 sm:px-6 sm:py-8 2xl:px-9"
        >
          <AdminHeaderActionsContext.Provider value={headerActionsEl}>
            <AdminPermissionsProvider value={permissions}>{children}</AdminPermissionsProvider>
          </AdminHeaderActionsContext.Provider>
        </motion.main>
      </div>
    </div>
  );
}

function AdminSidebarLink({
  item,
  active,
  collapsed,
  onSelect,
}: {
  item: Pick<AdminNavItem, "href" | "label" | "icon">;
  active: boolean;
  collapsed: boolean;
  onSelect: () => void;
}) {
  const Icon = item.icon;
  return (
    <li>
      <Link
        href={item.href}
        onClick={onSelect}
        className={cn(
          "group flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition",
          active
            ? "border-l-2 border-blue-600 bg-blue-50 font-semibold text-blue-900"
            : "text-slate-600 hover:bg-slate-100 hover:text-navy",
          collapsed && "justify-center px-2",
        )}
        aria-current={active ? "page" : undefined}
        aria-label={collapsed ? item.label : undefined}
        title={collapsed ? item.label : undefined}
      >
        <Icon
          className={cn(
            "h-4 w-4 shrink-0",
            active ? "text-blue-700" : "text-slate-500 group-hover:text-blue-700",
          )}
        />
        {!collapsed ? <span>{item.label}</span> : null}
      </Link>
    </li>
  );
}

function AdminBreadcrumbs({ pathname }: { pathname: string }) {
  const crumbs = useMemo(() => getAdminBreadcrumbs(pathname), [pathname]);

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1.5 text-sm">
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          const isMobileParentLink =
            index === crumbs.length - 2 && Boolean(crumb.href);
          return (
            <li
              key={`${crumb.label}-${index}`}
              className={cn(
                "min-w-0 items-center gap-1.5",
                isLast || isMobileParentLink ? "inline-flex" : "hidden sm:inline-flex",
              )}
            >
              {index > 0 ? (
                <ChevronRight
                  aria-hidden="true"
                  className={cn(
                    "h-3.5 w-3.5 shrink-0 text-slate-400",
                    isLast && Boolean(crumbs[index - 1]?.href) ? "block" : "hidden sm:block",
                  )}
                />
              ) : null}
              {crumb.href && !isLast ? (
                <Link
                  href={crumb.href}
                  className="truncate font-medium text-slate-500 transition hover:text-navy"
                >
                  {crumb.label}
                </Link>
              ) : isLast ? (
                <span className="truncate text-base font-semibold tracking-tight text-navy sm:text-lg">
                  {crumb.label}
                </span>
              ) : (
                <span className="truncate font-medium text-slate-500">
                  {crumb.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
