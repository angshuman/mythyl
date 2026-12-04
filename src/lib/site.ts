import siteRow from "@/data/site.json";

export type SiteSource = {
  title: string;
  url: string;
};

export type SiteSourceGroup = {
  id: string;
  title: string;
  href?: string;
  items: SiteSource[];
};

export type SiteCopy = {
  contact: string;
  data: string[];
  ai: string[];
  sourceNote: string;
  groups: SiteSourceGroup[];
};

export const SITE = siteRow as SiteCopy;
