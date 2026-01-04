import * as React from "react";
import { cn } from "@/lib/utils";

export interface SwitchProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
    label?: string;
}

export const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(({ className, ...props }, ref) => (
    <label className={cn("inline-flex cursor-pointer items-center gap-2", className)}>
        <input ref={ref} type="checkbox" className="peer sr-only" {...props} />
        <span className="relative inline-flex h-5 w-9 items-center rounded-full bg-slate-300 transition peer-checked:bg-sky-600">
            <span className="absolute left-0.5 h-4 w-4 translate-x-0 rounded-full bg-white shadow transition peer-checked:translate-x-4" />
        </span>
    </label>
));

Switch.displayName = "Switch";
