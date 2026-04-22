"use client";

import React from "react"

import { useStore } from "@/hooks/use-store";
import { cn } from "@/lib/utils";
import { Footer } from "@/components/layout/sidebar-panel/footer";
import { Sidebar } from "@/components/layout/sidebar-panel/sidebar";
import { useSidebarToggle } from "@/hooks/use-sidebar-toggle";

interface AdminPanelProps {
  children: React.ReactNode;
  companies: string;
}

export default function AdminPanelLayout({
  children,
  companies,
}: AdminPanelProps) {
  const sidebar = useStore(useSidebarToggle, (state) => state);

  if (!sidebar) return null;

  return (
    <div className="flex flex-col min-h-screen bg-zinc-50 dark:bg-zinc-900 w-full">
      <Sidebar companies={companies} />
      <main
        className={cn(
          "min-h-[calc(100vh_-_56px)] bg-zinc-50 dark:bg-zinc-900 transition-[margin-left] ease-in-out duration-300 overflow-x-hidden",
          sidebar?.isOpen === false ? "lg:ml-[90px]" : "lg:ml-72"
        )}
      >
        {children}
      </main>
      <footer
         className={cn(
          "transition-[margin-left] ease-in-out duration-300",
          sidebar?.isOpen === false ? "lg:ml-[90px]" : "lg:ml-72"
        )}>
          <Footer />
      </footer>
    </div>
  );
}
