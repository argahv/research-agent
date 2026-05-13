import type { InputHTMLAttributes, TextareaHTMLAttributes } from "react";

const fieldBase = [
  "w-full rounded-[20px] border border-white/60 bg-clay-recessed px-4 py-3",
  "font-body text-sm font-medium text-clay-text shadow-clay-pressed",
  "placeholder:text-clay-muted/80",
  "transition-[box-shadow,transform,border-color] duration-200",
  "focus:border-clay-primary/45 focus:shadow-[0_0_0_3px_rgb(168_51_0_/_0.17),inset_0_5px_14px_rgb(110_109_102_/_0.16)]",
  "focus:outline-none",
].join(" ");

/** Shared classes for native `<select>` fields to match clay inputs. */
export const claySelectClassName = [
  fieldBase,
  "clay-select-chevron min-h-14 cursor-pointer appearance-none pr-10",
].join(" ");

export function ClayInput({
  className = "",
  ...rest
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={[fieldBase, className].filter(Boolean).join(" ")} {...rest} />;
}

export function ClayTextarea({
  className = "",
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={[fieldBase, "min-h-[120px] resize-y leading-relaxed", className]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    />
  );
}
