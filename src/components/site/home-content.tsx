"use client";

import Link from "next/link";
import {
  ArrowRightIcon,
  BadgeCheckIcon,
  CheckCircle2Icon,
  HandshakeIcon,
  LineChartIcon,
  MapPinIcon,
  QuoteIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TrendingUpIcon,
  UserCheckIcon,
  WalletIcon,
  WrenchIcon,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SiteContainer, SectionHeading, SiteSection } from "@/components/site/site-container";
import {
  AvatarArt,
  CounterArtwork,
  GlowOrb,
  GlyphTile,
  HeroArtwork,
  NetworkArtwork,
  OrnamentDivider,
  glyphFor,
} from "@/components/site/graphics";
import { FaqAccordion } from "@/components/site/faq-accordion";
import {
  CardGridSkeleton,
  EmptyState,
  ErrorState,
  LoadingBlock,
} from "@/components/site/site-feedback";
import {
  settingValue,
  settingsToMap,
  toList,
  usePublicResource,
  type PublicBlogPost,
  type PublicCategory,
  type PublicSetting,
  type PublicStatsSummary,
  type PublicTestimonial,
} from "@/components/site/public-api";
import { formatDate } from "@/lib/format";

export function HeroBanner() {
  const { data, loading } = usePublicResource<PublicSetting[]>("/public/settings");
  const settings = settingsToMap(data);
  const headline = settingValue(
    settings,
    "hero.headline",
    "One platform for every service your customers need.",
  );
  const subheadline = settingValue(
    settings,
    "hero.subheadline",
    "SetuServe connects CSC centres, banking points, digital seva kendras, cyber cafes, loan agents and consultants with customers across India — so more people can serve locally and get paid for it.",
  );

  return (
    <div className="relative isolate overflow-hidden bg-brand-mesh text-brand-navy-foreground">
      <div className="absolute inset-0 bg-grid-lines-light opacity-70" aria-hidden="true" />
      <GlowOrb className="-left-24 -top-24 size-80 opacity-70" />
      <GlowOrb className="-right-20 bottom-0 size-96 opacity-50" />

      <SiteContainer className="relative py-14 sm:py-20 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            {loading ? (
              <div className="space-y-4" role="status" aria-live="polite">
                <span className="sr-only">Loading…</span>
                <div className="h-9 w-3/4 animate-pulse rounded bg-white/20" />
                <div className="h-5 w-full animate-pulse rounded bg-white/15" />
                <div className="h-5 w-5/6 animate-pulse rounded bg-white/15" />
              </div>
            ) : (
              <>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-brand-orange backdrop-blur">
                  <SparklesIcon className="size-3.5" aria-hidden="true" />
                  {settingValue(settings, "site.tagline", "Connecting Services. Empowering Businesses.")}
                </span>
                <h1 className="mt-5 text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
                  {headline}
                </h1>
                <p className="mt-6 max-w-xl text-base leading-relaxed text-white/85 sm:text-lg">
                  {subheadline}
                </p>
              </>
            )}

            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button
                asChild
                className="min-h-12 bg-brand-orange px-6 text-brand-orange-foreground shadow-lg shadow-brand-orange/25 hover:bg-brand-orange/90"
              >
                <Link href="/become-a-partner">
                  Become a Partner
                  <ArrowRightIcon aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="min-h-12 border-white/35 bg-white/5 px-6 text-white backdrop-blur hover:bg-white/15 hover:text-white"
              >
                <Link href="/track">Track Your Service</Link>
              </Button>
            </div>

            <ul className="mt-10 grid gap-3 text-sm text-white/85 sm:grid-cols-3">
              {[
                "PAN-India partner network",
                "Real-time service tracking",
                "Commission on every service",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <CheckCircle2Icon className="size-4 shrink-0 text-brand-orange" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-6">
            <div className="relative mx-auto max-w-xl">
              <div className="absolute -inset-6 rounded-[2.5rem] bg-white/5 blur-2xl" aria-hidden="true" />
              <HeroArtwork className="relative w-full animate-float-slow drop-shadow-2xl" />
            </div>
          </div>
        </div>
      </SiteContainer>

      <div className="relative border-t border-white/10 bg-black/15 backdrop-blur">
        <SiteContainer className="py-6">
          <div className="grid gap-4 text-center sm:grid-cols-3">
            {[
              { label: "Service categories", value: "Banking · Government · Insurance · Loans" },
              { label: "Network coverage", value: "State & district level onboarding" },
              { label: "Settlement", value: "Wallet, commission & payouts built in" },
            ].map((entry) => (
              <div key={entry.label} className="px-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-orange">
                  {entry.label}
                </p>
                <p className="mt-1 text-sm text-white/85">{entry.value}</p>
              </div>
            ))}
          </div>
        </SiteContainer>
      </div>
    </div>
  );
}

