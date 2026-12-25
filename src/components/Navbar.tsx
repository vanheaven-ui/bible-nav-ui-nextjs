"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "../store/authStore";
import { useVerseStore } from "../store/verseStore";
import { signOut } from "next-auth/react";
import {
  BookOpen,
  LogIn,
  LogOut,
  PenLine,
  Star,
} from "lucide-react";
import ReferenceJump from "./ReferenceJump";

// --- Interface Definitions (Unchanged) ---
interface MenuItem {
  name: string;
  href: string;
  authenticated: boolean;
  icon: React.ReactNode;
}
interface ActionLink {
  name: string;
  href: string;
  type: "link";
  icon: React.ReactNode;
}
interface ActionButton {
  name: string;
  onClick: () => void;
  type: "button";
  icon: React.ReactNode;
}
type AuthAction = ActionLink | ActionButton;

const Navbar: React.FC = () => {
  const { isAuthenticated, user, clearAuth } = useAuthStore();
  
  const { hasNewVerse } = useVerseStore();
  const router = useRouter();
  const pathname = usePathname();
  // We use `isMobileMenuOpen` to control the mobile-specific peel animation
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const lastScrollY = useRef(0);
  const menuOpenRef = useRef(false);

  // Auto-hide: scrolling down past ~120px slides the header away; any upward
  // scroll or return near the top brings it back. Never hides while the
  // mobile menu is open. `invisible` ( transitioned ) keeps hidden nav links
  // out of the tab order and accessibility tree.
  useEffect(() => {
    menuOpenRef.current = isMobileMenuOpen;
    if (isMobileMenuOpen) setIsHidden(false);
  }, [isMobileMenuOpen]);

  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;
      const delta = y - lastScrollY.current;
      lastScrollY.current = y;
      setIsScrolled(y > 50);
      if (menuOpenRef.current || y < 80 || delta < -4) {
        setIsHidden(false);
      } else if (delta > 4 && y > 120) {
        setIsHidden(true);
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const mobileToggleRef = useRef<HTMLButtonElement | null>(null);
  const mobilePanelRef = useRef<HTMLDivElement | null>(null);

  // Mobile menu a11y: Escape closes, focus moves to the first item on open
  // and returns to the toggle on close.
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const panel = mobilePanelRef.current;
    panel
      ?.querySelector<HTMLElement>("a, button")
      ?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsMobileMenuOpen(false);
        mobileToggleRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isMobileMenuOpen]);

  // Logout handler (Updated to use isMobileMenuOpen)
  const handleLogout = async () => {
    try {
      await signOut({ redirect: false });
      clearAuth();
      setIsMobileMenuOpen(false); // Close the mobile menu after logout
      router.push("/login");
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  const menuItems: MenuItem[] = [
    {
      name: "Books",
      href: "/books",
      authenticated: false,
      icon: <BookOpen size={16} aria-hidden="true" />,
    },
    {
      name: "Favorites",
      href: "/favorites",
      authenticated: true,
      icon: <Star size={16} aria-hidden="true" />,
    },
  ];

  const authActions: AuthAction[] = isAuthenticated
    ? [
        {
          name: "Logout",
          onClick: handleLogout,
          type: "button",
          icon: <LogOut size={14} aria-hidden="true" />,
        },
      ]
    : [
        {
          name: "Login",
          href: "/login",
          type: "link",
          icon: <LogIn size={14} aria-hidden="true" />,
        },
        {
          name: "Sign Up",
          href: "/signup",
          type: "link",
          icon: <PenLine size={14} aria-hidden="true" />,
        },
      ];

  const baseClasses = "transition-all duration-500 ease-in-out";

  // Render menu items
  const renderMenuItems = (isMobile = false) =>
    menuItems.map(
      (item) =>
        (!item.authenticated || isAuthenticated) && (
          <Link
            key={item.name}
            href={item.href}
            onClick={isMobile ? () => setIsMobileMenuOpen(false) : undefined}
            className={`
              relative z-20 flex items-center space-x-2 font-medium 
              ${
                isMobile
                  ? "text-lg justify-start w-full px-6 py-3"
                  : "px-4 py-2 text-sm md:py-1"
              }
              ${baseClasses}
              ${
                pathname === item.href
                  ? "bg-olive text-parchment shadow-sm"
                  : "text-ink hover:bg-olive/10"
              }
              rounded-full
            `}
          >
            <span>{item.icon}</span>
            <span className={`${isMobile ? "flex-grow" : ""}`}>
              {item.name}
            </span>
          </Link>
        )
    );

  // Render auth actions for the vertical pill module (Desktop Only)
  const renderDesktopAuthActions = () => (
    <div
      className={`
            hidden lg:flex flex-row items-center gap-1 px-3 py-1.5 rounded-full border border-sand
            bg-parchment/70 backdrop-blur-sm ${baseClasses}
        `}
    >
      {authActions.map((action) =>
        action.type === "button" ? (
          <button
            key={action.name}
            onClick={(action as ActionButton).onClick}
            className="text-center px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors bg-olive/10 text-olive hover:bg-olive/20 border border-olive/30"
          >
            {action.name}
          </button>
        ) : (
          <Link
            key={action.name}
            href={(action as ActionLink).href}
            className={`text-center px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors
              ${
                action.name === "Login"
                  ? "border border-olive/40 text-olive hover:bg-olive/10"
                  : "bg-olive text-parchment hover:bg-ink"
              }
            `}
          >
            {action.name}
          </Link>
        )
      )}
    </div>
  );

  // Render Auth Actions for Mobile Menu
  const renderMobileAuthActions = () => (
    <div className="flex flex-col w-full space-y-3 mt-8">
      {authActions.map((action) =>
        action.type === "button" ? (
          <button
            key={action.name}
            onClick={(action as ActionButton).onClick}
            className="w-full py-2 bg-olive/10 text-olive border border-olive/30 rounded-lg font-bold hover:bg-olive/20 transition-colors"
          >
            {action.name}
          </button>
        ) : (
          <Link
            key={action.name}
            href={(action as ActionLink).href}
            onClick={() => setIsMobileMenuOpen(false)}
            className={`w-full text-center py-2 rounded-lg font-bold transition-colors
                    ${
                      action.name === "Login"
                        ? "border border-olive/40 text-olive hover:bg-olive/10"
                        : "bg-olive text-parchment hover:bg-ink"
                    }
                    `}
          >
            {action.name}
          </Link>
        )
      )}
    </div>
  );

  return (
    <header
      className={`fixed top-0 left-0 w-full z-50 ${baseClasses} motion-reduce:transition-none ${
        isHidden ? "-translate-y-full invisible" : "translate-y-0 visible"
      }`}
    >
      {/* ==================================================================== */}
      {/* DESKTOP/LARGE SCREEN NAVBAR (collapses on scroll) */}
      {/* ==================================================================== */}
      <nav
        className={`hidden lg:flex relative max-w-7xl mx-auto ${
          isScrolled ? "mt-1.5 shadow-xl" : "mt-3 shadow-2xl"
        } border-b-2 border-t-2 border-olive/25 rounded-2xl
        items-center justify-between px-4 sm:px-6 lg:px-8 h-16 ${baseClasses}
        `}
      >
        {/* Ribbon surface — flat paper, hairline border */}
        <div
          className={`absolute inset-0 rounded-2xl -z-10 border border-sand/70 ${
            isScrolled
              ? "bg-parchment/80 backdrop-blur-sm"
              : "bg-parchment/90 backdrop-blur-sm"
          } ${baseClasses}`}
        />

        {/* Content */}
        <Link
          href="/"
          className={`relative z-20 flex items-center space-x-2 font-extrabold flex-shrink-0 group ${
            isScrolled ? "text-xl" : "text-2xl"
          } ${baseClasses} text-ink`}
        >
          <BookOpen
            size={isScrolled ? 22 : 26}
            className="text-olive"
            aria-hidden="true"
          />
          <span className="tracking-wide">Bible Nav</span>
        </Link>

        <div className="flex items-center space-x-2 relative z-20 h-full">
          <div className="flex items-center space-x-2 p-1 bg-parchment/60 rounded-full border border-sand/50">
            {renderMenuItems()}
          </div>
          <ReferenceJump variant="desktop" />
        </div>

        <div className="flex items-center space-x-4 relative z-20">
          {isAuthenticated ? (
            <span className="relative font-semibold text-sm px-4 py-2 text-ink bg-parchment/60 rounded-full border border-sand/50">
              Hello, {user?.username || "Seeker"}!
              {hasNewVerse && (
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-pulse"></span>
              )}
            </span>
          ) : null}
          {renderDesktopAuthActions()}
        </div>
      </nav>

      {/* ==================================================================== */}
      {/* MOBILE/MEDIUM SCREEN NAVBAR (Fixed Header + Peeling Scroll Tab) */}
      {/* ==================================================================== */}
      <div
        className={`lg:hidden fixed top-0 left-0 w-full h-16 bg-parchment/95 backdrop-blur-sm border-b border-sand shadow-sm flex items-center justify-between px-4 z-50`}
      >
        {/* Logo (Standard for small screens) */}
        <Link
          href="/"
          className="flex items-center space-x-2 font-extrabold text-2xl text-ink"
        >
          <BookOpen size={26} className="text-olive" aria-hidden="true" />
          <span className="tracking-wide">Bible Nav</span>
        </Link>

        {/* Mobile Menu Tab Button (Unique Design) */}
        <button
          ref={mobileToggleRef}
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          aria-expanded={isMobileMenuOpen}
          aria-controls="mobile-nav-panel"
          className={`relative p-3 rounded-l-full bg-olive text-parchment hover:bg-ink transition-colors duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-ink shadow-md
          ${isMobileMenuOpen ? "transform -translate-x-2" : ""}`}
          aria-label={isMobileMenuOpen ? "Close navigation" : "Open navigation"}
        >
          {/* Icon using existing SVGs */}
          <svg
            className="w-6 h-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            {isMobileMenuOpen ? (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="3"
                d="M6 18L18 6M6 6l12 12"
              />
            ) : (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="3"
                d="M4 6h16M4 12h16M4 18h16"
              />
            )}
          </svg>
        </button>
      </div>

      {/* PEELING SCROLL TAB MENU */}
      <div
        id="mobile-nav-panel"
        ref={mobilePanelRef}
        className={`lg:hidden fixed top-0 right-0 h-full w-[80%] max-w-sm pt-20 pb-4 
          bg-parchment border-l border-sand shadow-2xl z-40
          transform transition-all duration-500 ease-in-out
          ${isMobileMenuOpen ? "translate-x-0 visible" : "translate-x-full invisible"}`}
      >
        <div className="flex flex-col items-start space-y-2 p-6 h-full">
          {/* User Greeting */}
          {isAuthenticated && (
            <span className="relative font-semibold text-lg px-4 py-2 text-ink bg-parchment rounded-full border border-sand mb-4 w-full text-center">
              Hello, {user?.username || "Seeker"}!
              {hasNewVerse && (
                <span className="absolute top-0 right-0 w-3 h-3 bg-red-500 rounded-full animate-pulse"></span>
              )}
            </span>
          )}

          {/* Go to reference */}
          <div className="w-full pb-4 border-b border-sand">
            <ReferenceJump
              variant="mobile"
              onNavigate={() => setIsMobileMenuOpen(false)}
            />
          </div>

          {/* Menu Links */}
          <div className="flex flex-col w-full space-y-3 border-b border-sand pb-4">
            {renderMenuItems(true)}
          </div>

          {/* Auth Actions (Login/Signup/Logout) */}
          <div className="mt-auto w-full">{renderMobileAuthActions()}</div>
        </div>
      </div>

      {/* Overlay to close menu on tap */}
      {isMobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-30"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}
    </header>
  );
};

export default Navbar;
