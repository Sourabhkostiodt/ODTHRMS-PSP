import type { HTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium",
  {
    variants: {
      variant: {
        default: "border-transparent bg-orange-50 dark:bg-orange-950/70 text-orange-900 dark:text-orange-200",
        secondary: "border-transparent bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300",
        success: "border-transparent bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300",
        warning: "border-transparent bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200",
        danger: "border-transparent bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300",
        outline: "border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export function Badge({
  className,
  variant,
  ...props
}: HTMLAttributes<HTMLDivElement> & VariantProps<typeof badgeVariants>) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}