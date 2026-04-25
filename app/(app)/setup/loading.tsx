export default function Loading() {
  return (
    <div className="animate-pulse space-y-6 max-w-2xl">
      <div>
        <div className="h-7 w-24 bg-gray-200 rounded-lg" />
        <div className="h-4 w-56 bg-gray-100 rounded mt-2" />
      </div>

      {[...Array(4)].map((_, i) => (
        <div key={i} className="bg-white rounded-xl border border-gray-200">
          <div className="px-5 py-4 border-b border-gray-100">
            <div className="h-5 w-36 bg-gray-200 rounded" />
            <div className="h-3 w-52 bg-gray-100 rounded mt-1.5" />
          </div>
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="h-4 w-28 bg-gray-200 rounded" />
                <div className="h-9 w-full bg-gray-100 rounded-lg" />
              </div>
              <div className="space-y-1.5">
                <div className="h-4 w-28 bg-gray-200 rounded" />
                <div className="h-9 w-full bg-gray-100 rounded-lg" />
              </div>
            </div>
          </div>
        </div>
      ))}

      <div className="flex justify-end">
        <div className="h-10 w-32 bg-blue-100 rounded-lg" />
      </div>
    </div>
  )
}
