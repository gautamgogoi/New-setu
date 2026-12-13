"use client";

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { EmptyState, ErrorState, LoadingBlock } from "@/components/site/site-feedback";
import { toList, usePublicResource, type PublicFaq } from "@/components/site/public-api";

export function FaqAccordion({ limit }: { limit?: number }) {
  const { data, loading, error, reload } = usePublicResource<unknown>("/public/faqs");
  const all = toList<PublicFaq>(data, "faqs");
  const faqs = limit ? all.slice(0, limit) : all;

  if (loading) return <LoadingBlock rows={6} label="Loading questions" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (faqs.length === 0) {
    return (
      <EmptyState
        title="No questions published yet"
        description="Our help centre is preparing answers. Reach out on the contact page in the meantime."
      />
    );
  }

  return (
    <Accordion type="single" collapsible className="w-full">
      {faqs.map((faq) => (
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
  );
}
