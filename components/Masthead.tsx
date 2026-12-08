/**
 * Page masthead: Display title, 2px ink rule, Fraunces italic strapline.
 * Server-safe (no hooks). The title size reads `cqi`, so the page container
 * must be an `@container`.
 */
export function Masthead({
  title,
  strapline,
}: {
  title: string;
  strapline: string;
}) {
  return (
    <header>
      <h1
        className="font-black font-display uppercase leading-none tracking-[-0.03em]"
        style={{ fontSize: "clamp(32px, 5cqi, 64px)" }}
      >
        {title}
      </h1>
      <div className="mt-3 h-0.5 bg-foreground" aria-hidden="true" />
      <p className="mt-3 font-serif text-[16px] italic leading-snug">
        {strapline}
      </p>
    </header>
  );
}
