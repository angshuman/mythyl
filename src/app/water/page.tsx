import Link from "next/link";
import { ViewSwitch } from "@/components/ViewSwitch";
import { WaterEssays } from "@/components/WaterEssays";
import { WaterMapLoader } from "@/components/WaterMapLoader";
import { shareMetadata } from "@/lib/share";
import "../states/states.css";
import "./water.css";

export const metadata = shareMetadata({
  title: "Groundwater in India",
  description:
    "State stage of groundwater extraction from the Central Ground Water Board 2025 assessment, with recharge, extractable resource, and irrigation draft.",
  path: "/water",
  image: "/og/water.jpg",
});

export default function WaterPage() {
  return (
    <main className="map-page" data-atlas="water">
      <div className="page-nav">
        <Link href="/" className="back-link">
          mythyl
        </Link>
        <ViewSwitch />
      </div>
      <WaterMapLoader />
      <WaterEssays />
    </main>
  );
}
