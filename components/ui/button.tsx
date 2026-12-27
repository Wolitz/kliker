import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const button = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium select-none transition-[background,transform,border-color,color] duration-150 active:scale-[0.97] disabled:opacity-50 disabled:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-accent text-accent-fg hover:brightness-110 shadow-[inset_0_1px_0_rgba(255,255,255,0.25)]",
        glass: "bg-panel border border-line text-fg hover:bg-hover shadow-[inset_0_1px_0_var(--highlight)]",
        ghost: "text-muted hover:text-fg hover:bg-sunken",
        soft: "bg-accent-soft text-accent hover:brightness-110",
        danger: "bg-bad-soft text-bad hover:brightness-110",
      },
      size: {
        sm: "h-9 px-3 text-[13px] rounded-[10px] sm:h-8",
        md: "h-10 px-3.5 text-[13.5px] rounded-[12px] sm:h-9",
        lg: "h-11 px-5 text-[15px] rounded-[14px]",
        icon: "size-10 rounded-[12px] sm:size-9",
        "icon-sm": "size-9 rounded-[10px] sm:size-8",
      },
    },
    defaultVariants: { variant: "glass", size: "md" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof button> {
  asChild?: boolean;
}
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, type, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp ref={ref} type={asChild ? undefined : (type ?? "button")} className={cn(button({ variant, size }), className)} {...props} />;
  },
);
Button.displayName = "Button";
