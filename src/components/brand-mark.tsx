import Image from "next/image";
import { cn } from "cn";

export function BrandMark({
  collapsed = false,
  stacked = false,
  className,
}: {
  collapsed?: boolean;
  stacked?: boolean;
  className?: string;
}) {
  if (stacked) {
    return (
      <Image
        src="/brand/lalvexa-vetpet-stacked.png"
        alt="LalVexa VetPet"
        width={220}
        height={220}
        className={cn("h-auto w-40", className)}
        priority
      />
    );
  }

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <Image
        src="/brand/lalvexa-vetpet-stacked.png"
        alt=""
        width={40}
        height={40}
        className="size-10 rounded-xl object-cover object-top"
      />
      {!collapsed && (
        <div>
          <p className="text-sm font-semibold tracking-tight">
            <span className="text-[#132238] dark:text-white">LalVexa</span>{" "}
            <span className="text-[#0D766E]">VetPet</span>
          </p>
          <p className="text-[11px] text-muted-foreground">Teknologji për një kujdes më të mirë.</p>
        </div>
      )}
    </div>
  );
}
