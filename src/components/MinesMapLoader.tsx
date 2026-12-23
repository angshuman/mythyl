"use client";

import dynamic from "next/dynamic";

export const MinesMapLoader = dynamic(
  () => import("./MinesMap").then((mod) => mod.MinesMap),
  {
    ssr: false,
    loading: () => <div className="map-shell" id="map" data-atlas="mines" />,
  },
);