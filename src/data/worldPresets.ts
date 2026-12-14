import {
  BadgeStyle,
  LabelPosition,
  LineType,
  MetroLine,
  MetroMapData,
  MetroStation,
  TransferHub,
} from '../types/metro';

interface GeoStop {
  name: string;
  nameEn: string;
  lat: number;
  lng: number;
  labelAngle?: number;
  badges?: ('airport' | 'rail')[];
}

interface GeoLineSpec {
  code: string;
  name: string;
  nameEn: string;
  color: string;
  textColor?: string;
  lineType?: LineType;
  badgeStyle?: BadgeStyle;
  isLoop?: boolean;
  loopShape?: 'circle' | 'octolinear';
  defaultAngle?: number;
  stops: GeoStop[];
}

interface GeoCitySpec {
  id: string;
  title: string;
  subtitle: string;
  city: string;
  themeId: string;
  referenceImage: string;
  canvasWidth: number;
  canvasHeight: number;
  padding?: number;
  lines: GeoLineSpec[];
  transfers: Array<Array<[lineCode: string, stationName: string]>>;
  riverGeo?: Array<{ name: string; points: Array<[number, number]> }>;
}

/**
 * Build a MetroMapData preset from real geographic (lat, lng) station coordinates,
 * preserving exact `geo: { lat, lng }` on every station while projecting cleanly onto the grid.
 */
function buildGeoCityPreset(spec: GeoCitySpec): MetroMapData {
  const GRID = 20;
  const pad = spec.padding ?? 140;

  // Gather bounding box in equirectangular-corrected coords
  const allCoords: Array<{ lat: number; lng: number }> = [];
  for (const line of spec.lines) {
    for (const s of line.stops) allCoords.push({ lat: s.lat, lng: s.lng });
  }
  const avgLat = allCoords.reduce((acc, c) => acc + c.lat, 0) / Math.max(1, allCoords.length);
  const cosLat = Math.cos((avgLat * Math.PI) / 180);

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const c of allCoords) {
    const px = c.lng * cosLat;
    const py = -c.lat;
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }

  const spanX = Math.max(0.001, maxX - minX);
  const spanY = Math.max(0.001, maxY - minY);
  const usableW = spec.canvasWidth - pad * 2;
  const usableH = spec.canvasHeight - pad * 2;
  const scale = Math.min(usableW / spanX, usableH / spanY);
  const offsetX = (spec.canvasWidth - spanX * scale) / 2;
  const offsetY = (spec.canvasHeight - spanY * scale) / 2;

  const project = (lat: number, lng: number) => ({
    x: Math.round((offsetX + (lng * cosLat - minX) * scale) / GRID) * GRID,
    y: Math.round((offsetY + (-lat - minY) * scale) / GRID) * GRID,
  });

  const stations: Record<string, MetroStation> = {};
  const lines: MetroLine[] = [];
  const lookup: Record<string, string> = {};

  for (const lineSpec of spec.lines) {
    const stationIds: string[] = [];
    lineSpec.stops.forEach((stop, idx) => {
      const { x, y } = project(stop.lat, stop.lng);
      const id = `${spec.id}-${lineSpec.code}-${idx}`;
      const isTerm = !lineSpec.isLoop && (idx === 0 || idx === lineSpec.stops.length - 1);
      const angle = stop.labelAngle ?? lineSpec.defaultAngle ?? 0;

      stations[id] = {
        id,
        name: stop.name,
        nameEn: stop.nameEn,
        x,
        y,
        geo: { lat: stop.lat, lng: stop.lng },
        labelPosition: 'right' as LabelPosition,
        labelAngle: angle,
        status: 'active',
        isTerminal: isTerm,
        badges: stop.badges,
      };
      lookup[`${lineSpec.code}:${stop.name}`] = id;
      stationIds.push(id);
    });

    lines.push({
      id: `${spec.id}-line-${lineSpec.code}`,
      code: lineSpec.code,
      name: lineSpec.name,
      nameEn: lineSpec.nameEn,
      color: lineSpec.color,
      textColor: lineSpec.textColor ?? '#FFFFFF',
      lineType: lineSpec.lineType ?? 'metro',
      badgeStyle: lineSpec.badgeStyle ?? 'circle',
      status: 'active',
      isLoop: lineSpec.isLoop,
      loopShape: lineSpec.loopShape,
      visible: true,
      stationIds,
    });
  }

  const transfers: TransferHub[] = [];
  spec.transfers.forEach((group, idx) => {
    const ids = group
      .map(([code, name]) => lookup[`${code}:${name}`])
      .filter((id): id is string => Boolean(id));
    if (ids.length >= 2) {
      transfers.push({ id: `${spec.id}-tr-${idx}`, stationIds: ids, type: 'direct' });
    }
  });

  const rivers = (spec.riverGeo || []).map((r, idx) => ({
    id: `${spec.id}-river-${idx}`,
    name: r.name,
    points: r.points.map(([lat, lng]) => project(lat, lng)),
  }));

  return {
    id: spec.id,
    title: spec.title,
    subtitle: spec.subtitle,
    city: spec.city,
    themeId: spec.themeId,
    referenceImage: spec.referenceImage,
    gridSize: GRID,
    canvasWidth: spec.canvasWidth,
    canvasHeight: spec.canvasHeight,
    stations,
    lines,
    transfers,
    rivers,
    settings: {
      showGrid: true,
      showRiver: rivers.length > 0,
      showLegend: true,
      showBilingual: true,
      showLineBadges: true,
      snapToGrid: true,
      lineWidthScale: 1,
      cornerRadiusScale: 1,
      showReferenceOverlay: false,
      referenceOpacity: 0.3,
    },
  };
}