export function PartnerBand() {
  return (
    <div className="border-b border-border bg-white">
      <SiteContainer className="py-10">
        <div className="flex flex-col items-start gap-6 rounded-2xl border border-border bg-brand-surface p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <span className="hidden size-12 shrink-0 items-center justify-center rounded-xl bg-brand-navy text-white sm:inline-flex">
              <HandshakeIcon className="size-6" aria-hidden="true" />
            </span>
            <div>
              <p className="text-lg font-semibold sm:text-xl">
                Are you a service centre, banking point or agent?
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Register as a partner, create your login, and start serving customers from
                your centre — with tracking, wallet and commission built in.
              </p>
            </div>
          </div>
          <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
            <Button asChild className="min-h-12 bg-brand-blue px-6 text-brand-blue-foreground hover:bg-brand-blue/90">
              <Link href="/partner-registration">Register as a Partner</Link>
            </Button>
            <Button asChild variant="outline" className="min-h-12 px-6">
              <Link href="/login">Partner Login</Link>
            </Button>
          </div>
        </div>
      </SiteContainer>
    </div>
  );
}

export function FeaturedCategories() {
  const { data, loading, error, reload } =
    usePublicResource<unknown>("/public/services");

  const categories = toList<PublicCategory>(data, "categories");

  return (
    <SiteSection className="bg-brand-wash">
      <SiteContainer>
        <SectionHeading
          eyebrow="What we offer"
          title="Featured service categories"
          description="A wide range of services your customers ask for — delivered through partners who are already close to them."
          align="center"
        />
        <div className="mt-10">
          {loading ? (
            <CardGridSkeleton count={6} />
          ) : error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : categories.length === 0 ? (
            <EmptyState
              title="Service categories will appear here shortly"
              description="We are publishing our service catalogue. Please check back soon or contact us for the current list."
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {categories.slice(0, 6).map((category) => {
                const glyph = glyphFor(category.name);
                return (
                  <Card
                    key={category.id}
                    className="card-lift group h-full overflow-hidden border-border/80 bg-white"
                  >
                    <CardContent className="flex h-full flex-col gap-4 p-6">
                      <div className="flex items-start justify-between">
                        <GlyphTile
                          name={category.name}
                          className="size-14 transition-transform duration-300 group-hover:scale-105"
                          iconClassName="size-7"
                        />
                        <span className="rounded-full bg-brand-surface px-3 py-1 text-xs font-medium text-brand-navy">
                          {category.services?.length ?? 0} services
                        </span>
                      </div>
                      <h3 className="text-lg font-semibold tracking-tight">{category.name}</h3>
                      {category.description ? (
                        <p className="text-sm leading-relaxed text-muted-foreground">
                          {category.description}
                        </p>
                      ) : null}
                      <div className="mt-auto flex items-center justify-between border-t border-border pt-4">
                        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          {glyph.match ? "Available" : "Catalogue"}
                        </span>
                        <Link
                          href="/services"
                          className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-blue hover:underline focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        >
                          View all
                          <ArrowRightIcon
                            className="size-4 transition-transform group-hover:translate-x-1"
                            aria-hidden="true"
                          />
                        </Link>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </SiteContainer>
    </SiteSection>
  );
}

export function HowItWorks() {
  const steps = [
    {
      title: "Register as a Partner",
      body: "Tell us about your centre — business name, location and the services you offer. Our team reviews and activates your profile.",
      icon: UserCheckIcon,
    },
    {
      title: "Customer applies",
      body: "Customers near you apply for a service on SetuServe and your centre is notified of the new request.",
      icon: HandshakeIcon,
    },
    {
      title: "You serve & get paid",
      body: "Complete the service at your centre, upload the outcome and get credited to your wallet along with your commission.",
      icon: WalletIcon,
    },
    {
      title: "Track & earn commission",
      body: "Every application moves through a clear status timeline. You can see progress and your earnings at all times.",
      icon: LineChartIcon,
    },
  ];

  return (
    <SiteSection>
      <SiteContainer>
        <SectionHeading
          eyebrow="How SetuServe works"
          title="Four simple steps to start earning"
          description="From registration to your first payout, the platform keeps every step transparent."
          align="center"
        />
        <ol className="relative mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <span
            aria-hidden="true"
            className="absolute left-0 right-0 top-[3.25rem] hidden h-px bg-gradient-to-r from-transparent via-brand-blue/30 to-transparent lg:block"
          />
          {steps.map((step, index) => (
            <li key={step.title} className="card-lift relative rounded-2xl border border-border bg-white p-6 card-elevated">
              <div className="flex items-center justify-between">
                <span className="inline-flex size-12 items-center justify-center rounded-xl bg-brand-navy text-white shadow-md shadow-brand-navy/20">
                  <step.icon className="size-5" aria-hidden="true" />
                </span>
                <span className="text-4xl font-semibold tracking-tight text-brand-blue/15">
                  {String(index + 1).padStart(2, "0")}
                </span>
              </div>
              <h3 className="mt-5 text-base font-semibold">
                <span className="sr-only">Step {index + 1}: </span>
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
            </li>
          ))}
        </ol>
      </SiteContainer>
    </SiteSection>
  );
}

export function PartnerBenefits() {
  const benefits = [
    {
      title: "Additional income source",
      body: "Earn commission on every service you deliver for customers who choose your centre.",
      icon: TrendingUpIcon,
    },
    {
      title: "Steady customer flow",
      body: "Customers in your locality find you through the platform — no need to market on your own.",
      icon: MapPinIcon,
    },
    {
      title: "Transparent status tracking",
      body: "Every application has a clear timeline, so you always know what is pending and what is next.",
      icon: BadgeCheckIcon,
    },
    {
      title: "Digital wallet & payouts",
      body: "Service charges and commissions are credited to your wallet and can be withdrawn easily.",
      icon: WalletIcon,
    },
    {
      title: "Dedicated field support",
      body: "Relationship managers and field agents help you onboard, activate and grow your centre.",
      icon: HandshakeIcon,
    },
    {
      title: "Service catalogue access",
      body: "Serve banking, government and loan-related services from a single, always-updated catalogue.",
      icon: WrenchIcon,
    },
  ];

  return (
    <SiteSection tone="surface" className="relative overflow-hidden">
      <div className="absolute inset-0 bg-grid-lines opacity-60" aria-hidden="true" />
      <SiteContainer className="relative">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <SectionHeading
              eyebrow="Partner benefits"
              title="Why partners choose SetuServe"
              description="Built for centres that want to serve more customers and run their business better."
            />
            <div className="mt-8 rounded-2xl border border-border bg-white p-6 card-elevated">
              <div className="flex items-center gap-3">
                <span className="inline-flex size-11 items-center justify-center rounded-xl bg-brand-orange/15 text-brand-orange">
                  <ShieldCheckIcon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold">Your centre stays in control</p>
                  <p className="text-xs text-muted-foreground">
                    Every application, document and payment is recorded for your records.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="grid gap-5 sm:grid-cols-2">
              {benefits.map((benefit) => (
                <Card
                  key={benefit.title}
                  className="card-lift h-full border-border/80 bg-white card-elevated"
                >
                  <CardContent className="flex h-full flex-col gap-3 p-5">
                    <div className="flex size-11 items-center justify-center rounded-xl bg-brand-surface text-brand-blue">
                      <benefit.icon className="size-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-semibold">{benefit.title}</h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">{benefit.body}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </div>
      </SiteContainer>
    </SiteSection>
  );
}

export function NetworkStats() {
  const { data, loading, error, reload } =
    usePublicResource<PublicStatsSummary>("/public/stats/summary");

  const entries = data
    ? [
        { key: "partners", label: "Active partners" },
        { key: "agents", label: "Field agents" },
        { key: "distributors", label: "Distributors" },
        { key: "applications", label: "Applications served" },
        { key: "states", label: "States covered" },
        { key: "centres", label: "Service centres" },
      ]
        .map((entry) => ({ ...entry, value: data[entry.key as keyof PublicStatsSummary] }))
        .filter((entry) => typeof entry.value === "number")
    : [];

  return (
    <SiteSection tone="navy" className="relative overflow-hidden bg-brand-mesh">
      <div className="absolute inset-0 bg-grid-lines-light opacity-60" aria-hidden="true" />
      <SiteContainer className="relative">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SectionHeading
              eyebrow="Our network"
              title="SetuServe at a glance"
              description="Live figures from the platform — updated as services are delivered across the network."
            />
            <div className="mt-8">
              {loading ? (
                <div className="grid grid-cols-2 gap-5 lg:grid-cols-3" role="status" aria-live="polite">
                  <span className="sr-only">Loading statistics…</span>
                  {Array.from({ length: 6 }).map((_, index) => (
                    <div
                      key={index}
                      className="h-24 animate-pulse rounded-xl bg-white/10"
                    />
                  ))}
                </div>
              ) : error ? (
                <div className="rounded-xl border border-white/20 bg-white/5 p-6 text-sm">
                  <p role="alert">Statistics are temporarily unavailable. Please try again shortly.</p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={reload}
                    className="mt-4 min-h-11 border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
                  >
                    Try again
                  </Button>
                </div>
              ) : entries.length === 0 ? (
                <p className="text-sm text-white/80">
                  Network statistics will be published here as the network grows.
                </p>
              ) : (
                <dl className="grid grid-cols-2 gap-5 lg:grid-cols-3">
                  {entries.map((entry) => (
                    <div
                      key={entry.key}
                      className="glass-panel rounded-2xl p-5 transition-colors hover:bg-white/12"
                    >
                      <dt className="text-sm text-white/75">{entry.label}</dt>
                      <dd className="mt-1 text-3xl font-semibold tracking-tight">
                        {new Intl.NumberFormat("en-IN").format(entry.value as number)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative mx-auto max-w-sm">
              <NetworkArtwork className="w-full animate-float-slower drop-shadow-2xl" />
              <p className="mt-4 text-center text-xs text-white/70">
                Partner points are activated state by state across India.
              </p>
            </div>
          </div>
        </div>
      </SiteContainer>
    </SiteSection>
  );
}

export function ServiceHighlights() {
  const { data, loading, error, reload } =
    usePublicResource<unknown>("/public/services");

  const services = toList<PublicCategory>(data, "categories").flatMap((category) =>
    (category.services ?? []).map((service) => ({ ...service, categoryName: category.name })),
  );

  return (
    <SiteSection>
      <SiteContainer>
        <SectionHeading
          eyebrow="Service highlights"
          title="Services partners deliver every day"
          description="A sample of the catalogue available to registered partners."
          align="center"
        />
        <div className="mt-10">
          {loading ? (
            <LoadingBlock rows={5} label="Loading services" />
          ) : error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : services.length === 0 ? (
            <EmptyState
              title="Catalogue being updated"
              description="Our service catalogue is being refreshed. Please visit again shortly."
            />
          ) : (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {services.slice(0, 9).map((service) => (
                <li
                  key={`${service.categoryName}-${service.id}`}
                  className="card-lift flex h-full flex-col gap-3 rounded-2xl border border-border bg-white p-5 card-elevated"
                >
                  <div className="flex items-center justify-between gap-3">
                    <GlyphTile name={service.name} className="size-10" iconClassName="size-5" />
                    <Badge variant="secondary">{service.categoryName}</Badge>
                  </div>
                  <h3 className="text-base font-semibold">{service.name}</h3>
                  {service.description ? (
                    <p className="line-clamp-3 text-sm text-muted-foreground">
                      {service.description}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>
      </SiteContainer>
    </SiteSection>
  );
}

export function Testimonials() {
  const { data, loading, error, reload } = usePublicResource<unknown>("/public/testimonials");
  const testimonials = toList<PublicTestimonial>(data, "testimonials");

  return (
    <SiteSection tone="surface" className="relative overflow-hidden">
      <div className="absolute inset-0 bg-grid-lines opacity-60" aria-hidden="true" />
      <SiteContainer className="relative">
        <SectionHeading
          eyebrow="Testimonials"
          title="What partners say"
          description="Feedback shared by partners and field agents working on the platform."
          align="center"
        />
        <div className="mt-10">
          {loading ? (
            <CardGridSkeleton count={3} />
          ) : error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : testimonials.length === 0 ? (
            <EmptyState
              title="Testimonials are coming soon"
              description="We are collecting partner feedback. Please check back shortly."
              icon={<QuoteIcon className="size-5" aria-hidden="true" />}
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {testimonials.map((testimonial) => (
                <Card
                  key={testimonial.id}
                  className="card-lift h-full border-border/80 bg-white card-elevated"
                >
                  <CardContent className="flex h-full flex-col gap-4 p-6">
                    <QuoteIcon className="size-7 text-brand-blue/70" aria-hidden="true" />
                    <p className="text-sm leading-relaxed">{testimonial.quote}</p>
                    <div className="mt-auto flex items-center gap-3 border-t border-border pt-4">
                      <AvatarArt name={testimonial.name} />
                      <div>
                        <p className="text-sm font-semibold">{testimonial.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {[testimonial.designation, testimonial.city].filter(Boolean).join(" · ") ||
                            "SetuServe partner"}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </SiteContainer>
    </SiteSection>
  );
}

export function FaqSection() {
  return (
    <SiteSection>
      <SiteContainer>
        <SectionHeading
          eyebrow="FAQs"
          title="Frequently asked questions"
          description="Quick answers about partnering, tracking and payments."
          align="center"
        />
        <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-border bg-white p-4 sm:p-6 card-elevated">
          <FaqAccordion />
        </div>
      </SiteContainer>
    </SiteSection>
  );
}

export function LatestBlog() {
  const { data, loading, error, reload } = usePublicResource<unknown>("/public/blog");
  const posts = toList<PublicBlogPost>(data, "posts").slice(0, 3);

  return (
    <SiteSection tone="surface">
      <SiteContainer>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <SectionHeading
            eyebrow="From the blog"
            title="Latest updates & guides"
            description="Practical guides for service centres, agents and customers."
          />
          <Button asChild variant="outline" className="min-h-11 shrink-0">
            <Link href="/blog">View all posts</Link>
          </Button>
        </div>
        <div className="mt-8">
          {loading ? (
            <CardGridSkeleton count={3} />
          ) : error ? (
            <ErrorState message={error} onRetry={reload} />
          ) : posts.length === 0 ? (
            <EmptyState
              title="No posts published yet"
              description="We are working on our first set of guides. Please check back soon."
            />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((post, index) => (
                <Card
                  key={post.id}
                  className="card-lift group h-full overflow-hidden border-border/80 bg-white card-elevated"
                >
                  <div
                    className="relative h-36 overflow-hidden"
                    style={{
                      backgroundImage: `linear-gradient(135deg, ${
                        index % 2 === 0 ? "var(--brand-navy)" : "var(--brand-blue)"
                      }, var(--brand-orange))`,
                    }}
                  >
                    <div className="absolute inset-0 bg-grid-lines-light opacity-40" aria-hidden="true" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <GlyphTile
                        name={post.blog_category?.name ?? post.title}
                        className="size-14 bg-white/20 backdrop-blur"
                        iconClassName="size-7"
                      />
                    </div>
                    {post.blog_category?.name ? (
                      <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-brand-navy">
                        {post.blog_category.name}
                      </span>
                    ) : null}
                  </div>
                  <CardContent className="flex h-full flex-col gap-3 p-5">
                    <h3 className="text-base font-semibold leading-snug">
                      <Link
                        href={`/blog/${post.slug}`}
                        className="hover:text-brand-blue focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                      >
                        {post.title}
                      </Link>
                    </h3>
                    {post.excerpt ? (
                      <p className="line-clamp-3 text-sm text-muted-foreground">{post.excerpt}</p>
                    ) : null}
                    <p className="mt-auto flex items-center gap-1 pt-2 text-xs text-muted-foreground">
                      {formatDate(post.published_at)}
                      <ArrowRightIcon
                        className="size-3.5 transition-transform group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </SiteContainer>
    </SiteSection>
  );
}

export function ContactStrip() {
  const { data, loading } = usePublicResource<PublicSetting[]>("/public/settings");
  const settings = settingsToMap(data);
  const email = settingValue(settings, "contact.email");
  const phone = settingValue(settings, "contact.phone");
  const address = settingValue(settings, "contact.address");

  return (
    <SiteSection>
      <SiteContainer>
        <div className="relative overflow-hidden rounded-3xl bg-brand-mesh p-6 text-white sm:p-10 lg:p-14">
          <div className="absolute inset-0 bg-grid-lines-light opacity-60" aria-hidden="true" />
          <GlowOrb className="-right-16 -top-16 size-72 opacity-60" />
          <div className="relative grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-brand-orange">
                <SparklesIcon className="size-3.5" aria-hidden="true" />
                Get started
              </span>
              <h2 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl lg:text-4xl">
                Ready to grow your centre business?
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
                Talk to our partner team, learn which services fit your centre, and start
                serving customers on SetuServe.
              </p>
              <OrnamentDivider className="mt-8 max-w-sm" />
              <ul className="mt-8 space-y-3 text-sm text-white/85">
                {loading ? (
                  <li className="h-4 w-56 animate-pulse rounded bg-white/20" />
                ) : (
                  <>
                    {email ? (
                      <li className="flex items-center gap-3">
                        <span className="inline-flex size-8 items-center justify-center rounded-lg bg-white/10">
                          <BadgeCheckIcon className="size-4 text-brand-orange" aria-hidden="true" />
                        </span>
                        <a href={`mailto:${email}`} className="hover:underline">
                          {email}
                        </a>
                      </li>
                    ) : null}
                    {phone ? (
                      <li className="flex items-center gap-3">
                        <span className="inline-flex size-8 items-center justify-center rounded-lg bg-white/10">
                          <BadgeCheckIcon className="size-4 text-brand-orange" aria-hidden="true" />
                        </span>
                        <a href={`tel:${phone.replace(/\s+/g, "")}`} className="hover:underline">
                          {phone}
                        </a>
                      </li>
                    ) : null}
                    {address ? (
                      <li className="flex items-start gap-3">
                        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/10">
                          <BadgeCheckIcon className="mt-0.5 size-4 text-brand-orange" aria-hidden="true" />
                        </span>
                        <span>{address}</span>
                      </li>
                    ) : null}
                  </>
                )}
              </ul>
            </div>
            <div className="flex flex-col gap-3 lg:col-span-5 lg:items-end">
              <Button
                asChild
                className="min-h-12 w-full bg-brand-orange px-6 text-brand-orange-foreground hover:bg-brand-orange/90 lg:w-auto"
              >
                <Link href="/become-a-partner">Become a Partner</Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="min-h-12 w-full border-white/40 bg-transparent px-6 text-white hover:bg-white/10 hover:text-white lg:w-auto"
              >
                <Link href="/contact">Contact Us</Link>
              </Button>
              <div className="mt-2 hidden w-full max-w-xs lg:block">
                <CounterArtwork className="w-full" />
              </div>
            </div>
          </div>
        </div>
      </SiteContainer>
    </SiteSection>
  );
}
