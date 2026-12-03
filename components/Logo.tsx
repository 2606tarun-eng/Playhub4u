import Link from "next/link";
import { Play } from "lucide-react";

export default function Logo({
  compact = false,
  href = "/",
}: {
  compact?: boolean;
  href?: string;
}) {
  return (
    <Link
      href={href}
      aria-label={compact ? "playhub4u" : "playhub4u home"}
      className="flex items-center gap-2.5 text-left"
    >
      <span className="relative grid size-9 place-items-center rounded-xl bg-primary text-white shadow-glow">
        <Play className="size-4 fill-current" />
        <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-2 border-canvas bg-success" />
      </span>
      {!compact && (
        <span className="font-display text-lg font-semibold tracking-tight text-text">
          playhub<span className="text-primary-soft">4u</span>
        </span>
      )}
    </Link>
  );
}