// =====================================================================
// 1. САНКТ-ПЕТЕРБУРГ (5 линий, реальные геокоординаты)
// =====================================================================
export function createSpbPreset(): MetroMapData {
  return buildGeoCityPreset({
    id: 'spb-metro',
    title: 'Петербургский метрополитен',
    subtitle: 'Saint Petersburg Metro — 5 линий (геокоординаты)',
    city: 'Санкт-Петербург',
    themeId: 'moscow-2026',
    referenceImage: '/references/spb-ref.png',
    canvasWidth: 1680,
    canvasHeight: 1520,
    padding: 130,
    lines: [
      {
        code: '1',
        name: 'Кировско-Выборгская',
        nameEn: 'Kirovsko-Vyborgskaya',
        color: '#D6083B',
        defaultAngle: 0,
        stops: [
          { name: 'Девяткино', nameEn: 'Devyatkino', lat: 60.0503, lng: 30.4425, badges: ['rail'] },
          { name: 'Гражданский проспект', nameEn: 'Grazhdansky Prospekt', lat: 60.0350, lng: 30.4183 },
          { name: 'Академическая', nameEn: 'Akademicheskaya', lat: 60.0128, lng: 30.3961 },
          { name: 'Политехническая', nameEn: 'Politekhnicheskaya', lat: 60.0089, lng: 30.3708 },
          { name: 'Площадь Мужества', nameEn: 'Ploshchad Muzhestva', lat: 59.9997, lng: 30.3661 },
          { name: 'Лесная', nameEn: 'Lesnaya', lat: 59.9849, lng: 30.3442 },
          { name: 'Выборгская', nameEn: 'Vyborgskaya', lat: 59.9709, lng: 30.3474 },
          { name: 'Площадь Ленина', nameEn: 'Ploshchad Lenina', lat: 59.9556, lng: 30.3561, badges: ['rail'] },
          { name: 'Чернышевская', nameEn: 'Chernyshevskaya', lat: 59.9445, lng: 30.3599 },
          { name: 'Площадь Восстания', nameEn: 'Ploshchad Vosstaniya', lat: 59.9303, lng: 30.3614, badges: ['rail'] },
          { name: 'Владимирская', nameEn: 'Vladimirskaya', lat: 59.9276, lng: 30.3478 },
          { name: 'Пушкинская', nameEn: 'Pushkinskaya', lat: 59.9206, lng: 30.3297, badges: ['rail'] },
          { name: 'Технологический институт', nameEn: 'Tekhnologichesky Institut', lat: 59.9165, lng: 30.3185 },
          { name: 'Балтийская', nameEn: 'Baltiyskaya', lat: 59.9072, lng: 30.2995, badges: ['rail'] },
          { name: 'Нарвская', nameEn: 'Narvskaya', lat: 59.9012, lng: 30.2749 },
          { name: 'Кировский завод', nameEn: 'Kirovsky Zavod', lat: 59.8797, lng: 30.2619 },
          { name: 'Автово', nameEn: 'Avtovo', lat: 59.8673, lng: 30.2614 },
          { name: 'Ленинский проспект', nameEn: 'Leninsky Prospekt', lat: 59.8518, lng: 30.2683 },
          { name: 'Проспект Ветеранов', nameEn: 'Prospekt Veteranov', lat: 59.8421, lng: 30.2506 },
        ],
      },
      {
        code: '2',
        name: 'Московско-Петроградская',
        nameEn: 'Moskovsko-Petrogradskaya',
        color: '#0078C9',
        defaultAngle: 180,
        stops: [
          { name: 'Парнас', nameEn: 'Parnas', lat: 60.0669, lng: 30.3339 },
          { name: 'Проспект Просвещения', nameEn: 'Prospekt Prosveshcheniya', lat: 60.0515, lng: 30.3325 },
          { name: 'Озерки', nameEn: 'Ozerki', lat: 60.0371, lng: 30.3215 },
          { name: 'Удельная', nameEn: 'Udelnaya', lat: 60.0167, lng: 30.3156 },
          { name: 'Пионерская', nameEn: 'Pionerskaya', lat: 60.0025, lng: 30.2967 },
          { name: 'Чёрная речка', nameEn: 'Chyornaya Rechka', lat: 59.9855, lng: 30.3008 },
          { name: 'Петроградская', nameEn: 'Petrogradskaya', lat: 59.9664, lng: 30.3114 },
          { name: 'Горьковская', nameEn: 'Gorkovskaya', lat: 59.9561, lng: 30.3189 },
          { name: 'Невский проспект', nameEn: 'Nevsky Prospekt', lat: 59.9354, lng: 30.3270 },
          { name: 'Сенная площадь', nameEn: 'Sennaya Ploshchad', lat: 59.9271, lng: 30.3203 },
          { name: 'Технологический институт', nameEn: 'Tekhnologichesky Institut', lat: 59.9165, lng: 30.3185 },
          { name: 'Фрунзенская', nameEn: 'Frunzenskaya', lat: 59.9063, lng: 30.3175 },
          { name: 'Московские ворота', nameEn: 'Moskovskiye Vorota', lat: 59.8918, lng: 30.3178 },
          { name: 'Электросила', nameEn: 'Elektrosila', lat: 59.8792, lng: 30.3186 },
          { name: 'Парк Победы', nameEn: 'Park Pobedy', lat: 59.8664, lng: 30.3218 },
          { name: 'Московская', nameEn: 'Moskovskaya', lat: 59.8519, lng: 30.3220, badges: ['airport'] },
          { name: 'Звёздная', nameEn: 'Zvyozdnaya', lat: 59.8332, lng: 30.3494 },
          { name: 'Купчино', nameEn: 'Kupchino', lat: 59.8298, lng: 30.3757, badges: ['rail'] },
        ],
      },
      {
        code: '3',
        name: 'Невско-Василеостровская',
        nameEn: 'Nevsko-Vasileostrovskaya',
        color: '#009A49',
        defaultAngle: 315,
        stops: [
          { name: 'Беговая', nameEn: 'Begovaya', lat: 59.9872, lng: 30.2025 },
          { name: 'Зенит', nameEn: 'Zenit', lat: 59.9722, lng: 30.2116 },
          { name: 'Приморская', nameEn: 'Primorskaya', lat: 59.9485, lng: 30.2345 },
          { name: 'Василеостровская', nameEn: 'Vasileostrovskaya', lat: 59.9426, lng: 30.2782 },
          { name: 'Гостиный двор', nameEn: 'Gostiny Dvor', lat: 59.9339, lng: 30.3335 },
          { name: 'Маяковская', nameEn: 'Mayakovskaya', lat: 59.9314, lng: 30.3547 },
          { name: 'Площадь Александра Невского', nameEn: 'Ploshchad Aleksandra Nevskogo', lat: 59.9244, lng: 30.3853 },
          { name: 'Елизаровская', nameEn: 'Yelizarovskaya', lat: 59.8967, lng: 30.4236 },
          { name: 'Ломоносовская', nameEn: 'Lomonosovskaya', lat: 59.8773, lng: 30.4417 },
          { name: 'Пролетарская', nameEn: 'Proletarskaya', lat: 59.8651, lng: 30.4703 },
          { name: 'Обухово', nameEn: 'Obukhovo', lat: 59.8486, lng: 30.4577 },
          { name: 'Рыбацкое', nameEn: 'Rybatskoye', lat: 59.8309, lng: 30.5012 },
        ],
      },
      {
        code: '4',
        name: 'Лахтинско-Правобережная',
        nameEn: 'Lakhtinsko-Pravoberezhnaya',
        color: '#EA7125',
        defaultAngle: 45,
        stops: [
          { name: 'Горный институт', nameEn: 'Gorny Institut', lat: 59.9322, lng: 30.2625 },
          { name: 'Спасская', nameEn: 'Spasskaya', lat: 59.9269, lng: 30.3198 },
          { name: 'Достоевская', nameEn: 'Dostoyevskaya', lat: 59.9282, lng: 30.3461 },
          { name: 'Лиговский проспект', nameEn: 'Ligovsky Prospekt', lat: 59.9208, lng: 30.3551 },
          { name: 'Площадь Александра Невского', nameEn: 'Ploshchad Aleksandra Nevskogo', lat: 59.9236, lng: 30.3834 },
          { name: 'Новочеркасская', nameEn: 'Novocherkasskaya', lat: 59.9291, lng: 30.4119 },
          { name: 'Ладожская', nameEn: 'Ladozhskaya', lat: 59.9324, lng: 30.4393, badges: ['rail'] },
          { name: 'Проспект Большевиков', nameEn: 'Prospekt Bolshevikov', lat: 59.9198, lng: 30.4668 },
          { name: 'Улица Дыбенко', nameEn: 'Ulitsa Dybenko', lat: 59.9074, lng: 30.4833 },
        ],
      },
      {
        code: '5',
        name: 'Фрунзенско-Приморская',
        nameEn: 'Frunzensko-Primorskaya',
        color: '#702785',
        defaultAngle: 0,
        stops: [
          { name: 'Комендантский проспект', nameEn: 'Komendantsky Prospekt', lat: 60.0086, lng: 30.2586 },
          { name: 'Старая Деревня', nameEn: 'Staraya Derevnya', lat: 59.9894, lng: 30.2552 },
          { name: 'Крестовский остров', nameEn: 'Krestovsky Ostrov', lat: 59.9718, lng: 30.2594 },
          { name: 'Чкаловская', nameEn: 'Chkalovskaya', lat: 59.9610, lng: 30.2920 },
          { name: 'Спортивная', nameEn: 'Sportivnaya', lat: 59.9520, lng: 30.2914 },
          { name: 'Адмиралтейская', nameEn: 'Admiralteyskaya', lat: 59.9359, lng: 30.3152 },
          { name: 'Садовая', nameEn: 'Sadovaya', lat: 59.9267, lng: 30.3176 },
          { name: 'Звенигородская', nameEn: 'Zvenigorodskaya', lat: 59.9224, lng: 30.3358 },
          { name: 'Обводный канал', nameEn: 'Obvodny Kanal', lat: 59.9147, lng: 30.3497 },
          { name: 'Волковская', nameEn: 'Volkovskaya', lat: 59.8961, lng: 30.3575 },
          { name: 'Бухарестская', nameEn: 'Bukharestskaya', lat: 59.8837, lng: 30.3688 },
          { name: 'Международная', nameEn: 'Mezhdunarodnaya', lat: 59.8703, lng: 30.3792 },
          { name: 'Проспект Славы', nameEn: 'Prospekt Slavy', lat: 59.8565, lng: 30.3956 },
          { name: 'Дунайская', nameEn: 'Dunayskaya', lat: 59.8400, lng: 30.4106 },
          { name: 'Шушары', nameEn: 'Shushary', lat: 59.8203, lng: 30.4328 },
        ],
      },
    ],
    transfers: [
      [['1', 'Площадь Восстания'], ['3', 'Маяковская']],
      [['1', 'Владимирская'], ['4', 'Достоевская']],
      [['1', 'Пушкинская'], ['5', 'Звенигородская']],
      [['1', 'Технологический институт'], ['2', 'Технологический институт']],
      [['2', 'Невский проспект'], ['3', 'Гостиный двор']],
      [['2', 'Сенная площадь'], ['4', 'Спасская'], ['5', 'Садовая']],
      [['3', 'Площадь Александра Невского'], ['4', 'Площадь Александра Невского']],
    ],
    riverGeo: [
      {
        name: 'Нева',
        points: [
          [59.920, 30.18],
          [59.936, 30.27],
          [59.946, 30.33],
          [59.948, 30.39],
          [59.915, 30.41],
          [59.870, 30.48],
          [59.835, 30.53],
        ],
      },
    ],
  });
}

