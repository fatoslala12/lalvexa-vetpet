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

  if (collapsed) {
    return (
      <Image
        src="/brand/lalvexa-vetpet-stacked.png"
        alt="LalVexa VetPet"
        width={36}
        height={36}
        className={cn("size-9 rounded-lg object-cover object-top", className)}
      />
    );
  }

  return (
    <Image
      src="/brand/lalvexa-vetpet-horizontal.png"
      alt="LalVexa VetPet"
      width={168}
      height={40}
      className={cn("h-9 w-auto", className)}
      priority
    />
  );
}
