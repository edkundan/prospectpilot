import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#070c18] text-slate-100 p-4 text-center">
      <div className="h-12 w-12 rounded-xl bg-emerald-950/60 border border-emerald-800/40 flex items-center justify-center text-emerald-400 font-bold mb-4 font-mono text-lg">
        404
      </div>
      <h1 className="text-xl font-bold text-white mb-2">Page Not Found</h1>
      <p className="text-xs text-slate-400 max-w-sm mb-6">
        The requested resource or intelligence page does not exist or has been relocated.
      </p>
      <Link
        href="/dashboard"
        className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-500 transition-colors"
      >
        Return to Dashboard
      </Link>
    </div>
  );
}
