// Server-side access to the Go CMS API. Values come from PostgreSQL via
// the Go backend and are cached (60s + tag) so a cold/sleeping backend
// serves stale content instead of failing the page. See getJSON below.

import { cache } from "react";
import type { Project } from "./cms-render";
import {
  CERTIFICATES_PER_PAGE,
  type Certificate,
  type CertificateFilters,
  type CertificatePage,
} from "./certificates-render";
export type { Certificate, CertificatePage, Project };

// Every CMS read is tagged with this, so a single admin save can expire all of
// them at once via POST /api/revalidate. Keep in sync with the revalidate route.
export const CMS_CACHE_TAG = "cms-content";

export type ContentBlock = {
  key: string;
  label: string;
  group: string;
  value: string;
  type: string;
  sort_order: number;
  default: string;
};

export type ContentPayload = {
  count: number;
  blocks: ContentBlock[];
  values: Record<string, string>;
  defaults: Record<string, string>;
};

export type ProjectsPayload = {
  count: number;
  projects: Project[];
};

export type SiteImagesPayload = {
  count: number;
  images: { key: string; label: string; group: string; url: string; alt: string; mobile_url: string; width: number; height: number; format: string; size: number; mobile_width: number; mobile_height: number; mobile_format: string; mobile_size: number }[];
  urls: Record<string, string>;
};

// One repeatable row from content_items. `meta` carries the list-specific keys
// (href, icon, tags, image, ...) declared by the backend list schema.
export type ContentItem = {
  id: string;
  parent_key: string;
  title: string;
  body: string;
  meta: Record<string, string | string[]>;
  sort_order: number;
};

export type ContentItemsPayload = {
  count: number;
  groups: Record<string, ContentItem[]>;
};

import { PHASE_PRODUCTION_BUILD } from "next/constants";

const BACKEND_URL = (
  process.env.PORTFOLIO_BACKEND_URL ?? "http://localhost:8080"
).replace(/\/$/, "");

async function getJSON<T>(path: string): Promise<T> {
  try {
    const res = await fetch(`${BACKEND_URL}${path}`, {
      // Tagged data cache: fresh for 60s, then stale-while-revalidate.
      // Instant edits after an admin save come from POST /api/revalidate
      // expiring this tag (see app/api/revalidate/route.ts).
      next: { revalidate: 60, tags: [CMS_CACHE_TAG] },
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      throw new Error(`CMS backend ${path} returned HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } catch (err) {
    // During `next build`, the Go backend may be unreachable (e.g. a cold
    // Render free instance still spinning up). Allow the static shell build
    // to complete with empty payloads; the first requests then revalidate.
    // At runtime, failures throw on purpose: with the tagged data cache
    // above, Next.js keeps serving the last good response (stale) instead
    // of failing the page while the backend recovers.
    if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) {
      return {} as T;
    }
    throw err;
  }
}

const fetchContentCached = cache(async (): Promise<ContentPayload> => {
  const data = await getJSON<ContentPayload>("/api/v1/content");
  return {
    count: data.count ?? data.blocks?.length ?? 0,
    blocks: data.blocks ?? [],
    values: data.values ?? {},
    defaults: data.defaults ?? {},
  };
});

export function getContent(): Promise<ContentPayload> {
  return fetchContentCached();
}

export const getProjects = cache(async (): Promise<Project[]> => {
  const data = await getJSON<ProjectsPayload>("/api/v1/projects");
  return data.projects ?? [];
});

// Repeatable homepage lists, grouped by parent_key.
export const getContentItems = cache(async (): Promise<Record<string, ContentItem[]>> => {
  const data = await getJSON<ContentItemsPayload>("/api/v1/content-items");
  return data.groups ?? {};
});

export type SiteImagesBundle = {
  urls: Record<string, string>;
  alts: Record<string, string>;
  mobiles: Record<string, string>;
};

export const getSiteImagesBundle = cache(async (): Promise<SiteImagesBundle> => {
  const data = await getJSON<SiteImagesPayload>("/api/v1/site-images");
  const alts: Record<string, string> = {};
  const mobiles: Record<string, string> = {};
  for (const image of data.images ?? []) {
    alts[image.key] = image.alt;
    if (image.mobile_url) mobiles[image.key] = image.mobile_url;
  }
  return {
    urls: data.urls ?? {},
    alts,
    mobiles,
  };
});

export async function getSiteImages(): Promise<Record<string, string>> {
  return (await getSiteImagesBundle()).urls;
}

// Owner identity used by the metadata, the JSON-LD block and the contact links.
export const getSiteSettings = cache(async (): Promise<Record<string, string>> => {
  return getJSON<Record<string, string>>("/api/v1/site-settings");
});

// Published certificates for the public section. The controller repeats this
// query from the browser for search, category, sort and paging.
export async function getCertificates(
  filters: Partial<CertificateFilters> = {},
): Promise<CertificatePage> {
  const params = new URLSearchParams();
  if (filters.search) params.set("search", filters.search);
  if (filters.category) params.set("category", filters.category);
  params.set("sort", filters.sort || "order");
  params.set("page", String(filters.page && filters.page > 0 ? filters.page : 1));
  params.set("per_page", String(CERTIFICATES_PER_PAGE));
  const query = params.toString();
  const data = await getJSON<CertificatePage>(`/api/v1/certificates?${query}`);
  return {
    certificates: data.certificates ?? [],
    count: data.count ?? data.certificates?.length ?? 0,
    total: data.total ?? 0,
    page: data.page ?? 1,
    per_page: data.per_page ?? CERTIFICATES_PER_PAGE,
    total_pages: data.total_pages ?? 0,
  };
}

export async function getCertificateCategories(): Promise<string[]> {
  const data = await getJSON<{ count: number; categories: string[] }>(
    "/api/v1/certificates/categories",
  );
  return data.categories ?? [];
}