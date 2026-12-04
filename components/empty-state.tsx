import type { ReactNode } from "react";

type IconComponent = (props: { className?: string }) => ReactNode;

// Shown where a list has nothing in it yet. Three icon tiles fan out above
// the title and spread further on hover; with one icon, a single tile.
// Based on "Empty State" by serafimcloud on 21st.dev. `children` is the
// action, such as a link to create the first item.
export function EmptyState({
  title,
  description,
  icons,
  children,
}: {
  title: string;
  description: string;
  // One tile, or three that fan out.
  icons: [IconComponent] | [IconComponent, IconComponent, IconComponent];
  children?: ReactNode;
}) {
  return (
    <div className="group rounded-xl border border-dashed border-line-strong bg-panel/60 px-6 py-14 text-center transition duration-500 hover:bg-panel hover:duration-200">
      <div aria-hidden="true" className="isolate flex justify-center">
        {icons.length === 3 ? (
          <>
            <Tile
              Icon={icons[0]}
              className="relative top-1.5 left-2.5 -rotate-6 group-hover:-translate-x-5 group-hover:-rotate-12"
            />
            <Tile Icon={icons[1]} className="relative z-10" />
            <Tile
              Icon={icons[2]}
              className="relative top-1.5 right-2.5 rotate-6 group-hover:translate-x-5 group-hover:rotate-12"
            />
          </>
        ) : (
          <Tile Icon={icons[0]} />
        )}
      </div>
      <h2 className="mt-6 font-medium">{title}</h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-pretty text-muted">
        {description}
      </p>
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

// One icon tile. Every tile lifts a little when the empty state is hovered.
function Tile({ Icon, className = "" }: { Icon: IconComponent; className?: string }) {
  return (
    <span
      className={`grid size-12 place-items-center rounded-xl bg-panel-2 text-accent-bright shadow-lg ring-1 shadow-black/40 ring-line-strong transition duration-500 group-hover:-translate-y-0.5 group-hover:duration-200 ${className}`}
    >
      <Icon className="size-6" />
    </span>
  );
}
