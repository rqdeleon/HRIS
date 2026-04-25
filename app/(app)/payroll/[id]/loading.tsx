export default function Loading() {
  return (
    <div className="animate-pulse space-y-6">
      {/* Back link + header */}
      <div>
        <div className="h-4 w-28 bg-gray-100 rounded mb-4" />
        <div className="flex items-center justify-between">
          <div>
            <div className="h-7 w-64 bg-gray-200 rounded-lg" />
            <div className="h-4 w-44 bg-gray-100 rounded mt-2" />
          </div>
          <div className="flex gap-2">
            <div className="h-9 w-28 bg-gray-200 rounded-lg" />
            <div className="h-9 w-28 bg-gray-200 rounded-lg" />
          </div>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-7 gap-3">
        {[...Array(7)].map((_, i) => (
          <div key={i} className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="h-3 w-20 bg-gray-200 rounded mb-2" />
            <div className="h-6 w-16 bg-gray-200 rounded" />
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="border-b border-gray-100 px-5 py-4">
          <div className="h-5 w-40 bg-gray-200 rounded" />
          <div className="h-3 w-72 bg-gray-100 rounded mt-1.5" />
        </div>
        <div className="divide-y divide-gray-50">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-4">
              <div className="w-32 space-y-1">
                <div className="h-4 w-28 bg-gray-200 rounded" />
                <div className="h-3 w-20 bg-gray-100 rounded" />
              </div>
              {[...Array(10)].map((_, j) => (
                <div key={j} className="h-4 w-16 bg-gray-100 rounded flex-1" />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
