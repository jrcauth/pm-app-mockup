import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./tone";

// Bible §07. Pill-shaped. One primary per view region. Danger is outline only.
export type ButtonVariant = "primary" | "secondary" | "neutral" | "ghost" | "danger";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-brand text-white border border-brand hover:bg-brand-dark hover:border-brand-dark",
  secondary: "bg-surface text-brand border-[1.5px] border-brand hover:bg-mist",
  neutral: "bg-surface text-slate border border-line-strong hover:bg-mist",
  ghost: "bg-transparent text-brand border border-transparent hover:bg-mist",
  danger: "bg-surface text-danger border border-danger hover:bg-danger-bg",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "md" | "sm";
  icon?: ReactNode;
}

export function Button({ variant = "neutral", size = "md", icon, className, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={cx(
        "inline-flex flex-none items-center justify-center gap-1.5 whitespace-nowrap rounded-full font-semibold transition-colors duration-150 active:translate-y-px",
        "disabled:cursor-not-allowed disabled:border-line disabled:bg-sunken disabled:text-muted disabled:active:translate-y-0",
        size === "md" ? "h-control px-3.5 text-body" : "h-control-sm px-2.5 text-small",
        VARIANT[variant],
        className,
      )}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
