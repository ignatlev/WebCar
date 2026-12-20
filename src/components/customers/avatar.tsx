export function Avatar({ first, last, size = "md" }: { first: string; last: string; size?: "md" | "lg" }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full bg-primary-soft font-bold text-primary ${size === "lg" ? "h-16 w-16 text-xl" : "h-10 w-10 text-sm"}`}
      aria-hidden
    >
      {first[0]}
      {last[0]}
    </span>
  );
}
