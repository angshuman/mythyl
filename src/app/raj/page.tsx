import Link from "next/link";
import { RajEssays } from "@/components/RajEssays";
import { RajMapLoader } from "@/components/RajMapLoader";
import { ViewSwitch } from "@/components/ViewSwitch";
import { shareMetadata } from "@/lib/share";

export const metadata = shareMetadata({
  title: "Colonial violence in India",
  description:
    "Wars of conquest, annexation, famine, colonial massacre, and resistance under the East India Company and the British Crown, 1757–1947.",
  path: "/raj",
  image: "/og/raj.jpg",
});

export default function RajPage() {
  return (
    <main className="map-page" data-atlas="raj">
      <div className="page-nav">
        <Link href="/" className="back-link">
          mythyl
        </Link>
        <ViewSwitch />
      </div>
      <RajMapLoader />
      <RajEssays />
    </main>
  );
}
