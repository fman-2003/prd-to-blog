import type { AnchorHTMLAttributes } from "react";

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; transitionTypes?: string[] };

// Stands in for next/link in component tests: a plain <a>, because the real
// one needs the Next.js router. transitionTypes is dropped (not an <a> attribute).
export default function Link(props: LinkProps) {
  const anchorProps = { ...props };
  delete anchorProps.transitionTypes;
  return <a {...anchorProps} />;
}
