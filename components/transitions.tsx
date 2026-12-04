import { Suspense, ViewTransition, type ReactNode } from "react";

// Animations between pages, using the browser's View Transitions API through
// React's <ViewTransition>. The CSS is in app/globals.css. Browsers without
// support just switch pages as before.
//
// A link says what kind of move it is with transitionTypes:
//   <Link href="/runs/1" transitionTypes={NAV_FORWARD}>
export const NAV_FORWARD = ["nav-forward"]; // deeper: a list to one run
export const NAV_BACK = ["nav-back"]; // back up: a run to the list
export const NAV_LATERAL = ["nav-lateral"]; // sideways: between sidebar pages

// Wraps each page. The animation depends on the link's type. Everything
// else plays nothing ("none"): live run refreshes, form saves and the
// browser's Back button. Those are transitions too, so without "none" the
// page would flash every few seconds during a live run.
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{
        "nav-forward": "nav-forward",
        "nav-back": "nav-back",
        "nav-lateral": "fade-in",
        default: "none",
      }}
      exit={{
        "nav-forward": "nav-forward",
        "nav-back": "nav-back",
        "nav-lateral": "fade-out",
        default: "none",
      }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}

// <Suspense> with a hand-off: when the data arrives, the placeholder drops
// away and the content rises in. This runs after the page animation, as a
// separate step, so it uses plain classes, not link types.
export function SuspenseReveal({
  fallback,
  children,
}: {
  fallback: ReactNode;
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <ViewTransition exit="slide-down" default="none">
          {fallback}
        </ViewTransition>
      }
    >
      <ViewTransition enter="slide-up" default="none">
        {children}
      </ViewTransition>
    </Suspense>
  );
}
