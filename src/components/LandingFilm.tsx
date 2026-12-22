"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";

type Film = (typeof FILMS)[number];

const FILMS = [
  {
    id: "raj",
    title: "Colonial violence in India",
    kicker: "Map tour",
    span: "3m 10s",
    src: "/video/raj.mp4",
    poster: "/video/raj.jpg",
    href: "/raj",
    lede: "Conquest, famine, massacre, and resistance, from Plassey to Partition.",
  },
  {
    id: "extraction",
    title: "Colonial extraction in India",
    kicker: "Map tour",
    span: "2m 18s",
    src: "/video/extraction.mp4",
    poster: "/video/extraction.jpg",
    href: "/raj",
    lede: "Opium, salt, tea, coal, jute, cotton, gold, and grain, priced in today's dollars.",
  },
  {
    id: "conflicts",
    title: "Armed conflict in India",
    kicker: "Map tour",
    span: "47s",
    src: "/video/conflicts.mp4",
    poster: "/video/conflicts.jpg",
    href: "/conflicts",
    lede: "Interstate wars, insurgencies, communal massacres, and the Northeast as a region.",
  },
  {
    id: "works",
    title: "Public works in India",
    kicker: "Map tour",
    span: "41s",
    src: "/video/works.mp4",
    poster: "/video/works.jpg",
    href: "/works",
    lede: "Dams, steel towns, ports, highways, metros, and new towns after 1947.",
  },
] as const;

export function LandingFilm() {
  const [playing, setPlaying] = useState<Film | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const uid = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (playing) {
      if (!dialog.open) dialog.showModal();
      return;
    }
    if (dialog.open) dialog.close();
  }, [playing]);

  useEffect(() => {
    if (!playing) return;
    videoRef.current?.play().catch(() => {});
  }, [playing]);

  function close() {
    videoRef.current?.pause();
    if (dialogRef.current?.open) dialogRef.current.close();
    setPlaying(null);
  }

  return (
    <section className="landing-film" aria-labelledby={`${uid}-title`}>
      <p className="piece-kicker" id={`${uid}-title`}>
        Overview
      </p>
      <ul className="film-list">
        {FILMS.map((film) => (
          <li key={film.id}>
            <button
              type="button"
              className="film-row"
              onClick={() => setPlaying(film)}
              aria-haspopup="dialog"
              aria-label={`Play ${film.title}`}
            >
              <span className="film-thumb">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={film.poster} alt="" width={1280} height={720} />
                <i className="film-play" aria-hidden="true" />
              </span>
              <span className="film-meta">
                <b>{film.title}</b>
                <em>
                  {film.kicker}
                  <span aria-hidden="true"> · </span>
                  {film.span}
                </em>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialogRef}
        className="film-modal"
        aria-labelledby={`${uid}-modal-title`}
        onClose={close}
        onClick={(event) => {
          if (event.target === dialogRef.current) close();
        }}
      >
        {playing ? (
          <div className="film-modal-body">
            <div className="film-modal-stage">
              <video
                key={playing.id}
                ref={videoRef}
                className="film-video"
                controls
                autoPlay
                playsInline
                preload="metadata"
                poster={playing.poster}
                width={1280}
                height={720}
                aria-label={playing.title}
              >
                <source src={playing.src} type="video/mp4" />
              </video>
            </div>
            <div className="film-modal-side">
              <div className="film-modal-head">
                <p className="piece-kicker">{playing.kicker}</p>
                <h2 id={`${uid}-modal-title`}>{playing.title}</h2>
                <p>{playing.lede}</p>
                <Link className="piece-go" href={playing.href} onClick={close}>
                  Open this map <i>→</i>
                </Link>
              </div>
              <p className="piece-kicker">Up next</p>
              <ul className="film-list">
                {FILMS.map((film) => (
                  <li key={film.id}>
                    <button
                      type="button"
                      className={film.id === playing.id ? "film-row on" : "film-row"}
                      onClick={() => setPlaying(film)}
                    >
                      <span className="film-thumb">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={film.poster} alt="" width={1280} height={720} />
                        <i className="film-play" aria-hidden="true" />
                      </span>
                      <span className="film-meta">
                        <b>{film.title}</b>
                        <em>
                          {film.kicker}
                          <span aria-hidden="true"> · </span>
                          {film.span}
                        </em>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <button type="button" className="card-close" onClick={close}>
                Close
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </section>
  );
}
