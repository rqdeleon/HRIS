import { SheetMenu } from "@/components/layout/sidebar-panel/sheet-menu";
import { NavbarClock } from "@/components/layout/sidebar-panel/navbar-clock";
import { NavbarAvatar } from "@/components/layout/sidebar-panel/navbar-avatar";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export function Navbar() {
  return (
    <header className="sticky top-0 z-10 w-full bg-background/95 shadow backdrop-blur supports-[backdrop-filter]:bg-background/60 dark:shadow-secondary print:hidden">
      <div className="mx-4 sm:mx-8 flex h-14 items-center gap-4">
        <div className="flex items-center">
          <SheetMenu />
        </div>
        <div className="flex flex-1 items-center justify-end gap-3">
          <NavbarClock />
          <div className="h-6 w-px bg-border hidden sm:block" />
          <ThemeToggle />
          <NavbarAvatar />
        </div>
      </div>
    </header>
  );
}
