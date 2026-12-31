import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-medium tracking-wide transition duration-300 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-burgundy text-ivory shadow-[0_12px_28px_rgb(75_7_25/0.22)] hover:bg-wine hover:shadow-[0_16px_32px_rgb(75_7_25/0.28)]",
        ivory: "bg-ivory/90 text-burgundy shadow-[0_10px_24px_rgb(40_35_38/0.12)] hover:bg-paper",
        outline: "border border-burgundy/20 bg-white/40 text-burgundy backdrop-blur-md hover:border-burgundy hover:bg-burgundy hover:text-ivory",
        ghost: "text-burgundy hover:bg-burgundy/5",
        danger: "bg-transparent text-wine border border-wine/30 hover:bg-wine hover:text-ivory",
      },
      size: {
        default: "h-11 px-6",
        sm: "h-9 px-4 text-xs",
        lg: "h-12 px-8",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
