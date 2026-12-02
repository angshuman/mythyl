import metaRow from "@/data/crops/meta.json";
import apy2014 from "@/data/crops/apy-2014-15.json";
import apy2015 from "@/data/crops/apy-2015-16.json";
import apy2016 from "@/data/crops/apy-2016-17.json";
import apy2017 from "@/data/crops/apy-2017-18.json";
import apy2018 from "@/data/crops/apy-2018-19.json";
import apy2019 from "@/data/crops/apy-2019-20.json";
import apy2020 from "@/data/crops/apy-2020-21.json";
import apy2021 from "@/data/crops/apy-2021-22.json";
import apy2022 from "@/data/crops/apy-2022-23.json";
import apy2023 from "@/data/crops/apy-2023-24.json";
import apy2024 from "@/data/crops/apy-2024-25.json";
import type {
  AgYear,
  ApyStatus,
  CropApyMeta,
  CropApyRow,
  CropApyYearFile,
  CropSeason,
  CropSlug,
} from "./schema";

export * from "./schema";

export const META = metaRow as CropApyMeta;

export const APY_BY_YEAR: Record<AgYear, CropApyYearFile> = {
  "2014-15": apy2014 as CropApyYearFile,
  "2015-16": apy2015 as CropApyYearFile,
  "2016-17": apy2016 as CropApyYearFile,
  "2017-18": apy2017 as CropApyYearFile,
  "2018-19": apy2018 as CropApyYearFile,
  "2019-20": apy2019 as CropApyYearFile,
  "2020-21": apy2020 as CropApyYearFile,
  "2021-22": apy2021 as CropApyYearFile,
  "2022-23": apy2022 as CropApyYearFile,
  "2023-24": apy2023 as CropApyYearFile,
  "2024-25": apy2024 as CropApyYearFile,
};

export const AG_YEARS = META.years.map((y) => y.year);
export const FINAL_YEARS = META.years.filter((y) => y.status === "final").map((y) => y.year);
export const CROPS = META.crops as CropSlug[];

export function yearStatus(year: AgYear): ApyStatus | undefined {
  return META.years.find((y) => y.year === year)?.status;
}

export function apyForYear(year: AgYear): CropApyYearFile | undefined {
  return APY_BY_YEAR[year];
}

export function filterApy(
  year: AgYear,
  opts: { crop?: CropSlug; season?: CropSeason; dist_lgd?: string } = {},
): CropApyRow[] {
  const file = APY_BY_YEAR[year];
  if (!file) return [];
  return file.rows.filter((row) => {
    if (opts.crop && row.crop !== opts.crop) return false;
    if (opts.season && row.season !== opts.season) return false;
    if (opts.dist_lgd && row.dist_lgd !== opts.dist_lgd) return false;
    return true;
  });
}
