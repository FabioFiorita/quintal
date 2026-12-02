import type { ReactNode } from "react";

export type Tile =
  | "calendar"
  | "reminders"
  | "notes"
  | "sheet"
  | "maps"
  | "weather"
  | "music"
  | "settings"
  | "phone"
  | "mail"
  | "camera";

const glyphs: Record<Exclude<Tile, "calendar">, { background: string; art: ReactNode }> = {
  reminders: {
    background: "bg-draw-paper",
    art: (
      <>
        <circle cx="5" cy="6" r="2.2" className="fill-draw-orange" />
        <circle cx="5" cy="14" r="2.2" className="fill-draw-green" />
        <path
          d="M9 6h8M9 14h8"
          strokeWidth="2"
          strokeLinecap="round"
          className="stroke-draw-slate"
        />
      </>
    ),
  },
  notes: {
    background: "bg-draw-butter",
    art: (
      <path
        d="M4 6h12M4 10h12M4 14h8"
        strokeWidth="1.8"
        strokeLinecap="round"
        className="stroke-draw-ochre"
      />
    ),
  },
  sheet: {
    background: "bg-draw-paper",
    art: (
      <>
        <rect
          x="2"
          y="3"
          width="16"
          height="14"
          rx="2"
          strokeWidth="2"
          fill="none"
          className="stroke-draw-leaf"
        />
        <path d="M2 8h16M2 12.5h16M8 3v14" strokeWidth="1.6" className="stroke-draw-leaf" />
      </>
    ),
  },
  maps: {
    background: "bg-draw-coral",
    art: (
      <>
        <path
          d="M10 2a6 6 0 0 1 6 6c0 4.5-6 10-6 10S4 12.5 4 8a6 6 0 0 1 6-6z"
          className="fill-draw-paper"
        />
        <circle cx="10" cy="8" r="2.2" className="fill-draw-coral" />
      </>
    ),
  },
  weather: {
    background: "bg-draw-sky",
    art: (
      <>
        <circle cx="8" cy="8" r="4" className="fill-draw-sun" />
        <path
          d="M6 16h9a3 3 0 0 0 0-6 4 4 0 0 0-7.5 1A2.5 2.5 0 0 0 6 16z"
          className="fill-draw-paper"
        />
      </>
    ),
  },
  music: {
    background: "bg-draw-paper",
    art: (
      <>
        <path d="M8 15V5l9-2v10" strokeWidth="2" fill="none" className="stroke-draw-rose" />
        <circle cx="6" cy="15" r="2.4" className="fill-draw-rose" />
        <circle cx="15" cy="13" r="2.4" className="fill-draw-rose" />
      </>
    ),
  },
  settings: {
    background: "bg-draw-gray",
    art: (
      <>
        <circle cx="10" cy="10" r="3" strokeWidth="2" fill="none" className="stroke-draw-paper" />
        <path
          d="M10 2v3M10 15v3M2 10h3M15 10h3M4.3 4.3l2.1 2.1M13.6 13.6l2.1 2.1M4.3 15.7l2.1-2.1M13.6 6.4l2.1-2.1"
          strokeWidth="2"
          strokeLinecap="round"
          className="stroke-draw-paper"
        />
      </>
    ),
  },
  phone: {
    background: "bg-draw-lime",
    art: (
      <path
        d="M6 3l3 4-2 2a10 10 0 0 0 4 4l2-2 4 3-2 3C8 17 3 12 3 5z"
        className="fill-draw-paper"
      />
    ),
  },
  mail: {
    background: "bg-draw-blue",
    art: (
      <>
        <rect x="2" y="4" width="16" height="12" rx="2" className="fill-draw-paper" />
        <path d="M3 5l7 6 7-6" strokeWidth="1.6" fill="none" className="stroke-draw-blue" />
      </>
    ),
  },
  camera: {
    background: "bg-draw-silver",
    art: (
      <>
        <rect x="2" y="6" width="16" height="11" rx="2" className="fill-draw-graphite" />
        <circle cx="10" cy="11.5" r="3.2" className="fill-draw-silver" />
      </>
    ),
  },
};

const frame =
  "grid place-items-center overflow-hidden data-[size=mini]:size-8.5 data-[size=mini]:rounded-[9px] data-[size=tile]:aspect-square data-[size=tile]:w-full data-[size=tile]:rounded-[14px]";

export function TileIcon({
  tile,
  weekday,
  size,
}: {
  tile: Tile;
  weekday: string;
  size: "tile" | "mini";
}) {
  if (tile === "calendar") {
    return (
      <span className={`${frame} bg-draw-paper`} data-size={size}>
        <svg viewBox="0 0 40 40" width="64%" aria-hidden="true">
          <text
            x="20"
            y="13"
            textAnchor="middle"
            fontSize="9"
            fontWeight="600"
            className="fill-draw-red"
          >
            {weekday}
          </text>
          <text
            x="20"
            y="34"
            textAnchor="middle"
            fontSize="22"
            fontWeight="500"
            className="fill-draw-ink"
          >
            14
          </text>
        </svg>
      </span>
    );
  }
  const { background, art } = glyphs[tile];
  return (
    <span className={`${frame} ${background}`} data-size={size}>
      <svg viewBox="0 0 20 20" width="56%" aria-hidden="true">
        {art}
      </svg>
    </span>
  );
}
