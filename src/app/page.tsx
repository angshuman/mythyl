import Link from "next/link";
import { IndiaMark } from "@/components/IndiaMark";
import { LandingFilm } from "@/components/LandingFilm";
import { MythylMark } from "@/components/MythylMark";
import { RajMark } from "@/components/RajMark";
import { StatesMark } from "@/components/StatesMark";
import { WorksMark } from "@/components/WorksMark";
import { CropsMark } from "@/components/CropsMark";
import { MinesMark } from "@/components/MinesMark";
import { WaterMark } from "@/components/WaterMark";
import { GALLERY, type GalleryPiece } from "@/lib/gallery";
import { MINES } from "@/lib/mines";
import { allConflicts } from "@/lib/conflicts";
import { allConflicts as allRaj, allIncidents as rajDays } from "@/lib/raj";
import { AG_YEARS, CROPS, districtCount } from "@/lib/crops";
import { STATES, EVENTS } from "@/lib/states";
import { PROJECTS } from "@/lib/works";
import { META as WATER, UNITS as WATER_UNITS } from "@/lib/water";
import { shareMetadata } from "@/lib/share";

export const metadata = shareMetadata({
  description: "A subject, made visible. Infographics from mythyl.",
  path: "/",
  image: "/og/home.jpg",
});

export default async function Home() {
  const conflicts = allConflicts();
  const northeast = conflicts.filter((conflict) => conflict.northeast).length;
  const raj = allRaj();
  const days = rajDays().length;

  return (
    <main className="landing">
      <header className="landing-mast">
        <div className="brand">
          <MythylMark className="brand-mark" detail="compact" />
          <p className="wordmark">mythyl</p>
        </div>
        <p className="landing-kicker">infographics</p>
      </header>

      <section className="landing-hero">
        <h1>
          A subject,
          <br />
          made visible.
        </h1>
        <MythylMark className="landing-mark" />
      </section>

      <div className="landing-body">
        <section className="gallery" aria-label="Works">
          {GALLERY.map((piece) => (
            <PieceCard
              key={piece.id}
              piece={piece}
              stats={
                piece.id === "conflicts"
                  ? [
                      { value: conflicts.length, label: "campaigns" },
                      { value: northeast, label: "in the Northeast" },
                    ]
                  : piece.id === "raj"
                    ? [
                        { value: raj.length, label: "campaigns" },
                        { value: days, label: "days" },
                      ]
                    : piece.id === "states"
                      ? [
                          { value: STATES.length, label: "states and territories" },
                          { value: EVENTS.length, label: "events" },
                        ]
                      : piece.id === "works"
                        ? [
                            { value: PROJECTS.length, label: "projects" },
                            { value: PROJECTS.filter((row) => row.scale === "landmark").length, label: "landmarks" },
                          ]
                        : piece.id === "crops"
                          ? [
                              { value: CROPS.length, label: "crops" },
                              { value: districtCount(), label: "districts" },
                              { value: AG_YEARS.length, label: "ag years" },
                            ]
                        : piece.id === "mines"
                          ? [
                              { value: MINES.length, label: "sites" },
                              {
                                value: MINES.filter((row) => row.status === "operating").length,
                                label: "operating",
                              },
                            ]
                          : piece.id === "water"
                            ? [
                                { value: WATER_UNITS.length, label: "state returns" },
                                { value: WATER.national.overExploited, label: "units over-exploited" },
                              ]
                            : []
              }
            />
          ))}
        </section>
        <LandingFilm />
      </div>
    </main>
  );
}

function PieceCard({
  piece,
  stats,
}: {
  piece: GalleryPiece;
  stats: { value: number; label: string }[];
}) {
  return (
    <Link className="piece" data-piece={piece.id} href={piece.href}>
      <div className="piece-stage">
        {piece.cover === "india-mark" ? <IndiaMark /> : null}
        {piece.cover === "raj-mark" ? <RajMark /> : null}
        {piece.cover === "states-mark" ? <StatesMark /> : null}
        {piece.cover === "works-mark" ? <WorksMark /> : null}
        {piece.cover === "crops-mark" ? <CropsMark /> : null}
        {piece.cover === "mines-mark" ? <MinesMark /> : null}
        {piece.cover === "water-mark" ? <WaterMark /> : null}
      </div>
      <div className="piece-copy">
        <p className="piece-kicker">
          {piece.kind}
          <span aria-hidden="true"> · </span>
          {piece.span}
        </p>
        <h2>{piece.title}</h2>
        <p>{piece.lede}</p>
        {stats.length > 0 ? (
          <div className="piece-meta">
            {stats.map((stat) => (
              <span key={stat.label}>
                <b>{stat.value}</b> {stat.label}
              </span>
            ))}
          </div>
        ) : null}
        <span className="piece-go">
          Open <i>→</i>
        </span>
      </div>
    </Link>
  );
}
