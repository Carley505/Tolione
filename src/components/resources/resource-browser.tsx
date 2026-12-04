"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { ResourceCategory, ResourceItem } from "@/lib/resources";
import { cn } from "@/lib/utils";

const CATEGORIES: ("All" | ResourceCategory)[] = [
  "All",
  "Grants",
  "Bookkeeping",
  "Governance",
];

interface ResourceBrowserProps {
  items: ResourceItem[];
}

export function ResourceBrowser({ items }: ResourceBrowserProps) {
  const [selectedCategory, setSelectedCategory] = React.useState<
    "All" | ResourceCategory
  >("All");

  const filtered =
    selectedCategory === "All"
      ? items
      : items.filter((item) => item.category === selectedCategory);

  return (
    <div className="space-y-8">
      <div
        role="group"
        aria-label="Filter resources by topic"
        className="flex flex-wrap gap-2.5"
      >
        {CATEGORIES.map((category) => {
          const active = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedCategory(category)}
              className={cn(
                "min-h-10 rounded-full border px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong focus-visible:ring-offset-2",
                active
                  ? "border-navy bg-navy text-white"
                  : "border-border-soft bg-white text-ink hover:bg-mist"
              )}
            >
              {category}
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((item) => (
          <Card key={item.slug} className="flex h-full flex-col">
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <Badge variant="blue">{item.category}</Badge>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-ink">
                  {item.kind === "Guide" ? (
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {item.kind}
                </span>
              </div>
              <CardTitle className="pt-2 text-xl leading-snug">
                <Link
                  href={`/resources/${item.slug}`}
                  className="hover:text-blue-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong rounded"
                >
                  {item.title}
                </Link>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between space-y-5">
              <p className="text-sm leading-relaxed text-muted-ink">
                {item.summary}
              </p>
              <div className="flex items-center justify-between border-t border-border-soft pt-4 text-xs text-muted-ink">
                <span>{item.readingTime}</span>
                <Link
                  href={`/resources/${item.slug}`}
                  className="inline-flex items-center gap-1 font-semibold text-blue-strong hover:text-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-strong rounded"
                >
                  Read {item.kind.toLowerCase()}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
