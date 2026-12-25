"use client";
import { OfferCard } from '@/components/Paywall';
import { teacherResult as text } from '@/lib/ui-strings';
import { freeAllowance as free, teacherAllowance as paid } from '@/lib/plans';

export default function ResultOffer() {
  return <OfferCard moment="result" title={text.title} bullets={[
    `${text.project}: ${free.perProject} free, ${paid.perProject} with Teacher`,
    `${text.month}: ${free.perMonth} free, ${paid.perMonth} with Teacher`,
  ]} offer={{id:'teacher',tierId:'teacher',button:paid.cta.label, terms:text.terms,href:paid.cta.href}} />;
}
