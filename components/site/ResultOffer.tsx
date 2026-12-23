"use client";
import { OfferCard } from '@/components/Paywall';
import { teacherResult } from '@/lib/ui-strings';
import { planCta } from '@/lib/plans';
import { useEffect } from 'react';
import { track } from '@/lib/site-events';
export default function ResultOffer(){
  const entry=planCta('teacher');
  useEffect(()=>{track('price_view',{where:'result',offer:'teacher'})},[]);
  const [button,terms]=entry.label.split(', ');
  return <OfferCard {...teacherResult} moment="result" offer={{id:'teacher',tierId:'teacher',button,terms,href:entry.href}} />;
}
