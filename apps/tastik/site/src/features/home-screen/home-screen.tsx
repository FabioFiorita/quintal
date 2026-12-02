"use client";

import { useState, type ReactNode } from "react";
import { appIds, type AppId, type Copy, type Locale } from "../../copy.ts";
import { fill } from "../../prices.ts";
import { RadioGroup, RadioRow } from "../../ui/radio.tsx";
import { Stepper } from "../../ui/stepper.tsx";
import { TileIcon, type Tile } from "./icons.tsx";

const top: readonly Exclude<AppId, "tastik">[] = ["calendar", "reminders", "notes", "sheet"];
const rest: readonly Tile[] = ["maps", "weather", "music", "settings"];
const dock: readonly Tile[] = ["phone", "mail", "camera"];

const tileStyle =
  "relative grid justify-items-center gap-1.5 text-[11px] text-phone-text transition-[opacity,transform] duration-300 ease-settle group-data-focus/screen:opacity-35 group-data-focus/screen:data-on:scale-106 group-data-focus/screen:data-on:opacity-100";

export function HomeScreen({
  locale,
  apps,
  phone,
  mapLabel,
  children,
}: {
  locale: Locale;
  apps: Copy["apps"];
  phone: Copy["phone"];
  mapLabel: string;
  children?: ReactNode;
}) {
  const [app, setApp] = useState<AppId>("tastik");
  const [counts, setCounts] = useState(() => phone.widget.items.map((item) => item.value));
  const focused = app !== "tastik";
  const on = (id: AppId) => (app === id ? "" : undefined);
  const say = apps[app].say;

  return (
    <>
      <div className="max-xl:order-2 xl:col-start-1 xl:row-start-2 xl:self-start">
        <RadioGroup label={mapLabel} value={app} layout="rows" onValueChange={setApp}>
          {appIds.map((id) => (
            <RadioRow key={id} value={id}>
              <span className="grid size-8.5 place-items-center" aria-hidden="true">
                {id === "tastik" ? (
                  <img
                    src="/tastik-icon.png"
                    alt=""
                    width={34}
                    height={34}
                    className="size-8.5 rounded-[9px]"
                  />
                ) : (
                  <TileIcon tile={id} weekday={phone.weekday} size="mini" />
                )}
              </span>
              <span
                className="font-semibold text-on-field data-tastik:text-accent"
                data-tastik={id === "tastik" ? "" : undefined}
              >
                {apps[id].name}
              </span>
              <span className="max-sm:col-start-2 max-sm:-mt-2">{apps[id].job}</span>
            </RadioRow>
          ))}
        </RadioGroup>
        {children}
      </div>

      <div
        className="relative aspect-[360/740] w-full max-w-[360px] justify-self-center rounded-[52px] bg-phone p-3.5 shadow-[0_30px_60px_rgb(2_30_18/0.45)] max-xl:order-1 xl:col-start-2 xl:row-span-2 xl:row-start-1"
        role="group"
        aria-label={phone.label}
      >
        <div
          className="group/screen relative h-full overflow-hidden rounded-[40px] bg-linear-to-b from-phone-top to-phone-bottom px-4.5 pt-13.5 pb-4.5"
          data-focus={focused ? "" : undefined}
        >
          <span
            className="absolute top-4 left-7.5 text-[15px] font-semibold text-phone-text"
            aria-hidden="true"
          >
            {phone.clock}
          </span>
          <div className="grid grid-cols-4 gap-x-3 gap-y-4.5">
            {top.map((id) => (
              <span className={tileStyle} key={id} data-on={on(id)} aria-hidden="true">
                <TileIcon tile={id} weekday={phone.weekday} size="tile" />
                {id === "reminders" ? (
                  <span className="absolute -top-1.25 -right-1.25 grid h-5 min-w-5 place-items-center rounded-[10px] bg-draw-red px-1.25 text-[12px] font-semibold text-phone-text">
                    3
                  </span>
                ) : null}
                {phone.tiles[id]}
              </span>
            ))}
            <section
              className="col-span-4 mt-1 rounded-[22px] bg-draw-paper/95 px-4 py-3.5 text-phone-ink transition-[opacity,transform] duration-300 ease-settle group-data-focus/screen:opacity-35 group-data-focus/screen:data-on:scale-106 group-data-focus/screen:data-on:opacity-100"
              data-on={on("tastik")}
              aria-label={phone.widget.name}
            >
              <header className="mb-1.5 flex items-center justify-between">
                <h3 className="text-[15px] font-bold">{phone.widget.name}</h3>
                <span className="text-[12px] text-phone-quiet">
                  {fill(phone.widget.count, { count: phone.widget.items.length })}
                </span>
              </header>
              <ul>
                {phone.widget.items.map((item, index) => (
                  <li
                    key={item.name}
                    className="flex min-h-9.5 items-center gap-2.5 border-t border-phone-line text-[14px] first:border-t-0"
                  >
                    <span className="flex-1">{item.name}</span>
                    <Stepper
                      size="widget"
                      value={counts[index] ?? item.value}
                      step={item.step}
                      locale={locale}
                      label={item.name}
                      fewer={fill(phone.widget.fewer, { name: item.name })}
                      more={fill(phone.widget.more, { name: item.name })}
                      onValueChange={(value) =>
                        setCounts((current) =>
                          current.map((count, at) => (at === index ? value : count)),
                        )
                      }
                    />
                  </li>
                ))}
              </ul>
            </section>
            {rest.map((tile) => (
              <span className={tileStyle} key={tile} aria-hidden="true">
                <TileIcon tile={tile} weekday={phone.weekday} size="tile" />
                {phone.tiles[tile as keyof typeof phone.tiles]}
              </span>
            ))}
          </div>
          <p
            className="pointer-events-none absolute right-4.5 bottom-26 left-4.5 translate-y-1.5 rounded-2xl bg-phone-ink px-3.5 py-3 text-[14px] leading-[1.45] text-phone-text opacity-0 transition-[opacity,transform] duration-300 ease-settle data-shown:translate-y-0 data-shown:opacity-100"
            aria-live="polite"
            data-shown={say === "" ? undefined : ""}
          >
            {say}
          </p>
          <div
            className="absolute right-3.5 bottom-3.5 left-3.5 grid grid-cols-4 gap-3 rounded-[28px] bg-draw-paper/22 p-3"
            aria-hidden="true"
          >
            {dock.map((tile) => (
              <span className={tileStyle} key={tile}>
                <TileIcon tile={tile} weekday={phone.weekday} size="tile" />
              </span>
            ))}
            <span className={tileStyle} data-on={on("tastik")}>
              <span className="grid aspect-square w-full place-items-center overflow-hidden rounded-[14px]">
                <img src="/tastik-icon.png" alt="" width={56} height={56} className="size-full" />
              </span>
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
