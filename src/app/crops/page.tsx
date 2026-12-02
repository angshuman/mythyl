import Link from "next/link";
import { CropsEssays } from "@/components/CropsEssays";
import { CropsMapLoader } from "@/components/CropsMapLoader";
import { ViewSwitch } from "@/components/ViewSwitch";
import "./crops.css";

export const metadata = {
  title: "Crop production in India",
  description:
    "District-level area, production, and yield for major Indian crops, with a year scrubber across recent agricultural years.",
};

export default function CropsPage() {
  return (
    <main className="map-page" data-atlas="crops">
      <div className="page-nav">
        <Link href="/" className="back-link">
          mythyl
        </Link>
        <ViewSwitch />
      </div>
      <CropsMapLoader />
      <CropsEssays />

      <footer className="site-footer">
        mythyl · crop production in india · district apy
      </footer>
    </main>
  );
}
