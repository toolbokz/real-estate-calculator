import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: "primary" | "secondary" | "ghost" | "outline";
    size?: "sm" | "md" | "lg" | "icon";
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant = "primary", size = "md", ...props }, ref) => {
        const base = "inline-flex items-center justify-center font-semibold rounded-lg transition focus:outline-none focus:ring-2 focus:ring-sky-100 disabled:opacity-50 disabled:cursor-not-allowed";
        const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
            primary: "bg-sky-600 text-white shadow-sm hover:bg-sky-700",
            secondary: "bg-slate-900 text-white shadow-sm hover:bg-slate-800",
            ghost: "bg-transparent text-slate-700 hover:bg-slate-100",
            outline: "border border-slate-300 text-slate-800 hover:bg-slate-50",
        };
        const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
            sm: "px-3 py-1.5 text-xs",
            md: "px-4 py-2 text-sm",
            lg: "px-5 py-2.5 text-base",
            icon: "h-10 w-10 p-0",
        };

        return (
            <button ref={ref} className={cn(base, variants[variant], sizes[size], className)} {...props} />
        );
    },
);

Button.displayName = "Button";
