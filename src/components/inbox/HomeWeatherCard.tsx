import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudRain, CloudSnow, CloudSun, MapPin, Moon, Search, Sun, X } from "lucide-react";
import { openExternalLink } from "@/lib/app-links";
import { cn } from "@/lib/cn";
import { loadHomeWeather, readWeatherCity, saveWeatherCity, searchWeatherCities, type HomeWeather, type WeatherCity } from "@/lib/home-weather";
import { intlLocale, t } from "@/lib/i18n";
import { HOME_CARD, HOME_CARD_INTERACTIVE, HOME_CARD_TITLE, homeCardDelay, onHomeCardSpotlight } from "./home-card";
import { sampleHomeWeather, sampleWeatherCity } from "./home-sample-data";

const WEATHER = {
  clear: { Icon: Sun, key: "home.weather.clear" },
  night: { Icon: Moon, key: "home.weather.night" },
  partlyCloudy: { Icon: CloudSun, key: "home.weather.partlyCloudy" },
  cloudy: { Icon: Cloud, key: "home.weather.cloudy" },
  fog: { Icon: CloudFog, key: "home.weather.fog" },
  drizzle: { Icon: CloudDrizzle, key: "home.weather.drizzle" },
  rain: { Icon: CloudRain, key: "home.weather.rain" },
  snow: { Icon: CloudSnow, key: "home.weather.snow" },
  storm: { Icon: CloudLightning, key: "home.weather.storm" },
} as const;

type WeatherTone = keyof typeof WEATHER;

const RAIN_DROPS = [
  { left: 10, height: 18, dur: "1.15s", delay: "-0.2s" },
  { left: 22, height: 24, dur: "1.35s", delay: "-0.7s" },
  { left: 34, height: 16, dur: "1.05s", delay: "-0.4s" },
  { left: 48, height: 26, dur: "1.42s", delay: "-1.0s" },
  { left: 61, height: 20, dur: "1.2s", delay: "-0.55s" },
  { left: 73, height: 24, dur: "1.3s", delay: "-0.9s" },
  { left: 84, height: 18, dur: "1.1s", delay: "-0.3s" },
  { left: 93, height: 22, dur: "1.38s", delay: "-0.8s" },
] as const;

const SNOW_FLAKES = [
  { left: 12, size: 4, dur: "3.8s", delay: "-0.6s" },
  { left: 26, size: 5, dur: "4.6s", delay: "-2.1s" },
  { left: 42, size: 3, dur: "3.4s", delay: "-1.2s" },
  { left: 58, size: 5, dur: "4.9s", delay: "-2.9s" },
  { left: 72, size: 4, dur: "4.1s", delay: "-0.9s" },
  { left: 86, size: 3, dur: "3.7s", delay: "-1.8s" },
] as const;

const NIGHT_STARS = [
  { left: 20, top: 24, size: 2.5, delay: "0s" },
  { left: 44, top: 18, size: 2, delay: "-0.9s" },
  { left: 64, top: 30, size: 3, delay: "-1.7s" },
  { left: 78, top: 16, size: 2.5, delay: "-0.5s" },
  { left: 88, top: 38, size: 2, delay: "-2.2s" },
  { left: 54, top: 44, size: 2, delay: "-1.3s" },
] as const;

function condition(code: number, night: boolean): WeatherTone {
  if (code === 0) return night ? "night" : "clear";
  if (code <= 2) return night ? "cloudy" : "partlyCloudy";
  if (code === 45 || code === 48) return "fog";
  if (code >= 95) return "storm";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 61) return "rain";
  if (code >= 51) return "drizzle";
  return "cloudy";
}

function WeatherAtmosphere({ tone, Icon }: { tone: WeatherTone; Icon: typeof Sun }) {
  return (
    <div aria-hidden="true" className="home-weather-art pointer-events-none absolute inset-y-0 end-0 -z-10 w-1/2 overflow-hidden">
      {(tone === "clear" || tone === "partlyCloudy") && (
        <>
          <span className="home-weather-sun-orb absolute -end-10 -top-10 size-44 rounded-full" />
          <Icon className="absolute -end-3 top-6 opacity-20" size={96} />
        </>
      )}
      {(tone === "cloudy" || tone === "fog") && (
        <>
          <Icon className="home-weather-cloud-drift absolute -end-2 top-6 opacity-20" size={108} />
          <Cloud className="home-weather-cloud-drift absolute bottom-3 end-14 opacity-10" size={64} />
        </>
      )}
      {(tone === "drizzle" || tone === "rain" || tone === "storm") && (
        <>
          {RAIN_DROPS.map((drop) => (
            <span
              key={drop.left}
              className="home-weather-raindrop"
              style={{
                insetInlineStart: `${drop.left}%`,
                height: `${drop.height}px`,
                "--drop-dur": drop.dur,
                "--drop-delay": drop.delay,
              } as CSSProperties}
            />
          ))}
          <Icon className="absolute -end-2 bottom-2 opacity-15" size={92} />
        </>
      )}
      {tone === "snow" && (
        <>
          {SNOW_FLAKES.map((flake) => (
            <span
              key={flake.left}
              className="home-weather-snowflake"
              style={{
                insetInlineStart: `${flake.left}%`,
                width: `${flake.size}px`,
                height: `${flake.size}px`,
                "--flake-dur": flake.dur,
                "--flake-delay": flake.delay,
              } as CSSProperties}
            />
          ))}
          <Icon className="absolute -end-2 bottom-2 opacity-15" size={92} />
        </>
      )}
      {tone === "night" && (
        <>
          {NIGHT_STARS.map((star) => (
            <span
              key={`${star.left}-${star.top}`}
              className="home-weather-star"
              style={{
                insetInlineStart: `${star.left}%`,
                top: `${star.top}%`,
                width: `${star.size}px`,
                height: `${star.size}px`,
                "--star-delay": star.delay,
              } as CSSProperties}
            />
          ))}
          <Moon className="absolute end-5 top-8 opacity-25" size={54} />
        </>
      )}
    </div>
  );
}

