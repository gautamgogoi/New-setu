import type { Metadata } from "next";

import { PageHero, SiteContainer, SiteSection } from "@/components/site/site-container";
import { BlogPost } from "@/components/site/blog-post";
import { serverApiGet, siteOrigin } from "@/lib/server-api";
import type { PublicBlogPost, PublicBlogPostResponse } from "@/components/site/public-api";

const FALLBACK_TITLE = "Blog post | SetuServe";
const FALLBACK_DESCRIPTION =
  "Practical guides on credit, loans, documentation and running a service centre from the SetuServe team.";

type BlogPostPageProps = {
  params: Promise<{ slug: string }>;
};

async function loadPost(slug: string): Promise<PublicBlogPost | null> {
  const data = await serverApiGet<PublicBlogPostResponse>(
    `/public/blog/${encodeURIComponent(slug)}`,
  );

  if (!data || typeof data !== "object") return null;

  const post = data.post;
  return post && typeof post === "object" ? post : null;
}

export async function generateMetadata({ params }: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await loadPost(slug);

  if (!post) {
    return {
      title: FALLBACK_TITLE,
      description: FALLBACK_DESCRIPTION,
      robots: { index: false, follow: true },
    };
  }

  const origin = await siteOrigin();
  const globalSeo = post.seo?.global;
  const localSeo = post.seo?.local;

  const title = globalSeo?.meta_title || post.seo_title || post.title;
  const description =
    globalSeo?.meta_description || post.seo_description || post.excerpt || FALLBACK_DESCRIPTION;

  const canonical =
    globalSeo?.canonical_url ||
    post.canonical_url ||
    `${origin}/blog/${encodeURIComponent(post.slug)}`;

  const keywords = [
    ...(globalSeo?.keywords ?? []),
    ...(localSeo?.keywords ?? []),
  ];

  const noIndex = globalSeo?.robots
    ? globalSeo.robots.toLowerCase().includes("noindex")
    : false;

  return {
    title,
    description,
    keywords: keywords.length > 0 ? keywords : undefined,
    alternates: { canonical },
    robots: {
      index: !noIndex,
      follow: true,
    },
    openGraph: {
      type: "article",
      url: canonical,
      title: globalSeo?.og_title || title,
      description: globalSeo?.og_description || description,
      siteName: "SetuServe",
      publishedTime: post.published_at ?? undefined,
      authors: post.author?.name ? [post.author.name] : undefined,
      locale: "en_IN",
    },
    twitter: {
      card: globalSeo?.twitter_card === "summary" ? "summary" : "summary_large_image",
      title: globalSeo?.og_title || title,
      description: globalSeo?.og_description || description,
    },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = await loadPost(slug);
  const origin = await siteOrigin();

  const globalSeo = post?.seo?.global;
  const localSeo = post?.seo?.local;
  const title =
    globalSeo?.meta_title || post?.seo_title || post?.title || FALLBACK_TITLE;
  const description =
    globalSeo?.meta_description ||
    post?.seo_description ||
    post?.excerpt ||
    FALLBACK_DESCRIPTION;
  const canonical = post
    ? globalSeo?.canonical_url ||
      post.canonical_url ||
      `${origin}/blog/${encodeURIComponent(post.slug)}`
    : `${origin}/blog/${encodeURIComponent(slug)}`;

  const jsonLd = post
    ? {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "BlogPosting",
            "@id": canonical,
            headline: post.title,
            description,
            url: canonical,
            datePublished: post.published_at ?? undefined,
            dateModified: post.published_at ?? undefined,
            inLanguage: "en-IN",
            image: post.featured_image_path
              ? `${origin}${post.featured_image_path}`
              : undefined,
            author: {
              "@type": post.author?.name ? "Person" : "Organization",
              name: post.author?.name ?? "SetuServe Editorial Team",
            },
            publisher: {
              "@type": "Organization",
              name: "SetuServe",
              legalName: "ScoreCare Solutions OPC Private Limited",
              url: origin,
            },
            mainEntityOfPage: { "@type": "WebPage", "@id": canonical },
            ...(localSeo?.city || localSeo?.state
              ? {
                  contentLocation: {
                    "@type": "Place",
                    name: [localSeo.city, localSeo.state].filter(Boolean).join(", "),
                    address: {
                      "@type": "PostalAddress",
                      addressLocality: localSeo.city ?? undefined,
                      addressRegion: localSeo.state ?? undefined,
                      addressCountry: "IN",
                    },
                  },
                }
              : {}),
            keywords: [
              ...(globalSeo?.keywords ?? []),
              ...(localSeo?.keywords ?? []),
            ].join(", "),
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: origin },
              { "@type": "ListItem", position: 2, name: "Blog", item: `${origin}/blog` },
              {
                "@type": "ListItem",
                position: 3,
                name: post.title,
                item: canonical,
              },
            ],
          },
          {
            "@type": "Organization",
            "@id": `${origin}/#organization`,
            name: "SetuServe",
            legalName: "ScoreCare Solutions OPC Private Limited",
            url: origin,
            areaServed: { "@type": "Country", name: "India" },
            contactPoint: {
              "@type": "ContactPoint",
              contactType: "customer support",
              areaServed: "IN",
              availableLanguage: ["en", "hi"],
            },
          },
        ],
      }
    : null;

  return (
    <>
      <PageHero
        eyebrow="Blog"
        title={post?.blog_category?.name ?? "SetuServe insights"}
        description="Guides for service centres, agents and customers."
      />
      <SiteSection>
        <SiteContainer>
          {jsonLd ? (
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />
          ) : null}
          <BlogPost slug={slug} />
        </SiteContainer>
      </SiteSection>
    </>
  );
}
