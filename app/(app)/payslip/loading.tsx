export default function Loading() {
  return (
    <div className="animate-pulse space-y-6">
      <div>
        <div className="h-7 w-36 bg-gray-200 rounded-lg" />
        <div className="h-4 w-56 bg-gray-100 rounded mt-2" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Config panel */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
          <div className="h-5 w-32 bg-gray-200 rounded" />
          <div className="space-y-2">
            <div className="h-4 w-24 bg-gray-100 rounded" />
            <div className="h-9 w-full bg-gray-100 rounded-lg" />
          </div>
          <div className="space-y-2">
            <div className="h-4 w-20 bg-gray-100 rounded" />
            <div className="h-9 w-full bg-gray-100 rounded-lg" />
          </div>
          <div className="h-10 w-full bg-blue-100 rounded-lg" />
        </div>

        {/* Preview panel */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-8 flex flex-col items-center justify-center gap-4">
          <div className="w-14 h-14 bg-gray-100 rounded-2xl" />
          <div className="h-5 w-44 bg-gray-200 rounded" />
          <div className="h-4 w-64 bg-gray-100 rounded" />
        </div>
      </div>
    </div>
  )
}