// =====================================================================
// 2. ЕРЕВАН (Полный Ереванский метрополитен — 10 станций + геокоординаты)
// =====================================================================
export function createYerevanPreset(): MetroMapData {
  return buildGeoCityPreset({
    id: 'yerevan-metro',
    title: 'Ереванский метрополитен',
    subtitle: 'Yerevan Metro — Все 10 станций (геокоординаты)',
    city: 'Ереван',
    themeId: 'moscow-2026',
    referenceImage: '/references/yerevan-ref.png',
    canvasWidth: 1360,
    canvasHeight: 1080,
    padding: 150,
    lines: [
      {
        code: '1',
        name: 'Линия 1 (Основная)',
        nameEn: 'Line 1',
        color: '#E42313',
        defaultAngle: 0,
        stops: [
          { name: 'Барекамутюн', nameEn: 'Barekamutyun', lat: 40.1972, lng: 44.4944 },
          { name: 'Маршал Баграмян', nameEn: 'Marshal Baghramyan', lat: 40.1920, lng: 44.5061 },
          { name: 'Еритасардакан', nameEn: 'Yeritasardakan', lat: 40.1872, lng: 44.5214 },
          { name: 'Площадь Республики', nameEn: 'Hanrapetutyan Hraparak', lat: 40.1783, lng: 44.5162 },
          { name: 'Зоравар Андраник', nameEn: 'Zoravar Andranik', lat: 40.1714, lng: 44.5133 },
          { name: 'Сасунци Давид', nameEn: 'Sasuntsi Davit', lat: 40.1553, lng: 44.5072, badges: ['rail'] },
          { name: 'Горцаранаин', nameEn: 'Gortsaranain', lat: 40.1497, lng: 44.4981 },
          { name: 'Шенгавит', nameEn: 'Shengavit', lat: 40.1503, lng: 44.4847, labelAngle: 315 },
          { name: 'Площадь Гарегина Нжде', nameEn: 'Garegin Nzhdeh Square', lat: 40.1506, lng: 44.4831, labelAngle: 180 },
        ],
      },
      {
        code: '1А',
        name: 'Ответвление Чарбах',
        nameEn: 'Charbakh Shuttle',
        color: '#F58220',
        defaultAngle: 180,
        stops: [
          { name: 'Шенгавит', nameEn: 'Shengavit', lat: 40.1503, lng: 44.4847 },
          { name: 'Чарбах', nameEn: 'Charbakh', lat: 40.1375, lng: 44.4767 },
        ],
      },
    ],
    transfers: [[['1', 'Шенгавит'], ['1А', 'Шенгавит']]],
    riverGeo: [
      {
        name: 'Раздан',
        points: [
          [40.205, 44.482],
          [40.188, 44.492],
          [40.173, 44.497],
          [40.152, 44.470],
          [40.132, 44.465],
        ],
      },
    ],
  });
}

