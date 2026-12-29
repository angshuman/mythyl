import Link from "next/link";
import { MinesEssays } from "@/components/MinesEssays";
import { MinesMapLoader } from "@/components/MinesMapLoader";
import { ViewSwitch } from "@/components/ViewSwitch";
import { shareMetadata } from "@/lib/share";
import "../states/states.css";
import "./mines.css";

export const metadata = shareMetadata({
  title: "Mines in India",
  description:
    "Coal, metal, and industrial mines across Indian states — production, employment, and accident registers on a MapLibre atlas.",
  path: "/mines",
  image: "/og/mines.jpg",
});

export default function MinesPage() {
  return (
    <main className="map-page" data-atlas="mines">
      <div className="page-nav">
        <Link href="/" className="back-link">
          mythyl
        </Link>
        <ViewSwitch />
      </div>
      <MinesMapLoader />
      <MinesEssays />
    </main>
  );
}