import Link from "next/link";

export default function NotFound() {
  return (
    <div className="rounded-2xl bg-white border border-[#e4dfd5] p-8 text-center space-y-3 max-w-md mx-auto mt-10">
      <h1 className="text-xl font-semibold text-[#1c2421]">Page not found</h1>
      <p className="text-sm text-[#55625d]">
        The page you requested does not exist in DailyHelpz.
      </p>
      <Link
        href="/"
        className="inline-block rounded-xl bg-[#1b6b52] px-4 py-2 text-sm font-medium text-white hover:bg-[#14533f]"
      >
        Back to Home
      </Link>
    </div>
  );
}
