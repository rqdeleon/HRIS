import { redirect } from 'next/navigation';

import { createClient } from '@/lib/supabase/server'
import AdminPanelLayout from '@/components/layout/sidebar-panel/admin-layout'
import { ContentLayout } from '@/components/layout/sidebar-panel/content-layout'
import { ProfileProvider } from '@/lib/auth/profile-context'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if( error || !data?.claims){
    redirect("/auth/login");
  }

  const { data: settings } = await supabase
    .from("settings")
    .select("company_name, company_email, company_address")
    .single();

  return (
    <ProfileProvider>
      <div className="flex h-screen bg-gray-50 w-full">
        <AdminPanelLayout companies={settings?.company_name } >
          <ContentLayout companies={settings?.company_name }>
            {children}
          </ContentLayout>
        </AdminPanelLayout>
      </div>
    </ProfileProvider>
  )
}
