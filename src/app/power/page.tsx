import Link from "next/link";
import { PowerMapLoader } from "@/components/PowerMapLoader";
import { ViewSwitch } from "@/components/ViewSwitch";
import "../states/states.css";
import "./power.css";

export const metadata = {
  title: "India power & grid atlas",
  description:
    "Operating and under-construction power plants ≥100 MW across India — coal, gas, hydro, nuclear, solar, wind — with schematic transmission corridors.",
};

export default function PowerPage() {
  return (
    <main className="map-page" data-atlas="power">
      <div className="page-nav">
        <Link href="/" className="back-link">
          mythyl
        </Link>
        <ViewSwitch fifty={false} />
      </div>
      <PowerMapLoader />
    </main>
  );
}