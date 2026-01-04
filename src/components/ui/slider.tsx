import * as React from "react";
import { cn } from "@/lib/utils";

export interface SliderProps extends React.InputHTMLAttributes<HTMLInputElement> {
    showValue?: boolean;
}

export const Slider = React.forwardRef<HTMLInputElement, SliderProps>(({ className, showValue = false, ...props }, ref) => (
    <div className="flex items-center gap-3">
        <input
            ref={ref}
            type="range"
            className={cn(
                "h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-sky-600",
                className,
            )}
            {...props}
        />
        {showValue ? <span className="w-12 text-right text-xs text-slate-600">{props.value}</span> : null}
    </div>
));

Slider.displayName = "Slider";
