import Link from "next/link";

export default function NotFound() {
  return (
    <div className="rounded-2xl bg-white border border-[#e4dfd5] p-8 text-center space-y-3 max-w-md mx-auto mt-12">
      <h1 className="text-xl font-semibold text-[#1c2421]">Page not found</h1>
      <p className="text-sm text-[#55625d]">
        The requested DailyHelpz page could not be found.
      </p>
      <Link
        href="/"
        className="inline-block rounded-xl bg-[#1b6b52] px-4 py-2 text-sm font-medium text-white hover:bg-[#14533f]"
      >
        Return to Family Home
      </Link>
    </div>
  );
}