// =====================================================================
// 3. МИНСК (Все 3 линии + геокоординаты)
// =====================================================================
export function createMinskPreset(): MetroMapData {
  return buildGeoCityPreset({
    id: 'minsk-metro',
    title: 'Минский метрополитен',
    subtitle: 'Minsk Metro — 3 линии (геокоординаты)',
    city: 'Минск',
    themeId: 'moscow-2026',
    referenceImage: '/references/minsk-ref.png',
    canvasWidth: 1520,
    canvasHeight: 1120,
    padding: 130,
    lines: [
      {
        code: '1',
        name: 'Московская',
        nameEn: 'Maskoŭskaja',
        color: '#0078BF',
        defaultAngle: 315,
        stops: [
          { name: 'Уручье', nameEn: 'Uručča', lat: 53.9453, lng: 27.6879 },
          { name: 'Борисовский тракт', nameEn: 'Barysaŭski trakt', lat: 53.9384, lng: 27.6659 },
          { name: 'Восток', nameEn: 'Uschod', lat: 53.9345, lng: 27.6514 },
          { name: 'Московская', nameEn: 'Maskoŭskaja', lat: 53.9280, lng: 27.6278 },
          { name: 'Парк Челюскинцев', nameEn: 'Park Čaliuskincaŭ', lat: 53.9242, lng: 27.6136 },
          { name: 'Академия наук', nameEn: 'Akademija navuk', lat: 53.9218, lng: 27.5991 },
          { name: 'Площадь Якуба Коласа', nameEn: 'Plošča Jakuba Kolasa', lat: 53.9154, lng: 27.5833 },
          { name: 'Площадь Победы', nameEn: 'Plošča Pieramohi', lat: 53.9086, lng: 27.5753 },
          { name: 'Октябрьская', nameEn: 'Kastryčnickaja', lat: 53.9018, lng: 27.5611 },
          { name: 'Площадь Ленина', nameEn: 'Plošča Lenina', lat: 53.8939, lng: 27.5478, badges: ['rail'] },
          { name: 'Институт культуры', nameEn: 'Instytut kuĺtury', lat: 53.8858, lng: 27.5390 },
          { name: 'Грушевка', nameEn: 'Hrušaŭka', lat: 53.8867, lng: 27.5147 },
          { name: 'Михалово', nameEn: 'Michalova', lat: 53.8767, lng: 27.4969 },
          { name: 'Петровщина', nameEn: 'Piatroŭščyna', lat: 53.8647, lng: 27.4858 },
          { name: 'Малиновка', nameEn: 'Malinaŭka', lat: 53.8498, lng: 27.4748 },
        ],
      },
      {
        code: '2',
        name: 'Автозаводская',
        nameEn: 'Aŭtazavodskaja',
        color: '#E42313',
        defaultAngle: 45,
        stops: [
          { name: 'Каменная Горка', nameEn: 'Kamiennaja Horka', lat: 53.9069, lng: 27.4375 },
          { name: 'Кунцевщина', nameEn: 'Kuncaŭščyna', lat: 53.9063, lng: 27.4540 },
          { name: 'Спортивная', nameEn: 'Spartyŭnaja', lat: 53.9086, lng: 27.4792 },
          { name: 'Пушкинская', nameEn: 'Puškinskaja', lat: 53.9095, lng: 27.4959 },
          { name: 'Молодёжная', nameEn: 'Maladziožnaja', lat: 53.9065, lng: 27.5214 },
          { name: 'Фрунзенская', nameEn: 'Frunzienskaja', lat: 53.9053, lng: 27.5392 },
          { name: 'Немига', nameEn: 'Niamiha', lat: 53.9056, lng: 27.5542 },
          { name: 'Купаловская', nameEn: 'Kupałaŭskaja', lat: 53.9006, lng: 27.5619 },
          { name: 'Первомайская', nameEn: 'Pieršamajskaja', lat: 53.8938, lng: 27.5703 },
          { name: 'Пролетарская', nameEn: 'Pralietarskaja', lat: 53.8897, lng: 27.5856 },
          { name: 'Тракторный завод', nameEn: 'Traktarny zavod', lat: 53.8900, lng: 27.6142 },
          { name: 'Партизанская', nameEn: 'Partyzanskaja', lat: 53.8760, lng: 27.6295 },
          { name: 'Автозаводская', nameEn: 'Aŭtazavodskaja', lat: 53.8692, lng: 27.6481 },
          { name: 'Могилёвская', nameEn: 'Mahilioŭskaja', lat: 53.8619, lng: 27.6744 },
        ],
      },
      {
        code: '3',
        name: 'Зеленолужская',
        nameEn: 'Zielienalužskaja',
        color: '#4FB04E',
        defaultAngle: 0,
        stops: [
          { name: 'Юбилейная площадь', nameEn: 'Jubiliejnaja plošča', lat: 53.9049, lng: 27.5414 },
          { name: 'Площадь Франтишка Богушевича', nameEn: 'Plošča Franciška Bahuševiča', lat: 53.8965, lng: 27.5382 },
          { name: 'Вокзальная', nameEn: 'Vakzaĺnaja', lat: 53.8902, lng: 27.5453, badges: ['rail'] },
          { name: 'Ковальская Слобода', nameEn: 'Kavaĺskaja Slabada', lat: 53.8765, lng: 27.5494 },
          { name: 'Аэродромная', nameEn: 'Aeradromnaja', lat: 53.8672, lng: 27.5539 },
          { name: 'Неморшанский сад', nameEn: 'Niemaršanski sad', lat: 53.8544, lng: 27.5450 },
          { name: 'Слуцкий Гостинец', nameEn: 'Slucki Hasciniec', lat: 53.8414, lng: 27.5394 },
        ],
      },
    ],
    transfers: [
      [['1', 'Октябрьская'], ['2', 'Купаловская']],
      [['1', 'Площадь Ленина'], ['3', 'Вокзальная']],
      [['2', 'Фрунзенская'], ['3', 'Юбилейная площадь']],
    ],
    riverGeo: [
      {
        name: 'Свислочь',
        points: [
          [53.945, 27.49],
          [53.918, 27.54],
          [53.904, 27.56],
          [53.882, 27.58],
          [53.855, 27.61],
        ],
      },
    ],
  });
}

