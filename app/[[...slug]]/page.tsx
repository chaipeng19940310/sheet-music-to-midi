import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { ComponentType } from "react";
import { nativeRoutes } from "@/components/native/registry";
import { content } from "@/lib/content";
import { buildMetadata } from "@/lib/meta";
import { siteConfig, siteRoutes } from "@/lib/site-config";

export function generateStaticParams() {
  return siteRoutes.map((r) => ({
    slug: r.path === "/" ? [] : r.path.replace(/^\//, "").replace(/\/+$/, "").split("/"),
  }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const path = "/" + (slug ?? []).join("/") + (slug?.length ? "/" : "");
  const route = siteRoutes.find((r) => r.path === path);
  if (!route) return {};
  const c = content(route.key);
  return buildMetadata(c.title, c.description, path);
}

export default async function CatchAll({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const { slug } = await params;
  const path = "/" + (slug ?? []).join("/") + (slug?.length ? "/" : "");
  const route = siteRoutes.find((r) => r.path === path);
  const Page = route ? nativeRoutes[route.path] : undefined;
  if (!route || !Page) notFound();
  const Comp = Page as ComponentType;
  void content;
  void siteConfig;
  return <Comp />;
}
