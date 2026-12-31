import Link from "next/link";
import { cn } from "cn";

export function WorkspaceTabs({
  base,
  current,
  tabs,
}: {
  base: string;
  current: string;
  tabs: Array<{ id: string; label: string }>;
}) {
  return (
    <div className="flex gap-1 overflow-auto border-b pb-px">
      {tabs.map((tab) => {
        const active = current === tab.id;
        return (
          <Link
            key={tab.id}
            href={`${base}?tab=${tab.id}`}
            className={cn(
              "relative shrink-0 px-3 py-2 text-sm",
              active ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
            {active && <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-primary" />}
          </Link>
        );
      })}
    </div>
  );
}
