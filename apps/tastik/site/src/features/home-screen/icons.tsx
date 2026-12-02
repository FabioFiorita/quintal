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
    background: "#ffffff",
    art: (
      <>
        <circle cx="5" cy="6" r="2.2" fill="#ff9500" />
        <circle cx="5" cy="14" r="2.2" fill="#1f9d6b" />
        <path d="M9 6h8M9 14h8" stroke="#8a97a0" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  },
  notes: {
    background: "#ffe27a",
    art: (
      <path d="M4 6h12M4 10h12M4 14h8" stroke="#9a7b00" strokeWidth="1.8" strokeLinecap="round" />
    ),
  },
  sheet: {
    background: "#ffffff",
    art: (
      <>
        <rect
          x="2"
          y="3"
          width="16"
          height="14"
          rx="2"
          fill="none"
          stroke="#1f9d55"
          strokeWidth="2"
        />
        <path d="M2 8h16M2 12.5h16M8 3v14" stroke="#1f9d55" strokeWidth="1.6" />
      </>
    ),
  },
  maps: {
    background: "#ff6b5b",
    art: (
      <>
        <path d="M10 2a6 6 0 0 1 6 6c0 4.5-6 10-6 10S4 12.5 4 8a6 6 0 0 1 6-6z" fill="#ffffff" />
        <circle cx="10" cy="8" r="2.2" fill="#ff6b5b" />
      </>
    ),
  },
  weather: {
    background: "#4fb4ff",
    art: (
      <>
        <circle cx="8" cy="8" r="4" fill="#ffd43b" />
        <path d="M6 16h9a3 3 0 0 0 0-6 4 4 0 0 0-7.5 1A2.5 2.5 0 0 0 6 16z" fill="#ffffff" />
      </>
    ),
  },
  music: {
    background: "#ffffff",
    art: (
      <>
        <path d="M8 15V5l9-2v10" fill="none" stroke="#ff2d55" strokeWidth="2" />
        <circle cx="6" cy="15" r="2.4" fill="#ff2d55" />
        <circle cx="15" cy="13" r="2.4" fill="#ff2d55" />
      </>
    ),
  },
  settings: {
    background: "#8e8e93",
    art: (
      <>
        <circle cx="10" cy="10" r="3" fill="none" stroke="#ffffff" strokeWidth="2" />
        <path
          d="M10 2v3M10 15v3M2 10h3M15 10h3M4.3 4.3l2.1 2.1M13.6 13.6l2.1 2.1M4.3 15.7l2.1-2.1M13.6 6.4l2.1-2.1"
          stroke="#ffffff"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </>
    ),
  },
  phone: {
    background: "#34c759",
    art: <path d="M6 3l3 4-2 2a10 10 0 0 0 4 4l2-2 4 3-2 3C8 17 3 12 3 5z" fill="#ffffff" />,
  },
  mail: {
    background: "#3d8bff",
    art: (
      <>
        <rect x="2" y="4" width="16" height="12" rx="2" fill="#ffffff" />
        <path d="M3 5l7 6 7-6" stroke="#3d8bff" strokeWidth="1.6" fill="none" />
      </>
    ),
  },
  camera: {
    background: "#d9dde3",
    art: (
      <>
        <rect x="2" y="6" width="16" height="11" rx="2" fill="#33383d" />
        <circle cx="10" cy="11.5" r="3.2" fill="#d9dde3" />
      </>
    ),
  },
};

export function TileIcon({ tile, weekday }: { tile: Tile; weekday: string }) {
  if (tile === "calendar") {
    return (
      <span className="icon" style={{ background: "#ffffff" }}>
        <svg viewBox="0 0 40 40" width="64%" aria-hidden="true">
          <text x="20" y="13" textAnchor="middle" fontSize="9" fontWeight="600" fill="#ff3b30">
            {weekday}
          </text>
          <text x="20" y="34" textAnchor="middle" fontSize="22" fontWeight="500" fill="#111111">
            14
          </text>
        </svg>
      </span>
    );
  }
  const { background, art } = glyphs[tile];
  return (
    <span className="icon" style={{ background }}>
      <svg viewBox="0 0 20 20" width="56%" aria-hidden="true">
        {art}
      </svg>
    </span>
  );
}
