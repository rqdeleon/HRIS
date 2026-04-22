import React from "react"
import { Navbar } from "@/components/layout/sidebar-panel/navbar";

interface ContentLayoutProps {
  children: React.ReactNode;
  companies: string;
}

export function ContentLayout({ children, companies }: ContentLayoutProps) {
  return (
    <div>
      <Navbar />
      <div className="flex-1 w-full overflow-x-hidden">
        <div className="max-w-7xl mx-auto pt-8 pb-8 px-4 sm:px-6 lg:px-8">
          {children}
        </div>
      </div>
    </div>
  );
}