// =====================================================================
// 4. LONDON UNDERGROUND (Zone 1–2 Core + real lat/lng + TfL theme)
// =====================================================================
export function createLondonPreset(): MetroMapData {
  return buildGeoCityPreset({
    id: 'london-tube',
    title: 'London Underground',
    subtitle: 'Central London Core — Geographic Coordinates (TfL Style)',
    city: 'London',
    themeId: 'london',
    referenceImage: '/references/london-ref.png',
    canvasWidth: 1640,
    canvasHeight: 1120,
    padding: 130,
    lines: [
      {
        code: 'Ci',
        name: 'Circle Line',
        nameEn: 'Circle',
        color: '#FFD300',
        textColor: '#111111',
        lineType: 'circle',
        badgeStyle: 'rounded',
        isLoop: true,
        loopShape: 'octolinear',
        defaultAngle: 270,
        stops: [
          { name: 'Paddington', nameEn: '', lat: 51.5154, lng: -0.1755, badges: ['rail'] },
          { name: 'Baker Street', nameEn: '', lat: 51.5226, lng: -0.1571 },
          { name: "King's Cross St. Pancras", nameEn: '', lat: 51.5308, lng: -0.1238, badges: ['rail'] },
          { name: 'Liverpool Street', nameEn: '', lat: 51.5178, lng: -0.0823, badges: ['rail'] },
          { name: 'Tower Hill', nameEn: '', lat: 51.5098, lng: -0.0766 },
          { name: 'Embankment', nameEn: '', lat: 51.5074, lng: -0.1223 },
          { name: 'Westminster', nameEn: '', lat: 51.5010, lng: -0.1254 },
          { name: 'Victoria', nameEn: '', lat: 51.4965, lng: -0.1447, badges: ['rail'] },
          { name: 'South Kensington', nameEn: '', lat: 51.4941, lng: -0.1738 },
          { name: 'Notting Hill Gate', nameEn: '', lat: 51.5094, lng: -0.1967 },
        ],
      },
      {
        code: 'C',
        name: 'Central Line',
        nameEn: 'Central',
        color: '#DC241F',
        badgeStyle: 'rounded',
        defaultAngle: 270,
        stops: [
          { name: 'White City', nameEn: '', lat: 51.5120, lng: -0.2239 },
          { name: 'Notting Hill Gate', nameEn: '', lat: 51.5094, lng: -0.1967 },
          { name: 'Bond Street', nameEn: '', lat: 51.5142, lng: -0.1494 },
          { name: 'Oxford Circus', nameEn: '', lat: 51.5152, lng: -0.1419 },
          { name: 'Tottenham Court Road', nameEn: '', lat: 51.5165, lng: -0.1310 },
          { name: 'Holborn', nameEn: '', lat: 51.5174, lng: -0.1200 },
          { name: 'Bank', nameEn: '', lat: 51.5133, lng: -0.0886 },
          { name: 'Liverpool Street', nameEn: '', lat: 51.5178, lng: -0.0823 },
          { name: 'Stratford', nameEn: '', lat: 51.5416, lng: -0.0042, badges: ['rail'] },
        ],
      },
      {
        code: 'V',
        name: 'Victoria Line',
        nameEn: 'Victoria',
        color: '#0098D4',
        badgeStyle: 'rounded',
        defaultAngle: 0,
        stops: [
          { name: 'Finsbury Park', nameEn: '', lat: 51.5642, lng: -0.1065 },
          { name: "King's Cross St. Pancras", nameEn: '', lat: 51.5308, lng: -0.1238 },
          { name: 'Euston', nameEn: '', lat: 51.5282, lng: -0.1337, badges: ['rail'] },
          { name: 'Oxford Circus', nameEn: '', lat: 51.5152, lng: -0.1419 },
          { name: 'Green Park', nameEn: '', lat: 51.5067, lng: -0.1428 },
          { name: 'Victoria', nameEn: '', lat: 51.4965, lng: -0.1447 },
          { name: 'Vauxhall', nameEn: '', lat: 51.4861, lng: -0.1253 },
          { name: 'Brixton', nameEn: '', lat: 51.4627, lng: -0.1145 },
        ],
      },
      {
        code: 'J',
        name: 'Jubilee Line',
        nameEn: 'Jubilee',
        color: '#A0A5A9',
        badgeStyle: 'rounded',
        defaultAngle: 45,
        stops: [
          { name: 'Finchley Road', nameEn: '', lat: 51.5472, lng: -0.1803 },
          { name: 'Baker Street', nameEn: '', lat: 51.5226, lng: -0.1571 },
          { name: 'Bond Street', nameEn: '', lat: 51.5142, lng: -0.1494 },
          { name: 'Green Park', nameEn: '', lat: 51.5067, lng: -0.1428 },
          { name: 'Westminster', nameEn: '', lat: 51.5010, lng: -0.1254 },
          { name: 'Waterloo', nameEn: '', lat: 51.5036, lng: -0.1143, badges: ['rail'] },
          { name: 'London Bridge', nameEn: '', lat: 51.5052, lng: -0.0864, badges: ['rail'] },
          { name: 'Canary Wharf', nameEn: '', lat: 51.5035, lng: -0.0187 },
          { name: 'Stratford', nameEn: '', lat: 51.5416, lng: -0.0042 },
        ],
      },
      {
        code: 'P',
        name: 'Piccadilly Line',
        nameEn: 'Piccadilly',
        color: '#003688',
        badgeStyle: 'rounded',
        defaultAngle: 135,
        stops: [
          { name: 'Hammersmith', nameEn: '', lat: 51.4927, lng: -0.2239 },
          { name: 'South Kensington', nameEn: '', lat: 51.4941, lng: -0.1738 },
          { name: 'Green Park', nameEn: '', lat: 51.5067, lng: -0.1428 },
          { name: 'Piccadilly Circus', nameEn: '', lat: 51.5098, lng: -0.1342 },
          { name: 'Leicester Square', nameEn: '', lat: 51.5113, lng: -0.1281 },
          { name: 'Holborn', nameEn: '', lat: 51.5174, lng: -0.1200 },
          { name: "King's Cross St. Pancras", nameEn: '', lat: 51.5308, lng: -0.1238 },
          { name: 'Finsbury Park', nameEn: '', lat: 51.5642, lng: -0.1065 },
        ],
      },
    ],
    transfers: [
      [['Ci', 'Notting Hill Gate'], ['C', 'Notting Hill Gate']],
      [['Ci', 'Baker Street'], ['J', 'Baker Street']],
      [['Ci', "King's Cross St. Pancras"], ['V', "King's Cross St. Pancras"], ['P', "King's Cross St. Pancras"]],
      [['Ci', 'Liverpool Street'], ['C', 'Liverpool Street']],
      [['Ci', 'Westminster'], ['J', 'Westminster']],
      [['Ci', 'Victoria'], ['V', 'Victoria']],
      [['Ci', 'South Kensington'], ['P', 'South Kensington']],
      [['C', 'Bond Street'], ['J', 'Bond Street']],
      [['C', 'Oxford Circus'], ['V', 'Oxford Circus']],
      [['C', 'Holborn'], ['P', 'Holborn']],
      [['C', 'Stratford'], ['J', 'Stratford']],
      [['V', 'Green Park'], ['J', 'Green Park'], ['P', 'Green Park']],
      [['V', 'Finsbury Park'], ['P', 'Finsbury Park']],
    ],
    riverGeo: [
      {
        name: 'River Thames',
        points: [
          [51.488, -0.23],
          [51.484, -0.16],
          [51.498, -0.122],
          [51.508, -0.095],
          [51.506, -0.05],
          [51.495, -0.015],
          [51.508, 0.01],
        ],
      },
    ],
  });
}

