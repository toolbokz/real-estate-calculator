import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
    variant?: "info" | "success" | "warning" | "danger" | "neutral";
}

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(({ className, variant = "neutral", ...props }, ref) => {
    const styles: Record<NonNullable<BadgeProps["variant"]>, string> = {
        info: "bg-sky-50 text-sky-700 border border-sky-100",
        success: "bg-emerald-50 text-emerald-700 border border-emerald-100",
        warning: "bg-amber-50 text-amber-700 border border-amber-100",
        danger: "bg-rose-50 text-rose-700 border border-rose-100",
        neutral: "bg-slate-100 text-slate-700 border border-slate-200",
    };
    return <span ref={ref} className={cn("inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold", styles[variant], className)} {...props} />;
});

Badge.displayName = "Badge";
