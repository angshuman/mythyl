"use client";

import dynamic from "next/dynamic";

export const PowerMapLoader = dynamic(() => import("./PowerMap").then((mod) => mod.PowerMap), {
  ssr: false,
  loading: () => <div className="map-shell" id="map" data-atlas="power" />,
});