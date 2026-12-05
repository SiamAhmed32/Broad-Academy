import { Suspense, type ReactNode } from "react";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";
import { getCurrentUser } from "@/lib/auth/session";
import { getNavSession } from "@/lib/nav/session";

async function DesktopNavigation() {
  const user = await getCurrentUser();
  const navSession = user ? await getNavSession(user) : null;
  return <Navbar navSession={navSession} />;
}

const Layout = ({ children }: { children: ReactNode }) => {

  return (
    <>
      {/*
        Mobile no longer gets a top header: MobileBottomNav (mounted globally
        in the root layout) already carries Home, Dashboard, More, and either
        Exams or Notifications, so the hamburger menu and notification bell
        that used to live here would just be a second, weaker copy of it.
      */}
      <header className="sticky top-0 z-[100] hidden border-b border-btnBg/10 bg-[#e8f1fd]/95 backdrop-blur-md shadow-[0_2px_12px_rgba(22,51,81,0.06)] lg:block">
        <Suspense fallback={<div className="h-20" aria-hidden="true" />}>
          <DesktopNavigation />
        </Suspense>
      </header>
      <main className="flex-1">
        {children}
      </main>
      <Footer />
    </>
  );
};

export default Layout;
