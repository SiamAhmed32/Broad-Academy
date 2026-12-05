import assert from "node:assert/strict";
import { test } from "node:test";
import {
  adminDashboardNavItem,
  adminNavItems,
  getActiveAdminNavHref,
} from "./nav";

test("adminDashboardNavItem points to /admin with Dashboard label", () => {
  assert.equal(adminDashboardNavItem.label, "Dashboard");
  assert.equal(adminDashboardNavItem.href, "/admin");
  assert.ok(adminDashboardNavItem.icon);
});

test("adminNavItems excludes /admin so dashboard is not duplicated in quick actions", () => {
  assert.equal(
    adminNavItems.some((item) => item.href === "/admin"),
    false,
  );
});

test("getActiveAdminNavHref returns null on /admin so only Dashboard is active", () => {
  assert.equal(getActiveAdminNavHref("/admin", adminNavItems), null);
});

test("getActiveAdminNavHref highlights longest matching section route", () => {
  assert.equal(getActiveAdminNavHref("/admin/about", adminNavItems), "/admin/about");
  assert.equal(
    getActiveAdminNavHref("/admin/exams/manage/123/questions", adminNavItems),
    "/admin/exams/manage",
  );
  assert.equal(
    getActiveAdminNavHref("/admin/exams/monitoring/att-1", adminNavItems),
    "/admin/exams",
  );
});
