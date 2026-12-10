import Link from "next/link";
import { ConflictEssays } from "@/components/ConflictEssays";
import { ConflictMapLoader } from "@/components/ConflictMapLoader";
import { ViewSwitch } from "@/components/ViewSwitch";

export const metadata = {
  title: "Armed conflict in India",
  description:
    "Interstate wars, insurgencies, communal massacres, environmental conflicts, terrorist attacks, and forced migration in India since 1947, with a short essay for each kind.",
};

export default function ConflictsPage() {
  return (
    <main className="map-page">
      <div className="page-nav">
        <Link href="/" className="back-link">
          mythyl
        </Link>
        <ViewSwitch />
      </div>
      <ConflictMapLoader />
      <ConflictEssays />
    </main>
  );
}
