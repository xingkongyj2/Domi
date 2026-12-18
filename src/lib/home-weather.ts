import { z } from "zod";

const CITY_KEY = "domi-home-weather-city";
const citySchema = z.object({
  id: z.number().int(),
  name: z.string().trim().min(1),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  admin1: z.string().optional(),
  country: z.string().optional(),
});

export type WeatherCity = z.infer<typeof citySchema>;

const forecastSchema = z.object({
  current: z.object({
    time: z.string(),
    temperature_2m: z.number(),
    weather_code: z.number().int(),
    is_day: z.number(),
  }),
  daily: z.object({
    time: z.array(z.iso.date()),
    weather_code: z.array(z.number().int().nullable()),
    temperature_2m_min: z.array(z.number().nullable()),
    temperature_2m_max: z.array(z.number().nullable()),
  }),
});

async function weatherJson(endpoint: string, params: Record<string, string>, signal: AbortSignal): Promise<unknown> {
  const url = new URL(endpoint);
  url.search = new URLSearchParams(params).toString();
  const response = await fetch(url, {
    credentials: "omit", referrerPolicy: "no-referrer",
    signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
  });
  if (!response.ok) throw new Error(response.statusText);
  return response.json();
}

export async function searchWeatherCities(name: string, language: string, signal: AbortSignal): Promise<WeatherCity[]> {
  const data = await weatherJson("https://geocoding-api.open-meteo.com/v1/search", { name, language, count: "4" }, signal);
  return z.object({ results: z.array(citySchema).optional() }).parse(data).results ?? [];
}

export async function loadHomeWeather(city: WeatherCity, signal: AbortSignal) {
  const data = await weatherJson("https://api.open-meteo.com/v1/forecast", {
    latitude: String(city.latitude),
    longitude: String(city.longitude),
    current: "temperature_2m,weather_code,is_day",
    daily: "weather_code,temperature_2m_min,temperature_2m_max",
    timezone: "auto",
    forecast_days: "7",
  }, signal);
  const { current, daily } = forecastSchema.parse(data);
  return {
    today: z.iso.date().parse(current.time.slice(0, 10)),
    current: { temperature: current.temperature_2m, code: current.weather_code, night: current.is_day === 0 },
    days: daily.time.flatMap((date, index) => {
      const code = daily.weather_code[index];
      const low = daily.temperature_2m_min[index];
      const high = daily.temperature_2m_max[index];
      return code == null || low == null || high == null ? [] : [{ date, code, low, high }];
    }),
  };
}

export type HomeWeather = Awaited<ReturnType<typeof loadHomeWeather>>;

export function readWeatherCity(): WeatherCity | null {
  try {
    return citySchema.parse(JSON.parse(localStorage.getItem(CITY_KEY) ?? "null"));
  } catch {
    return null;
  }
}

export function saveWeatherCity(city: WeatherCity) {
  try {
    localStorage.setItem(CITY_KEY, JSON.stringify(city));
  } catch {
    // Storage can be disabled in a browser profile.
  }
}
