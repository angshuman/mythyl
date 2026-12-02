"use client";

import dynamic from "next/dynamic";

export const CropsMapLoader = dynamic(
  () => import("./CropsMap").then((mod) => mod.CropsMap),
  {
    ssr: false,
    loading: () => <div className="map-shell" id="map" data-atlas="crops" />,
  },
);
