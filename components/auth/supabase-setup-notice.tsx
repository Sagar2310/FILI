import { Database } from "lucide-react";
import { cn } from "@/lib/utils";

interface SupabaseSetupNoticeProps {
  className?: string;
}

export function SupabaseSetupNotice({ className }: SupabaseSetupNoticeProps) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-lg border border-border bg-muted/70 px-4 py-3 text-xs text-muted-foreground",
        className,
      )}
    >
      <Database
        aria-hidden="true"
        className="mt-0.5 h-4 w-4 shrink-0 text-primary"
      />
      <div className="leading-relaxed">
        <p className="font-medium text-foreground">
          Supabase connection required
        </p>
        <p className="mt-1">
          Copy <code className="font-mono text-foreground">.env.example</code>{" "}
          to <code className="font-mono text-foreground">.env.local</code>, add{" "}
          <code className="font-mono text-foreground">VITE_SUPABASE_URL</code>{" "}
          and{" "}
          <code className="font-mono text-foreground">
            VITE_SUPABASE_ANON_KEY
          </code>
          , and run{" "}
          <code className="font-mono text-foreground">
            supabase/migrations/0001_initial_schema.sql
          </code>{" "}
          to enable live accounts.
        </p>
      </div>
    </div>
  );
}
