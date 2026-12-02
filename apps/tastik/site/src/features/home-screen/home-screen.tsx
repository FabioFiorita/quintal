"use client";

import {
  NumberInput,
  NumberInputControl,
  NumberInputDecrement,
  NumberInputGroup,
  NumberInputIncrement,
} from "@ui-sdk/react/number-input";
import { Radio, RadioGroup } from "@ui-sdk/react/radio";
import { useState, type ReactNode } from "react";
import { appIds, type AppId, type Copy, type Locale } from "../../copy.ts";
import { fill } from "../../prices.ts";
import { TileIcon, type Tile } from "./icons.tsx";

const top: readonly Exclude<AppId, "tastik">[] = ["calendar", "reminders", "notes", "sheet"];
const rest: readonly Tile[] = ["maps", "weather", "music", "settings"];
const dock: readonly Tile[] = ["phone", "mail", "camera"];

function Mark({ size }: { size: number }) {
  return <img src="/tastik-icon.png" alt="" width={size} height={size} />;
}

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
      <div className="side">
        <RadioGroup
          className="map"
          aria-label={mapLabel}
          value={app}
          onValueChange={(value) => {
            if (value !== null) setApp(value as AppId);
          }}
        >
          {appIds.map((id) => (
            <Radio key={id} value={id} className="map-row" data-app={id}>
              <span className="mini" aria-hidden="true">
                {id === "tastik" ? (
                  <Mark size={34} />
                ) : (
                  <TileIcon tile={id} weekday={phone.weekday} />
                )}
              </span>
              <span className="app">{apps[id].name}</span>
              <span className="job">{apps[id].job}</span>
            </Radio>
          ))}
        </RadioGroup>
        {children}
      </div>

      <div className="phone" role="group" aria-label={phone.label}>
        <div className="screen" data-focus={focused ? "" : undefined}>
          <span className="clock" aria-hidden="true">
            {phone.clock}
          </span>
          <div className="grid">
            {top.map((id) => (
              <span className="tile" key={id} data-on={on(id)} aria-hidden="true">
                <TileIcon tile={id} weekday={phone.weekday} />
                {id === "reminders" ? <span className="badge">3</span> : null}
                {phone.tiles[id]}
              </span>
            ))}
            <section className="widget" data-on={on("tastik")} aria-label={phone.widget.name}>
              <header>
                <h3>{phone.widget.name}</h3>
                <span>{fill(phone.widget.count, { count: phone.widget.items.length })}</span>
              </header>
              <ul>
                {phone.widget.items.map((item, index) => (
                  <li key={item.name}>
                    <span className="widget-name">{item.name}</span>
                    <NumberInput
                      className="widget-step"
                      value={counts[index] ?? item.value}
                      min={0}
                      step={item.step}
                      locale={locale}
                      onValueChange={(value) =>
                        setCounts((current) =>
                          current.map((count, at) => (at === index ? (value ?? 0) : count)),
                        )
                      }
                    >
                      <NumberInputGroup className="widget-group">
                        <NumberInputDecrement
                          aria-label={fill(phone.widget.fewer, { name: item.name })}
                        >
                          −
                        </NumberInputDecrement>
                        <NumberInputControl className="widget-count" aria-label={item.name} />
                        <NumberInputIncrement
                          aria-label={fill(phone.widget.more, { name: item.name })}
                        >
                          +
                        </NumberInputIncrement>
                      </NumberInputGroup>
                    </NumberInput>
                  </li>
                ))}
              </ul>
            </section>
            {rest.map((tile) => (
              <span className="tile" key={tile} aria-hidden="true">
                <TileIcon tile={tile} weekday={phone.weekday} />
                {phone.tiles[tile as keyof typeof phone.tiles]}
              </span>
            ))}
          </div>
          <p className="say" aria-live="polite" data-shown={say === "" ? undefined : ""}>
            {say}
          </p>
          <div className="dock" aria-hidden="true">
            {dock.map((tile) => (
              <span className="tile" key={tile}>
                <TileIcon tile={tile} weekday={phone.weekday} />
              </span>
            ))}
            <span className="tile" data-on={on("tastik")}>
              <span className="icon">
                <Mark size={56} />
              </span>
            </span>
          </div>
        </div>
      </div>
    </>
  );
}