function CityPicker({ canClose, onSelect, onClose }: { canClose: boolean; onSelect: (city: WeatherCity) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<{ query: string }>();
  const [result, setResult] = useState<WeatherCity[] | "error">();
  useEffect(() => {
    if (!search) return;
    const controller = new AbortController();
    void searchWeatherCities(search.query, intlLocale().split("-")[0]!, controller.signal).then(
      (matches) => { if (!controller.signal.aborted) setResult(matches); },
      () => { if (!controller.signal.aborted) setResult("error"); },
    );
    return () => controller.abort();
  }, [search]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (query.trim().length < 2) return;
    setResult(undefined);
    setSearch({ query: query.trim() });
  }

  return (
    <div>
      <form onSubmit={submit} className="flex items-center gap-2">
        <input
          type="search"
          dir="auto"
          value={query}
          minLength={2}
          maxLength={80}
          required
          onChange={(event) => { setQuery(event.target.value); setSearch(undefined); setResult(undefined); }}
          aria-label={t("home.weather.city")}
          placeholder={t("home.weather.city")}
          className="bg-inset text-ink ring-1 ring-inset ring-ink/10 placeholder:text-ink-tertiary h-8 min-w-0 flex-1 rounded-lg px-2.5 text-[13px] focus-visible:outline-2 focus-visible:outline-focus"
        />
        <button
          type="submit"
          aria-label={t("inbox.search")}
          title={t("inbox.search")}
          className="ui-icon-button size-8 shrink-0 rounded-full text-current"
        >
          <Search size={16} aria-hidden="true" />
        </button>
        {canClose && (
          <button
            type="button"
            aria-label={t("common.close")}
            title={t("common.close")}
            onClick={onClose}
            className="ui-icon-button size-8 shrink-0 rounded-full text-current"
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </form>
      {search && !Array.isArray(result) && (
        <p role="status" className="text-ink-secondary mt-2 text-[12px]">
          {t(result === "error" ? "home.weather.searchError" : "home.weather.searching")}
        </p>
      )}
      {result?.length === 0 && (
        <p role="status" className="text-ink-secondary mt-2 text-[12px]">{t("home.weather.noCities")}</p>
      )}
      {Array.isArray(result) && result.length > 0 && (
        <ul className="mt-1.5 space-y-0.5">
          {result.map((match) => {
            const name = [...new Set([match.name, match.admin1, match.country].filter(Boolean))].join(" · ");
            return (
              <li key={match.id}>
                <button
                  type="button"
                  title={name}
                  onClick={() => onSelect(match)}
                  className="block min-h-8 w-full truncate rounded-md px-2 text-start text-[13px] text-current hover:bg-ink/[0.08] focus-visible:outline-2 focus-visible:outline-focus"
                >
                  {name}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function HomeWeatherCard({ now, sampleEnabled = false }: { now: number; sampleEnabled?: boolean }) {
  const [city, setCity] = useState(readWeatherCity);
  const [editing, setEditing] = useState(false);
  const [date, setDate] = useState("");
  const [retry, setRetry] = useState(0);
  const [forecast, setForecast] = useState<{ city: WeatherCity; weather?: HomeWeather; failed?: true }>();
  const refresh = Math.floor(now / (15 * 60_000));
  useEffect(() => {
    if (!city) return;
    const controller = new AbortController();
    void loadHomeWeather(city, controller.signal).then(
      (weather) => { if (!controller.signal.aborted) setForecast({ city, weather }); },
      () => { if (!controller.signal.aborted) setForecast({ city, failed: true }); },
    );
    return () => controller.abort();
  }, [city, refresh, retry]);

  const usingSample = !city && sampleEnabled;
  const activeCity = city ?? (usingSample ? sampleWeatherCity() : null);
  const sampleForecast = useMemo(() => (usingSample ? sampleHomeWeather(now) : undefined), [usingSample, now]);
  const showing = forecast?.city === city ? forecast : undefined;
  const weather = usingSample ? sampleForecast : showing?.weather;
  const selectedDay = weather?.days.find((day) => day.date === date);
  const today = !selectedDay || selectedDay.date === weather?.today;
  const day = today ? weather?.days.find((one) => one.date === weather.today) : selectedDay;
  const code = today ? weather?.current.code : day?.code;
  const tone: WeatherTone = code === undefined ? "cloudy" : condition(code, today && Boolean(weather?.current.night));
  const { Icon, key } = WEATHER[tone];
  const selectingCity = !activeCity || editing;
  const temperature = (value: number) => Math.round(value).toLocaleString(intlLocale());
  const displayDate = new Date(date && selectedDay ? `${date}T12:00:00` : now);

  return (
    <section
      aria-labelledby="home-weather-title"
      data-home-weather={weather ? tone : ""}
      data-home-sample={usingSample ? "true" : undefined}
      style={homeCardDelay(65)}
      onPointerMove={onHomeCardSpotlight}
      className={cn(
        HOME_CARD,
        HOME_CARD_INTERACTIVE,
        "flex min-h-[214px] flex-col justify-between gap-4 @lg:col-span-6 @3xl:col-span-4",
      )}
    >
      {!editing && weather && <WeatherAtmosphere tone={tone} Icon={Icon} />}

      <div className="relative z-10 flex min-w-0 flex-wrap items-center justify-between gap-2">
        {selectingCity ? (
          <h2 id="home-weather-title" className={HOME_CARD_TITLE}>
            {t("home.weather")}
          </h2>
        ) : (
          <div className="flex min-w-0 items-center gap-1.5">
            <h2 id="home-weather-title" className="sr-only">{t("home.weather")}</h2>
            <button
              type="button"
              onClick={() => setEditing(true)}
              title={t("home.weather.changeCity")}
              aria-label={t("home.weather.changeCity")}
              className="inline-flex min-h-7 max-w-full cursor-pointer items-center gap-1.5 rounded-full text-start text-[13px] font-medium text-current transition-opacity duration-[120ms] hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus motion-reduce:transition-none"
            >
              <MapPin size={14} aria-hidden="true" className="shrink-0" />
              <span className="truncate" dir="auto">{activeCity.name}</span>
            </button>
            {usingSample && (
              <span className="bg-ink/[0.05] text-ink-secondary rounded-full px-1.5 py-px text-[10.5px] font-medium">
                {t("home.sample.badge")}
              </span>
            )}
          </div>
        )}

        {weather && weather.days.length > 0 && !selectingCity ? (
          <input
            type="date"
            aria-label={t("home.weather.date")}
            value={selectedDay?.date ?? weather.today}
            min={weather.today}
            max={weather.days.at(-1)?.date}
            onChange={(event) => setDate(event.target.value)}
            className="bg-ink/[0.05] text-ink-secondary h-7 max-w-full min-w-0 cursor-pointer rounded-full ps-2.5 pe-2 text-[12px] font-medium tabular-nums focus-visible:outline-2 focus-visible:outline-focus"
          />
        ) : (
          <time className="text-ink-secondary text-[12px]">
            {displayDate.toLocaleDateString(intlLocale(), { month: "short", day: "numeric" })}
          </time>
        )}
      </div>

      {selectingCity ? (
        <div className="relative z-10 mt-auto">
          <CityPicker
            canClose={Boolean(activeCity)}
            onClose={() => setEditing(false)}
            onSelect={(selected) => {
              saveWeatherCity(selected);
              setCity(selected);
              setDate("");
              setEditing(false);
            }}
          />
        </div>
      ) : (
        <div className="relative z-10 mt-auto flex flex-col gap-1.5">
          {weather ? (
            <>
              <div className="flex items-baseline gap-2.5">
                {today && (
                  <p className="text-[42px] font-semibold leading-none tracking-[-0.03em] tabular-nums">
                    {temperature(weather.current.temperature)}°
                  </p>
                )}
                <p className={cn("font-medium", today ? "text-[16px]" : "text-[24px] tracking-[-0.02em]")}>
                  {t(key)}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                {day && (
                  <p className="text-ink-secondary text-[12.5px] tabular-nums">
                    {t("home.weather.range", { low: temperature(day.low), high: temperature(day.high) })}
                  </p>
                )}
                {!usingSample && (
                  <a
                    href="https://open-meteo.com/"
                    onClick={(event) => {
                      event.preventDefault();
                      void openExternalLink(event.currentTarget.href).catch(() => undefined);
                    }}
                    target="_blank"
                    rel="noreferrer"
                    className="text-ink-secondary rounded-sm text-[11px] leading-4 opacity-70 underline-offset-4 transition-opacity hover:opacity-100 hover:underline focus-visible:outline-2 focus-visible:outline-focus motion-reduce:transition-none"
                  >
                    Open-Meteo
                  </a>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p role="status" className="text-ink-secondary text-[13px]">
                {t(showing?.failed ? "home.weather.error" : "home.weather.loading")}
              </p>
              {showing?.failed && (
                <button
                  type="button"
                  className="inline-flex min-h-8 items-center rounded-md text-[13px] font-medium text-current underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  onClick={() => { setForecast(undefined); setRetry(retry + 1); }}
                >
                  {t("home.weather.retry")}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
