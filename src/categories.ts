import {
  DEFAULT_CATEGORIES,
  PWA_CATEGORY,
} from "./constants.js";

export function resolveOnlyCategories(options: {
  performanceOnly: boolean;
  includePwa: boolean;
  categories?: string;
}): string[] {
  if (options.performanceOnly) return ["performance"];
  let list: string[];
  if (options.categories?.trim()) {
    list = options.categories
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  } else {
    list = [...DEFAULT_CATEGORIES];
  }
  if (options.includePwa && !list.includes(PWA_CATEGORY)) {
    list = [...list, PWA_CATEGORY];
  }
  return list;
}
