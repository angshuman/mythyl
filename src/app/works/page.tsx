import Link from "next/link";
import { WorksEssays } from "@/components/WorksEssays";
import { WorksMapLoader } from "@/components/WorksMapLoader";
import { ViewSwitch } from "@/components/ViewSwitch";
import "../states/states.css";
import { shareMetadata } from "@/lib/share";
import "./works.css";

export const metadata = shareMetadata({
  title: "Public works in India, 1947–now",
  description:
    "Dams, steel towns, ports, highways, metros, nuclear stations, space centres and new towns built in India after independence.",
  path: "/works",
  image: "/og/works.jpg",
});

export default function WorksPage() {
  return (
    <main className="map-page" data-atlas="works">
      <div className="page-nav">
        <Link href="/" className="back-link">
          mythyl
        </Link>
        <ViewSwitch />
      </div>
      <WorksMapLoader />
      <WorksEssays />
    </main>
  );
}
