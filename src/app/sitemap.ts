import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { getPublishedResources } from "@/lib/resources";
import { getSiteUrl } from "@/lib/site-config";

const STATIC_ROUTES = [
  { path: "", changeFrequency: "weekly" as const, priority: 1 },
  { path: "/services", changeFrequency: "monthly" as const, priority: 0.9 },
  { path: "/who-we-serve", changeFrequency: "monthly" as const, priority: 0.8 },
  { path: "/clients", changeFrequency: "monthly" as const, priority: 0.8 },
  { path: "/about", changeFrequency: "monthly" as const, priority: 0.8 },
  { path: "/careers", changeFrequency: "monthly" as const, priority: 0.8 },
  { path: "/resources", changeFrequency: "weekly" as const, priority: 0.8 },
  { path: "/contact", changeFrequency: "monthly" as const, priority: 0.9 },
  { path: "/privacy", changeFrequency: "yearly" as const, priority: 0.3 },
  { path: "/terms", changeFrequency: "yearly" as const, priority: 0.3 },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheTag("resources");
  cacheLife("minutes");

  const baseUrl = getSiteUrl();
  const lastModified = new Date();

  const mainEntries: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
    url: `${baseUrl}${route.path || "/"}`,
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const resources = await getPublishedResources();
  const resourceEntries: MetadataRoute.Sitemap = resources.map(
    (resource) => ({
      url: `${baseUrl}/resources/${resource.slug}`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.7,
    })
  );

  return [...mainEntries, ...resourceEntries];
}