// =====================================================================
// 5. TOKYO (JR Yamanote + Tokyo Metro Core + real lat/lng + Tokyo theme)
// =====================================================================
export function createTokyoPreset(): MetroMapData {
  return buildGeoCityPreset({
    id: 'tokyo-metro',
    title: 'Tokyo Metro & Yamanote',
    subtitle: 'Central Tokyo Core — Geographic Coordinates (Tokyo Style)',
    city: 'Tokyo',
    themeId: 'tokyo',
    referenceImage: '/references/tokyo-ref.png',
    canvasWidth: 1600,
    canvasHeight: 1200,
    padding: 140,
    lines: [
      {
        code: 'JY',
        name: 'JR Yamanote Line',
        nameEn: '山手線',
        color: '#80C241',
        lineType: 'circle',
        badgeStyle: 'rounded',
        isLoop: true,
        loopShape: 'circle',
        defaultAngle: 0,
        stops: [
          { name: 'Tokyo', nameEn: '東京', lat: 35.6812, lng: 139.7671, badges: ['rail'] },
          { name: 'Shimbashi', nameEn: '新橋', lat: 35.6664, lng: 139.7583 },
          { name: 'Shinagawa', nameEn: '品川', lat: 35.6285, lng: 139.7388, badges: ['rail'] },
          { name: 'Shibuya', nameEn: '渋谷', lat: 35.6580, lng: 139.7016, labelAngle: 180 },
          { name: 'Shinjuku', nameEn: '新宿', lat: 35.6896, lng: 139.7006, labelAngle: 180, badges: ['rail'] },
          { name: 'Ikebukuro', nameEn: '池袋', lat: 35.7295, lng: 139.7109, labelAngle: 270 },
          { name: 'Ueno', nameEn: '上野', lat: 35.7141, lng: 139.7774, badges: ['rail'] },
          { name: 'Akihabara', nameEn: '秋葉原', lat: 35.6984, lng: 139.7731 },
        ],
      },
      {
        code: 'G',
        name: 'Ginza Line',
        nameEn: '銀座線',
        color: '#FF9500',
        defaultAngle: 45,
        stops: [
          { name: 'Shibuya', nameEn: '渋谷', lat: 35.6580, lng: 139.7016 },
          { name: 'Omotesando', nameEn: '表参道', lat: 35.6652, lng: 139.7124 },
          { name: 'Akasaka-mitsuke', nameEn: '赤坂見附', lat: 35.6770, lng: 139.7371 },
          { name: 'Shimbashi', nameEn: '新橋', lat: 35.6664, lng: 139.7583 },
          { name: 'Ginza', nameEn: '銀座', lat: 35.6712, lng: 139.7650 },
          { name: 'Nihombashi', nameEn: '日本橋', lat: 35.6825, lng: 139.7740 },
          { name: 'Ueno', nameEn: '上野', lat: 35.7141, lng: 139.7774 },
          { name: 'Asakusa', nameEn: '浅草', lat: 35.7119, lng: 139.7982 },
        ],
      },
      {
        code: 'M',
        name: 'Marunouchi Line',
        nameEn: '丸ノ内線',
        color: '#F62E36',
        defaultAngle: 315,
        stops: [
          { name: 'Shinjuku', nameEn: '新宿', lat: 35.6896, lng: 139.7006 },
          { name: 'Yotsuya', nameEn: '四ツ谷', lat: 35.6860, lng: 139.7302 },
          { name: 'Akasaka-mitsuke', nameEn: '赤坂見附', lat: 35.6770, lng: 139.7371 },
          { name: 'Ginza', nameEn: '銀座', lat: 35.6712, lng: 139.7650 },
          { name: 'Tokyo', nameEn: '東京', lat: 35.6812, lng: 139.7671 },
          { name: 'Otemachi', nameEn: '大手町', lat: 35.6868, lng: 139.7638 },
          { name: 'Ochanomizu', nameEn: '御茶ノ水', lat: 35.6998, lng: 139.7652 },
          { name: 'Ikebukuro', nameEn: '池袋', lat: 35.7295, lng: 139.7109 },
        ],
      },
      {
        code: 'H',
        name: 'Hibiya Line',
        nameEn: '日比谷線',
        color: '#B5B5AC',
        textColor: '#111111',
        defaultAngle: 135,
        stops: [
          { name: 'Naka-Meguro', nameEn: '中目黒', lat: 35.6443, lng: 139.6991 },
          { name: 'Roppongi', nameEn: '六本木', lat: 35.6628, lng: 139.7314 },
          { name: 'Ginza', nameEn: '銀座', lat: 35.6712, lng: 139.7650 },
          { name: 'Akihabara', nameEn: '秋葉原', lat: 35.6984, lng: 139.7731 },
          { name: 'Ueno', nameEn: '上野', lat: 35.7141, lng: 139.7774 },
          { name: 'Kita-Senju', nameEn: '北千住', lat: 35.7495, lng: 139.8049 },
        ],
      },
    ],
    transfers: [
      [['JY', 'Shibuya'], ['G', 'Shibuya']],
      [['JY', 'Shinjuku'], ['M', 'Shinjuku']],
      [['JY', 'Ikebukuro'], ['M', 'Ikebukuro']],
      [['JY', 'Tokyo'], ['M', 'Tokyo']],
      [['JY', 'Shimbashi'], ['G', 'Shimbashi']],
      [['JY', 'Ueno'], ['G', 'Ueno'], ['H', 'Ueno']],
      [['JY', 'Akihabara'], ['H', 'Akihabara']],
      [['G', 'Akasaka-mitsuke'], ['M', 'Akasaka-mitsuke']],
      [['G', 'Ginza'], ['M', 'Ginza'], ['H', 'Ginza']],
    ],
  });
}
