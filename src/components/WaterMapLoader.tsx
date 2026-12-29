"use client";

import dynamic from "next/dynamic";

export const WaterMapLoader = dynamic(
  () => import("./WaterMap").then((mod) => mod.WaterMap),
  {
    ssr: false,
    loading: () => <div className="map-shell" id="map" data-atlas="water" />,
  },
);
