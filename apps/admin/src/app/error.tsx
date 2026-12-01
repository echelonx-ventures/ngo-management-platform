'use client';
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="max-w-lg px-4 text-center">
        <h1 className="text-2xl font-bold text-gray-900">Something went wrong</h1>
        <pre className="mt-4 bg-white border rounded p-4 text-left text-sm text-red-600 overflow-auto">{error.message}</pre>
        {error.digest && <p className="mt-2 text-xs text-gray-400">{error.digest}</p>}
        <button className="mt-6 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm" onClick={reset}>Try again</button>
      </div>
    </div>
  );
}