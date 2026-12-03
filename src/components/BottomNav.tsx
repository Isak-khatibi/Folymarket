import Link from "next/link";

export type Tab = "markets" | "groups";

const tabs: { id: Tab; href: string; label: string }[] = [
  { id: "markets", href: "/", label: "Markets" },
  { id: "groups", href: "/groups", label: "Groups" },
];

// A bottom bar like in phone apps, where thumbs can reach it.
// "md:hidden" hides it on bigger screens, which use the top bar instead.
export function BottomNav({ active }: { active?: Tab }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-slate-800 dark:bg-slate-950 md:hidden">
      <div className="grid grid-cols-2 text-center text-sm">
        {tabs.map((tab) => (
          <Link
            key={tab.id}
            href={tab.href}
            className={`py-3 ${tab.id === active ? "font-semibold text-indigo-600" : "text-slate-500"}`}
          >
            {tab.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
