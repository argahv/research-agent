import type { ButtonHTMLAttributes } from "react";

export type ClayButtonVariant = "primary" | "secondary" | "outline";

const variantClass: Record<ClayButtonVariant, string> = {
  primary: [
    "text-white shadow-clay-button hover:shadow-clay-button-hover",
    "bg-gradient-to-br from-[#c45c23] via-[#a83300] to-[#852800]",
    "hover:brightness-[1.03]",
  ].join(" "),
  secondary: [
    "border border-white/70 bg-white/92 text-clay-text shadow-clay-card",
    "hover:bg-white hover:shadow-clay-card-hover",
  ].join(" "),
  outline: [
    "border-2 border-clay-primary/38 bg-[#fdfbf7]/80 text-clay-primary backdrop-blur-md",
    "hover:border-clay-primary/55 hover:bg-white/92",
  ].join(" "),
};

export function ClayButton({
  variant = "primary",
  className = "",
  children,
  type = "button",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ClayButtonVariant }) {
  return (
    <button
      type={type}
      className={[
        "inline-flex min-h-14 min-w-[44px] items-center justify-center rounded-[20px] px-6 py-3",
        "font-body text-sm font-semibold tracking-tight transition-transform duration-200",
        "active:scale-[0.92] active:shadow-clay-pressed",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-clay-primary focus-visible:ring-offset-2 focus-visible:ring-offset-clay-canvas",
        "disabled:pointer-events-none disabled:opacity-45",
        variantClass[variant],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </button>
  );
}
