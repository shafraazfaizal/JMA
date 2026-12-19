// Cities for prayer times (city-centre coordinates). Times shift by roughly
// 1 minute per ~15 km east–west, so a city centre is accurate enough for
// azan times across that city.

export interface PrayerCity {
    id: string;
    name: string;
    lat: number;
    lng: number;
}

export const PRAYER_CITIES: PrayerCity[] = [
    { id: "birmingham", name: "Birmingham", lat: 52.4862, lng: -1.8904 },
    { id: "bradford", name: "Bradford", lat: 53.7950, lng: -1.7594 },
    { id: "bristol", name: "Bristol", lat: 51.4545, lng: -2.5879 },
    { id: "coventry", name: "Coventry", lat: 52.4068, lng: -1.5197 },
    { id: "derby", name: "Derby", lat: 52.9225, lng: -1.4746 },
    { id: "harrow", name: "Harrow", lat: 51.5806, lng: -0.3420 },
    { id: "leeds", name: "Leeds", lat: 53.8008, lng: -1.5491 },
    { id: "leicester", name: "Leicester", lat: 52.6369, lng: -1.1398 },
    { id: "liverpool", name: "Liverpool", lat: 53.4084, lng: -2.9916 },
    { id: "london", name: "London", lat: 51.5072, lng: -0.1276 },
    { id: "luton", name: "Luton", lat: 51.8787, lng: -0.4200 },
    { id: "manchester", name: "Manchester", lat: 53.4808, lng: -2.2426 },
    { id: "newcastle", name: "Newcastle", lat: 54.9783, lng: -1.6178 },
    { id: "nottingham", name: "Nottingham", lat: 52.9548, lng: -1.1581 },
    { id: "sheffield", name: "Sheffield", lat: 53.3811, lng: -1.4701 },
];

export const DEFAULT_CITY_ID = "london";

export function getCity(id: string | null | undefined): PrayerCity {
    return PRAYER_CITIES.find((c) => c.id === id) ?? PRAYER_CITIES.find((c) => c.id === DEFAULT_CITY_ID)!;
}
