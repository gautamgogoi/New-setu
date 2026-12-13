import Link from "next/link";

export function SiteContainer({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 ${className}`}>
      {children}
    </div>
  );
}

export function SiteSection({
  id,
  className = "",
  children,
  tone = "plain",
}: {
  id?: string;
  className?: string;
  children: React.ReactNode;
  tone?: "plain" | "surface" | "navy";
}) {
  const toneClass =
    tone === "surface"
      ? "bg-brand-surface"
      : tone === "navy"
        ? "bg-brand-mesh text-brand-navy-foreground"
        : "";
  return (
    <section id={id} className={`py-12 sm:py-16 lg:py-20 ${toneClass} ${className}`}>
      {children}
    </section>
  );
}

export function PageHero({
  eyebrow,
  title,
  description,
  children,
  align = "left",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  children?: React.ReactNode;
  align?: "left" | "center";
}) {
  return (
    <div className="relative isolate overflow-hidden bg-brand-mesh text-brand-navy-foreground">
      <div className="absolute inset-0 bg-grid-lines-light opacity-70" aria-hidden="true" />
      <div
        className="absolute -right-24 -top-24 size-80 rounded-full blur-3xl"
        style={{
          backgroundImage:
            "radial-gradient(circle at center, color-mix(in oklch, var(--brand-orange) 45%, transparent), transparent 70%)",
        }}
        aria-hidden="true"
      />
      <SiteContainer className="relative py-14 sm:py-20">
        <div className={align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
          {eyebrow ? (
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-brand-orange backdrop-blur">
              {eyebrow}
            </span>
          ) : null}
          <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
            {title}
          </h1>
          {description ? (
            <p className="mt-5 text-base leading-relaxed text-white/85 sm:text-lg">
              {description}
            </p>
          ) : null}
          {children ? (
            <div
              className={`mt-8 flex flex-wrap gap-3 ${align === "center" ? "justify-center" : ""}`}
            >
              {children}
            </div>
          ) : null}
        </div>
      </SiteContainer>
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "left",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center";
}) {
  return (
    <div className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      {eyebrow ? (
        <p
          className={`mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-brand-blue ${
            align === "center" ? "justify-center" : ""
          }`}
        >
          <span className="h-px w-6 bg-brand-orange" aria-hidden="true" />
          {eyebrow}
        </p>
      ) : null}
      <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">{title}</h2>
      {description ? (
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">{description}</p>
      ) : null}
    </div>
  );
}

export function TextLink({
  href,
  children,
  className = "",
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-blue underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 ${className}`}
    >
      {children}
    </Link>
  );
}
