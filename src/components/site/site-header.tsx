"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as React from "react";
import { MenuIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { SiteContainer } from "@/components/site/site-container";
import { NAV_LINKS } from "@/components/site/site-nav";

export function SiteLogo({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      className={`inline-flex min-h-11 items-center rounded-md focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${className}`}
      aria-label="SetuServe home"
    >
      <Image
        src="/setuserve-lockup.png"
        alt="SetuServe — Connecting Services. Empowering Businesses."
        width={412}
        height={85}
        priority
        className="h-9 w-auto sm:h-10"
      />
    </Link>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <>
      {NAV_LINKS.map((link) => {
        const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`inline-flex min-h-11 items-center rounded-md px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${
              active
                ? "bg-brand-surface text-brand-blue"
                : "text-foreground/80 hover:bg-brand-surface hover:text-brand-blue"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </>
  );
}

export function SiteHeader() {
  const [open, setOpen] = React.useState(false);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/80 bg-background/85 backdrop-blur-xl supports-[backdrop-filter]:bg-background/70">
      <SiteContainer>
        <div className="flex h-16 items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SiteLogo />
          </div>

          <nav aria-label="Main navigation" className="hidden items-center gap-1 lg:flex">
            <NavLinks />
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            <Button asChild variant="outline" className="min-h-11 px-4">
              <Link href="/login">Partner Login</Link>
            </Button>
            <Button asChild className="min-h-11 bg-brand-blue px-4 text-brand-blue-foreground shadow-sm shadow-brand-blue/25 hover:bg-brand-blue/90">
              <Link href="/become-a-partner">Become a Partner</Link>
            </Button>
          </div>

          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="size-11 lg:hidden"
                aria-label="Open navigation menu"
              >
                <MenuIcon />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[85vw] max-w-sm p-0">
              <SheetHeader className="border-b border-border px-5 py-4 text-left">
                <SheetTitle className="text-base">Menu</SheetTitle>
                <SheetDescription className="sr-only">
                  Navigate through SetuServe pages.
                </SheetDescription>
              </SheetHeader>
              <div className="flex flex-col gap-1 overflow-y-auto px-3 py-4">
                <nav aria-label="Mobile navigation" className="flex flex-col">
                  <NavLinks onNavigate={() => setOpen(false)} />
                </nav>
                <div className="mt-4 flex flex-col gap-3">
                  <Button asChild variant="outline" className="min-h-11 w-full">
                    <Link href="/login" onClick={() => setOpen(false)}>
                      Partner Login
                    </Link>
                  </Button>
                  <Button
                    asChild
                    className="min-h-11 w-full bg-brand-blue text-brand-blue-foreground hover:bg-brand-blue/90"
                  >
                    <Link href="/become-a-partner" onClick={() => setOpen(false)}>
                      Become a Partner
                    </Link>
                  </Button>
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </SiteContainer>
    </header>
  );
}
