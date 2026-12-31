import type { Species } from "@/generated/prisma/client";

export function PetPortrait({
  name,
  species,
  hue,
  size = 56,
}: {
  name: string;
  species: Species;
  hue: number;
  size?: number;
}) {
  const bg = `hsl(${hue} 42% 88%)`;
  const ink = `hsl(${hue} 38% 28%)`;
  const accent = `hsl(${(hue + 28) % 360} 48% 46%)`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      role="img"
      aria-label={`Portreti i ${name}`}
      className="shrink-0 rounded-2xl"
    >
      <rect width="80" height="80" rx="20" fill={bg} />
      {species === "CAT" ? (
        <g fill={ink}>
          <path d="M22 30 L28 14 L36 28 Z" />
          <path d="M58 30 L52 14 L44 28 Z" />
          <ellipse cx="40" cy="44" rx="18" ry="16" />
          <circle cx="33" cy="42" r="2.2" fill={bg} />
          <circle cx="47" cy="42" r="2.2" fill={bg} />
          <path d="M40 47 L37 51 L43 51 Z" fill={accent} />
        </g>
      ) : species === "BIRD" ? (
        <g>
          <ellipse cx="40" cy="42" rx="16" ry="18" fill={ink} />
          <circle cx="46" cy="34" r="3" fill={bg} />
          <path d="M54 40 L66 44 L54 48 Z" fill={accent} />
          <path d="M28 50 Q40 62 52 50" fill={accent} />
        </g>
      ) : species === "RABBIT" ? (
        <g fill={ink}>
          <ellipse cx="32" cy="22" rx="5" ry="14" />
          <ellipse cx="48" cy="22" rx="5" ry="14" />
          <ellipse cx="40" cy="46" rx="16" ry="15" />
          <circle cx="34" cy="44" r="2" fill={bg} />
          <circle cx="46" cy="44" r="2" fill={bg} />
        </g>
      ) : (
        <g fill={ink}>
          <ellipse cx="24" cy="34" rx="7" ry="12" />
          <ellipse cx="56" cy="34" rx="7" ry="12" />
          <ellipse cx="40" cy="44" rx="18" ry="16" />
          <circle cx="33" cy="42" r="2.2" fill={bg} />
          <circle cx="47" cy="42" r="2.2" fill={bg} />
          <ellipse cx="40" cy="50" rx="4" ry="3" fill={accent} />
        </g>
      )}
    </svg>
  );
}
