"use client";

import * as React from "react";
import Link from "next/link";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";

export type PublicSeoFaq = {
  id: number;
  question: string;
  answer: string;
  category: string;
  service_id: number | null;
  seo_location_id: number | null;
};

/**
 * The published FAQ list, grouped by category.
 */
export function SeoFaqList({ faqs }: { faqs: PublicSeoFaq[] }) {
  const groups = React.useMemo(() => {
    const map = new Map<string, PublicSeoFaq[]>();
    faqs.forEach((faq) => {
      const list = map.get(faq.category) ?? [];
      list.push(faq);
      map.set(faq.category, list);
    });
    return Array.from(map.entries());
  }, [faqs]);

  if (faqs.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center">
        <p className="text-sm font-semibold">No questions are published yet</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          Our support team is preparing answers. Send your question on the contact page in the
          meantime.
        </p>
        <Button asChild className="mt-5 min-h-11">
          <Link href="/contact">Contact support</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-10">
      {groups.map(([category, items]) => (
        <section key={category}>
          <h2 className="text-lg font-semibold">{category}</h2>
          <Accordion type="single" collapsible className="mt-4 w-full">
            {items.map((faq) => (
              <AccordionItem key={faq.id} value={`faq-${faq.id}`}>
                <AccordionTrigger className="min-h-11 text-left text-base">
                  {faq.question}
                </AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-muted-foreground">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      ))}
    </div>
  );
}
