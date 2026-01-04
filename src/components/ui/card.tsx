import * as React from "react";
import { cn } from "@/lib/utils";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> { }

export const Card = React.forwardRef<HTMLDivElement, CardProps>(({ className, ...props }, ref) => (
    <div
        ref={ref}
        className={cn("rounded-2xl border border-slate-200 bg-white/90 shadow-sm backdrop-blur", className)}
        {...props}
    />
));

Card.displayName = "Card";
