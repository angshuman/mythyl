import Link from "next/link";
import { StatesEssays } from "@/components/StatesEssays";
import { StatesLongRun } from "@/components/StatesLongRun";
import { StatesMapLoader } from "@/components/StatesMapLoader";
import { ViewSwitch } from "@/components/ViewSwitch";
import "./states.css";

export const metadata = {
  title: "Income, survival, poverty, and power",
  description:
    "Per-capita NSDP, infant mortality, and poverty of Indian states, with a 1975–2025 all-India chart of cost of living and GDP per person, Union and state political timelines, and sourced events.",
};

export default function StatesPage() {
  return (
    <main className="map-page" data-atlas="states">
      <div className="page-nav">
        <Link href="/" className="back-link">
          mythyl
        </Link>
        <ViewSwitch fifty />
      </div>
      <StatesMapLoader />
      <StatesLongRun />
      <StatesEssays />
    </main>
  );
}
