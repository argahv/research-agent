"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Components } from "react-markdown";

function cn(...parts: Array<string | false | undefined | null>) {
  return parts.filter(Boolean).join(" ");
}

const markdownComponents: Partial<Components> = {
  h1: ({ children }) => (
    <h1 className="mt-8 font-heading text-2xl font-extrabold tracking-tight text-clay-text first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-8 border-b border-white/45 pb-2 font-heading text-xl font-extrabold tracking-tight text-clay-text first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-6 font-heading text-lg font-extrabold text-clay-text first:mt-0">{children}</h3>
  ),
  h4: ({ children }) => (
    <h4 className="mt-5 font-heading text-base font-extrabold text-clay-text first:mt-0">{children}</h4>
  ),
  h5: ({ children }) => (
    <h5 className="mt-4 font-heading text-sm font-extrabold uppercase tracking-wide text-clay-muted first:mt-0">
      {children}
    </h5>
  ),
  h6: ({ children }) => (
    <h6 className="mt-4 font-heading text-xs font-extrabold uppercase tracking-widest text-clay-muted first:mt-0">
      {children}
    </h6>
  ),
  p: ({ children }) => (
    <p className="mt-4 font-body text-sm leading-[1.7] text-clay-text first:mt-0 [&+p]:mt-3">{children}</p>
  ),
  a: ({ children, href }) => (
    <a
      href={href}
      className="font-medium text-clay-violet underline decoration-clay-violet/35 underline-offset-2 transition-colors hover:text-clay-sky hover:decoration-clay-sky/50"
      rel="noopener noreferrer"
      target={href?.startsWith("http") ? "_blank" : undefined}
    >
      {children}
    </a>
  ),
  ul: ({ children }) => (
    <ul className="mt-4 list-disc space-y-2 pl-6 font-body text-sm leading-relaxed text-clay-text first:mt-0 marker:text-clay-violet">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mt-4 list-decimal space-y-2 pl-6 font-body text-sm leading-relaxed text-clay-text first:mt-0 marker:font-semibold marker:text-clay-violet">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="pl-0.5 [&>p]:mt-0 [&>p+p]:mt-2">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="mt-4 border-l-4 border-clay-violet/45 bg-white/35 py-3 pl-4 pr-3 font-body text-sm italic leading-relaxed text-clay-muted shadow-inner first:mt-0">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-8 border-t border-white/55" />,
  strong: ({ children }) => (
    <strong className="font-semibold text-clay-text">{children}</strong>
  ),
  em: ({ children }) => <em className="italic text-clay-text">{children}</em>,
  del: ({ children }) => (
    <del className="text-clay-muted line-through decoration-clay-muted/70">{children}</del>
  ),
  code: ({ className, children, ...props }) => {
    const isBlock = /language-[\w-]+/.test(className ?? "");
    if (isBlock) {
      return (
        <code
          className={cn(
            "block w-fit min-w-full bg-transparent font-mono text-[13px] leading-relaxed text-clay-text",
            className,
          )}
          {...props}
        >
          {children}
        </code>
      );
    }
    return (
      <code
        className="rounded-md border border-white/55 bg-clay-recessed/95 px-1.5 py-0.5 font-mono text-[0.9em] font-medium text-clay-text shadow-clay-pressed"
        {...props}
      >
        {children}
      </code>
    );
  },
  pre: ({ children }) => (
    <pre className="my-4 overflow-x-auto rounded-[20px] border border-white/60 bg-clay-recessed/90 p-4 font-mono text-xs leading-relaxed text-clay-text shadow-clay-pressed first:mt-0">
      {children}
    </pre>
  ),
  table: ({ children }) => (
    <div className="my-4 overflow-x-auto rounded-[18px] border border-white/55 bg-white/35 shadow-inner first:mt-0">
      <table className="w-full border-collapse font-body text-sm text-clay-text">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="border-b border-white/50 bg-white/45">{children}</thead>,
  tbody: ({ children }) => <tbody className="divide-y divide-white/40">{children}</tbody>,
  tr: ({ children }) => <tr className="transition-colors hover:bg-white/25">{children}</tr>,
  th: ({ children }) => (
    <th className="px-3 py-2 text-left font-heading text-xs font-extrabold uppercase tracking-wide text-clay-muted">
      {children}
    </th>
  ),
  td: ({ children }) => <td className="px-3 py-2 align-top text-clay-text">{children}</td>,
  img: ({ alt, src }) => (
    // Markdown may reference arbitrary URLs; next/image domains are not preconfigured here.
    <img
      alt={alt ?? ""}
      className="my-4 max-h-96 max-w-full rounded-[16px] border border-white/50 shadow-clay-card"
      src={src}
    />
  ),
  input: (props) => {
    const { type, className, ...rest } = props;
    if (type === "checkbox") {
      return (
        <input
          {...rest}
          type="checkbox"
          className={cn("mr-2 align-middle accent-clay-violet", className)}
          readOnly
        />
      );
    }
    return <input {...props} />;
  },
};

export type MarkdownViewProps = {
  markdown: string;
  className?: string;
};

/** Renders Markdown with Clay Lab typography tokens (no @tailwindcss/typography dependency). */
export function MarkdownView({ markdown, className }: MarkdownViewProps) {
  return (
    <div className={cn("markdown-view max-w-none text-clay-text", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
