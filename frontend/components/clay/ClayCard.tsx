import type { HTMLAttributes } from "react";

export function ClayCard({
  className = "",
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={[
        "rounded-[32px] border border-white/55 bg-white/70 shadow-clay-card backdrop-blur-xl",
        "transition-all duration-500 ease-out will-change-transform",
        "hover:-translate-y-2 hover:shadow-clay-card-hover",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {children}
    </div>
  );
}
