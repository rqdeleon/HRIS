import { createClient } from '@/lib/supabase/server'
import { getCurrentProfile } from '@/lib/auth/session'
import { PageHeader } from '@/components/ui/shared'
import { CSVUploader } from '../CSVUploader'
import { XLSXUploader } from '../XLSXUploader'

export default async function UploadPage(){
    const supabase = await createClient();

    const profile = await getCurrentProfile();

    const [{ data: employees}, { data: shifts }] = await Promise.all(
        [
            supabase.from('employees').select('id, name, email, hourly_rate, department').order('name'),

            supabase
                .from('shifts').select('*').order('start_time')
        ]
    )
    return(
        <div>
            <PageHeader
                title="Upload New Attendance"
                description="Upload CSV or XLSX attendance files or view existing records"
            />
            <main className="flex space-x-6 items-center">
                {/* Smart XLSX uploader (for biometric device exports) */}
                <XLSXUploader employees={employees ?? []} shifts={shifts ?? []} />
                {/* CSV uploader (for manual/standard CSV format) */}
                <CSVUploader employees={employees ?? []} shifts={shifts ?? []} />
            </main>
        </div>
    )
}