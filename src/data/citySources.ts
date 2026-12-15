export interface CitySourceLink {
  label: string;
  url: string;
  kind: 'map' | 'wiki' | 'design' | 'data';
}

export interface CitySourceCatalog {
  citySlug: string;
  city: string;
  country: string;
  links: CitySourceLink[];
}

export const CITY_SOURCES: Record<string, CitySourceCatalog> = {
  moscow: {
    citySlug: 'moscow',
    city: 'Москва',
    country: 'Россия',
    links: [
      { label: 'Официальное API схемы метро 2026 (prodapp.mosmetro.ru)', url: 'https://prodapp.mosmetro.ru/api/schema/v1.0/', kind: 'data' },
      { label: 'Официальная схема v3 PDF (mosmetro.ru)', url: 'https://mosmetro.ru/static/etp-new/docs/metro/metro_map_ru_v3.pdf', kind: 'map' },
      { label: 'Официальная схема онлайн (transport.mos.ru)', url: 'https://transport.mos.ru/metro/map', kind: 'map' },
      { label: 'Московское метро — архив схем и история (metro.ru)', url: 'https://www.metro.ru', kind: 'design' },
      { label: 'Список станций метро (Википедия)', url: 'https://ru.wikipedia.org/wiki/%D0%A1%D0%BF%D0%B8%D1%81%D0%BE%D0%BA_%D1%81%D1%82%D0%B0%D0%BD%D1%86%D0%B8%D0%B9_%D0%9C%D0%BE%D1%81%D0%BA%D0%BE%D0%B2%D1%81%D0%BA%D0%BE%D0%B3%D0%BE_%D0%BC%D0%B5%D1%82%D1%80%D0%BE%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%B5%D0%BD%D0%B0', kind: 'wiki' },
      { label: 'Пассажиропоток станций (data.mos.ru #62743)', url: 'https://data.mos.ru/opendata/62743', kind: 'data' },
    ],
  },
  'saint-petersburg': {
    citySlug: 'saint-petersburg',
    city: 'Санкт-Петербург',
    country: 'Россия',
    links: [
      { label: 'Интерактивная схема с координатами (metro.spb.ru/map1)', url: 'https://metro.spb.ru/map1/route.html', kind: 'data' },
      { label: 'Официальная вагонная схема 2025/2026 (metro.spb.ru)', url: 'https://metro.spb.ru/uploads/metromap_12.2025.jpg', kind: 'map' },
      { label: 'Официальный сайт — раздел «Схема метро» (metro.spb.ru)', url: 'https://metro.spb.ru/map.html', kind: 'map' },
      { label: 'Список станций (Википедия)', url: 'https://ru.wikipedia.org/wiki/%D0%A1%D0%BF%D0%B8%D1%81%D0%BE%D0%BA_%D1%81%D1%82%D0%B0%D0%BD%D1%86%D0%B8%D0%B9_%D0%9F%D0%B5%D1%82%D0%B5%D1%80%D0%B1%D1%83%D1%80%D0%B3%D1%81%D0%BA%D0%BE%D0%B3%D0%BE_%D0%BC%D0%B5%D1%82%D1%80%D0%BE%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%B5%D0%BD%D0%B0', kind: 'wiki' },
      { label: 'Пассажиропоток станций (Википедия)', url: 'https://ru.wikipedia.org/wiki/%D0%9F%D0%B0%D1%81%D1%81%D0%B0%D0%B6%D0%B8%D1%80%D0%BE%D0%BF%D0%BE%D1%82%D0%BE%D0%BA_%D0%9F%D0%B5%D1%82%D0%B5%D1%80%D0%B1%D1%83%D1%80%D0%B3%D1%81%D0%BA%D0%BE%D0%B3%D0%BE_%D0%BC%D0%B5%D1%82%D1%80%D0%BE%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%B5%D0%BD%D0%B0', kind: 'data' },
    ],
  },
  novosibirsk: {
    citySlug: 'novosibirsk',
    city: 'Новосибирск',
    country: 'Россия',
    links: [
      { label: 'Официальная вагонная схема (nsk-metro.ru)', url: 'https://nsk-metro.ru/media/nsk_metro_map.jpg', kind: 'map' },
      { label: 'Официальная страница схемы (nsk-metro.ru/map)', url: 'https://nsk-metro.ru/map', kind: 'map' },
      { label: 'Список станций (Википедия)', url: 'https://ru.wikipedia.org/wiki/%D0%A1%D0%BF%D0%B8%D1%81%D0%BE%D0%BA_%D1%81%D1%82%D0%B0%D0%BD%D1%86%D0%B8%D0%B9_%D0%9D%D0%BE%D0%B2%D0%BE%D1%81%D0%B8%D0%B1%D0%B8%D1%80%D1%81%D0%BA%D0%BE%D0%B3%D0%BE_%D0%BC%D0%B5%D1%82%D1%80%D0%BE%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%B5%D0%BD%D0%B0', kind: 'wiki' },
    ],
  },
  yekaterinburg: {
    citySlug: 'yekaterinburg',
    city: 'Екатеринбург',
    country: 'Россия',
    links: [
      { label: 'Официальная схема линий (metro-ektb.ru)', url: 'https://metro-ektb.ru/uploadedFiles/images/SKhEMA_dlya_sayta_.jpg', kind: 'map' },
      { label: 'Раздел «Схема линий» (metro-ektb.ru)', url: 'https://metro-ektb.ru/shema_liniy/', kind: 'map' },
      { label: 'Екатеринбургский метрополитен (Википедия)', url: 'https://ru.wikipedia.org/wiki/%D0%95%D0%BA%D0%B0%D1%82%D0%B5%D1%80%D0%B8%D0%BD%D0%B1%D1%83%D1%80%D0%B3%D1%81%D0%BA%D0%B8%D0%B9_%D0%BC%D0%B5%D1%82%D1%80%D0%BE%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%B5%D0%BD', kind: 'wiki' },
    ],
  },
  'nizhny-novgorod': {
    citySlug: 'nizhny-novgorod',
    city: 'Нижний Новгород',
    country: 'Россия',
    links: [
      { label: 'Официальный сайт (metronn.ru)', url: 'https://metronn.ru/', kind: 'map' },
      { label: 'Классическая схема линий (Wikimedia Commons)', url: 'https://commons.wikimedia.org/wiki/File:Nizhny_Novgorod_Metro_map_ru.svg', kind: 'map' },
      { label: 'Список станций (Википедия)', url: 'https://ru.wikipedia.org/wiki/%D0%A1%D0%BF%D0%B8%D1%81%D0%BE%D0%BA_%D1%81%D1%82%D0%B0%D0%BD%D1%86%D0%B8%D0%B9_%D0%9D%D0%B8%D0%B6%D0%B5%D0%B3%D0%BE%D1%80%D0%BE%D0%B4%D1%81%D0%BA%D0%BE%D0%B3%D0%BE_%D0%BC%D0%B5%D1%82%D1%80%D0%BE%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%B5%D0%BD%D0%B0', kind: 'wiki' },
    ],
  },
  kazan: {
    citySlug: 'kazan',
    city: 'Казань',
    country: 'Россия',
    links: [
      { label: 'Официальная вагонная схема А3 (kazanmetro.ru)', url: 'https://kazanmetro.ru/wp-content/uploads/2023/08/%D1%81%D1%85%D0%B5%D0%BC%D0%B0-%D0%BC%D0%B5%D1%82%D1%80%D0%BE-%D0%B03-scaled.jpg', kind: 'map' },
      { label: 'Раздел «Схемы движения» (kazanmetro.ru)', url: 'https://kazanmetro.ru/shemy/', kind: 'map' },
      { label: 'Список станций (Википедия)', url: 'https://ru.wikipedia.org/wiki/%D0%A1%D0%BF%D0%B8%D1%81%D0%BE%D0%BA_%D1%81%D1%82%D0%B0%D0%BD%D1%86%D0%B8%D0%B9_%D0%9A%D0%B0%D0%B7%D0%B0%D0%BD%D1%81%D0%BA%D0%BE%D0%B3%D0%BE_%D0%BC%D0%B5%D1%82%D1%80%D0%BE%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%B5%D0%BD%D0%B0', kind: 'wiki' },
    ],
  },
  samara: {
    citySlug: 'samara',
    city: 'Самара',
    country: 'Россия',
    links: [
      { label: 'Официальная вагонная схема PDF (metrosamara.ru)', url: 'https://metrosamara.ru/files/shemy/shemy_metropoliten_15.pdf', kind: 'map' },
      { label: 'Раздел «Схемы» (metrosamara.ru)', url: 'https://metrosamara.ru/about/scheme/shemes/', kind: 'map' },
      { label: 'Список станций (Википедия)', url: 'https://ru.wikipedia.org/wiki/%D0%A1%D0%BF%D0%B8%D1%81%D0%BE%D0%BA_%D1%81%D1%82%D0%B0%D0%BD%D1%86%D0%B8%D0%B9_%D0%A1%D0%B0%D0%BC%D0%B0%D1%80%D1%81%D0%BA%D0%BE%D0%B3%D0%BE_%D0%BC%D0%B5%D1%82%D1%80%D0%BE%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%B5%D0%BD%D0%B0', kind: 'wiki' },
    ],
  },
  minsk: {
    citySlug: 'minsk',
    city: 'Минск',
    country: 'Беларусь',
    links: [
      { label: 'Официальный сайт (metropoliten.by)', url: 'https://metropoliten.by/', kind: 'map' },
      { label: 'Список станций (Википедия)', url: 'https://ru.wikipedia.org/wiki/%D0%A1%D0%BF%D0%B8%D1%81%D0%BE%D0%BA_%D1%81%D1%82%D0%B0%D0%BD%D1%86%D0%B8%D0%B9_%D0%9C%D0%B8%D0%BD%D1%81%D0%BA%D0%BE%D0%B3%D0%BE_%D0%BC%D0%B5%D1%82%D1%80%D0%BE%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%B5%D0%BD%D0%B0', kind: 'wiki' },
    ],
  },
  yerevan: {
    citySlug: 'yerevan',
    city: 'Ереван',
    country: 'Армения',
    links: [
      { label: 'Официальный сайт (yer-metro.am)', url: 'https://www.yer-metro.am/', kind: 'map' },
      { label: 'Ереванский метрополитен (Википедия)', url: 'https://ru.wikipedia.org/wiki/%D0%95%D1%80%D0%B5%D0%B2%D0%B0%D0%BD%D1%81%D0%BA%D0%B8%D0%B9_%D0%BC%D0%B5%D1%82%D1%80%D0%BE%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%B5%D0%BD', kind: 'wiki' },
    ],
  },
  tbilisi: {
    citySlug: 'tbilisi',
    city: 'Тбилиси',
    country: 'Грузия',
    links: [
      { label: 'Tbilisi Transport Company (ttc.com.ge)', url: 'https://ttc.com.ge/', kind: 'map' },
      { label: 'Тбилисский метрополитен (Википедия)', url: 'https://ru.wikipedia.org/wiki/%D0%A2%D0%B1%D0%B8%D0%BB%D0%B8%D1%81%D1%81%D0%BA%D0%B8%D0%B9_%D0%BC%D0%B5%D1%82%D1%80%D0%BE%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%B5%D0%BD', kind: 'wiki' },
    ],
  },
  baku: {
    citySlug: 'baku',
    city: 'Баку',
    country: 'Азербайджан',
    links: [
      { label: 'Официальный сайт (metro.gov.az)', url: 'https://metro.gov.az/', kind: 'map' },
      { label: 'Бакинский метрополитен (Википедия)', url: 'https://ru.wikipedia.org/wiki/%D0%91%D0%B0%D0%BA%D0%B8%D0%BD%D1%81%D0%BA%D0%B8%D0%B9_%D0%BC%D0%B5%D1%82%D1%80%D0%BE%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%B5%D0%BD', kind: 'wiki' },
    ],
  },
  tashkent: {
    citySlug: 'tashkent',
    city: 'Ташкент',
    country: 'Узбекистан',
    links: [
      { label: 'Официальный сайт (tasmetro.uz)', url: 'https://tasmetro.uz/', kind: 'map' },
      { label: 'Ташкентский метрополитен (Википедия)', url: 'https://ru.wikipedia.org/wiki/%D0%A2%D0%B0%D1%88%D0%BA%D0%B5%D0%BD%D1%82%D1%81%D0%BA%D0%B8%D0%B9_%D0%BC%D0%B5%D1%82%D1%80%D0%BE%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%B5%D0%BD', kind: 'wiki' },
    ],
  },
  almaty: {
    citySlug: 'almaty',
    city: 'Алматы',
    country: 'Казахстан',
    links: [
      { label: 'Официальный сайт (metroalmaty.kz)', url: 'https://metroalmaty.kz/', kind: 'map' },
      { label: 'Алматинский метрополитен (Википедия)', url: 'https://ru.wikipedia.org/wiki/%D0%90%D0%BB%D0%BC%D0%B0%D1%82%D0%B8%D0%BD%D1%81%D0%BA%D0%B8%D0%B9_%D0%BC%D0%B5%D1%82%D1%80%D0%BE%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%B5%D0%BD', kind: 'wiki' },
    ],
  },
  london: {
    citySlug: 'london',
    city: 'Лондон',
    country: 'Великобритания',
    links: [
      { label: 'Official Tube Map (TfL)', url: 'https://tfl.gov.uk/maps/track/tube', kind: 'map' },
      { label: 'List of London Underground stations (Wiki)', url: 'https://en.wikipedia.org/wiki/List_of_London_Underground_stations', kind: 'wiki' },
      { label: 'TfL Design Standards & Open Data', url: 'https://api.tfl.gov.uk/', kind: 'data' },
    ],
  },
  paris: {
    citySlug: 'paris',
    city: 'Париж',
    country: 'Франция',
    links: [
      { label: 'Official RATP Metro Map (ratp.fr)', url: 'https://www.ratp.fr/plan-metro', kind: 'map' },
      { label: 'Liste des stations du métro de Paris (Wiki)', url: 'https://fr.wikipedia.org/wiki/Liste_des_stations_du_m%C3%A9tro_de_Paris', kind: 'wiki' },
      { label: 'RATP Open Data (data.ratp.fr)', url: 'https://data.ratp.fr/', kind: 'data' },
    ],
  },
  berlin: {
    citySlug: 'berlin',
    city: 'Берлин',
    country: 'Германия',
    links: [
      { label: 'Official BVG Maps (bvg.de)', url: 'https://www.bvg.de/en/connections/network-maps-and-routes', kind: 'map' },
      { label: 'Berlin U-Bahn (Wikipedia)', url: 'https://en.wikipedia.org/wiki/Berlin_U-Bahn', kind: 'wiki' },
    ],
  },
  madrid: {
    citySlug: 'madrid',
    city: 'Мадрид',
    country: 'Испания',
    links: [
      { label: 'Official Map (metromadrid.es)', url: 'https://www.metromadrid.es/en/travel-in-the-metro/metro-de-madrid-maps', kind: 'map' },
      { label: 'Madrid Metro (Wikipedia)', url: 'https://en.wikipedia.org/wiki/Madrid_Metro', kind: 'wiki' },
    ],
  },
  'new-york': {
    citySlug: 'new-york',
    city: 'Нью-Йорк',
    country: 'США',
    links: [
      { label: 'Official MTA Subway Map (mta.info)', url: 'https://new.mta.info/maps', kind: 'map' },
      { label: 'List of NYC Subway stations (Wiki)', url: 'https://en.wikipedia.org/wiki/List_of_New_York_City_Subway_stations', kind: 'wiki' },
      { label: 'MTA Open Data (data.ny.gov)', url: 'https://data.ny.gov/', kind: 'data' },
    ],
  },
  tokyo: {
    citySlug: 'tokyo',
    city: 'Токио',
    country: 'Япония',
    links: [
      { label: 'Tokyo Metro Route Map (tokyometro.jp)', url: 'https://www.tokyometro.jp/en/subwaymap/', kind: 'map' },
      { label: 'List of Tokyo Metro stations (Wiki)', url: 'https://en.wikipedia.org/wiki/List_of_Tokyo_Metro_stations', kind: 'wiki' },
      { label: 'List of Toei Subway stations (Wiki)', url: 'https://en.wikipedia.org/wiki/List_of_Toei_Subway_stations', kind: 'wiki' },
    ],
  },
  seoul: {
    citySlug: 'seoul',
    city: 'Сеул',
    country: 'Южная Корея',
    links: [
      { label: 'Seoul Metro Official (seoulmetro.co.kr)', url: 'http://www.seoulmetro.co.kr/en/cyberStation.do', kind: 'map' },
      { label: 'Seoul Metropolitan Subway (Wiki)', url: 'https://en.wikipedia.org/wiki/Seoul_Metropolitan_Subway', kind: 'wiki' },
      { label: 'Seoul Open Data Plaza', url: 'https://data.seoul.go.kr/', kind: 'data' },
    ],
  },
};

export function getCitySources(sourcePresetId?: string, city?: string): CitySourceCatalog | undefined {
  if (sourcePresetId) {
    if (sourcePresetId.startsWith('moscow')) return CITY_SOURCES.moscow;
    if (sourcePresetId === 'spb') return CITY_SOURCES['saint-petersburg'];
    if (CITY_SOURCES[sourcePresetId]) return CITY_SOURCES[sourcePresetId];
  }
  if (city) {
    const low = city.toLowerCase();
    for (const entry of Object.values(CITY_SOURCES)) {
      if (low.includes(entry.city.toLowerCase()) || low.includes(entry.citySlug)) {
        return entry;
      }
    }
  }
  return undefined;
}
