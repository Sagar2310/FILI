import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface PreviewNoticeProps {
  title?: string;
  description: string;
  className?: string;
}

export function PreviewNotice({
  title = "UI preview mode",
  description,
  className,
}: PreviewNoticeProps) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-[#38BDF8]/25 bg-[#38BDF8]/8 px-4 py-3 text-xs text-muted-foreground",
        className,
      )}
    >
      <Info
        aria-hidden="true"
        className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]"
        strokeWidth={1.75}
      />
      <p className="leading-relaxed">
        <span className="font-semibold text-foreground">{title}.</span>{" "}
        {description}
      </p>
    </div>
  );
}
