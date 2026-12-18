// Shibuya Nexus Master Layout, POIs, Properties & Street-Grid GPS Routing for NEO TOKYO 2099

export const BLOCK_SIZE = 64; // Distance between avenue centerlines (meters)
export const ROAD_WIDTH = 18; // 4-lane realistic Japanese avenue width
export const HALF_ROAD = ROAD_WIDTH * 0.5;
export const SIDEWALK_WIDTH = 4.5;
export const WORLD_MIN = -146;
export const WORLD_MAX = 146;
export const WATER_Z_START = 9999; // Focus Phase 1-3 strictly on AAA Shibuya Nexus core

export const DISTRICTS = {
  shibuya: {
    id: 'shibuya',
    name: 'SHIBUYA NEXUS',
    jp: '渋谷ネクサス',
    desc: 'Coração comercial de Neo Tokyo 2099 — cruzamento scramble, arquitetura japonesa detalhada e reflexos neon.',
    color: '#ff2a85',
    secondary: '#00e5ff',
  },
  shinjuku: {
    id: 'shinjuku',
    name: 'SHINJUKU ZERO (NORTE)',
    jp: '新宿ゼロ',
    desc: 'Acesso norte às corridas noturnas e oficina Cyber-Garage.',
    color: '#c026d3',
    secondary: '#ff4d6d',
  },
  akiba: {
    id: 'akiba',
    name: 'AKIBA CYBER (LESTE)',
    jp: '秋葉サイバー',
    desc: 'Setor tecnológico leste com armamentos e implantes neurais.',
    color: '#00f5d4',
    secondary: '#38bdf8',
  },
  kabuki: {
    id: 'kabuki',
    name: 'KABUKI ALLEY (OESTE)',
    jp: '歌舞伎地下',
    desc: 'Becos densos a oeste dominados por gangues e mercado clandestino.',
    color: '#ef4444',
    secondary: '#f97316',
  },
  skyline: {
    id: 'skyline',
    name: 'SKYLINE PLAZA (SUL)',
    jp: 'スカイライン',
    desc: 'Acesso sul corporativo da Torre ECHO e avenidas de alta velocidade.',
    color: '#6366f1',
    secondary: '#00f0ff',
  },
};

export function getDistrictAt(x, z) {
  if (z < -68) return DISTRICTS.shinjuku;
  if (x > 68) return DISTRICTS.akiba;
  if (x < -68) return DISTRICTS.kabuki;
  if (z > 68) return DISTRICTS.skyline;
  return DISTRICTS.shibuya;
}

// Interactive POIs aligned precisely with Shibuya Nexus real architectural sidewalks
export const POIS = [
  {
    id: 'ren_apartment',
    name: 'Apartamento de Ren',
    type: 'apartment',
    icon: '🏠',
    color: '#00e5ff',
    x: -23,
    z: 23,
    doorX: -12.8,
    doorZ: 15.0,
    district: 'shibuya',
    hasInterior: true,
    desc: 'Seu refúgio no coração de Shibuya Nexus. Descanse, salve ou personalize o visual.',
  },
  {
    id: 'shibuya_monument',
    name: 'Galeria Littlest Tokyo',
    type: 'landmark',
    icon: '🏮',
    color: '#ff2a85',
    x: 27,
    z: -27,
    doorX: 12.2,
    doorZ: -12.2,
    district: 'shibuya',
    hasInterior: false,
    desc: 'Marco histórico-futurista de Shibuya Nexus — ponto de encontro com Yuki Tanaka.',
  },
  {
    id: 'cyber_garage',
    name: 'Oficina Cyber-Garage',
    type: 'garage',
    icon: '🔧',
    color: '#f59e0b',
    x: -32,
    z: -32,
    doorX: -13,
    doorZ: -18,
    district: 'shibuya',
    hasInterior: true,
    desc: 'Personalize pintura metálica, neon, motor, turbo e repare seus carros esportivos.',
  },
  {
    id: 'akiba_weapons',
    name: 'Akiba Cyber-Arms',
    type: 'weapon_shop',
    icon: '🔫',
    color: '#ef4444',
    x: 32,
    z: 32,
    doorX: 13,
    doorZ: 18,
    district: 'shibuya',
    hasInterior: true,
    desc: 'Arsenal tático futurista, katanas, rifles de precisão e munição.',
  },
  {
    id: 'echo_clinic',
    name: 'Clínica de Implantes',
    type: 'clinic',
    icon: '⚡',
    color: '#00f5d4',
    x: 96,
    z: -32,
    doorX: 76,
    doorZ: -15,
    district: 'akiba',
    hasInterior: true,
    desc: 'Implantes cibernéticos avançados (Sandevistan, Camuflagem Óptica, Salto Duplo).',
  },
  {
    id: 'ramen_bar',
    name: 'Kurosaki Ramen 24H',
    type: 'food',
    icon: '🍜',
    color: '#fb923c',
    x: -32,
    z: -96,
    doorX: -13,
    doorZ: -76,
    district: 'shinjuku',
    hasInterior: true,
    desc: 'Ramen quente, energéticos e Nano-Medkits para recuperar vida e energia.',
  },
  {
    id: 'central_hospital',
    name: 'Hospital Neo-Tokyo',
    type: 'hospital',
    icon: '🏥',
    color: '#22c55e',
    x: -32,
    z: 96,
    doorX: -13,
    doorZ: 76,
    district: 'skyline',
    hasInterior: false,
    desc: 'Centro médico de emergência e regeneração celular.',
  },
  {
    id: 'kabuki_market',
    name: 'Mercado Subterrâneo',
    type: 'black_market',
    icon: '💀',
    color: '#f43f5e',
    x: -96,
    z: 32,
    doorX: -76,
    doorZ: 15,
    district: 'kabuki',
    hasInterior: true,
    desc: 'Equipamentos de alto calibre e contratos de risco em Kabuki Alley.',
  },
  {
    id: 'echo_tower',
    name: 'Torre Corporativa ECHO',
    type: 'landmark',
    icon: '🏢',
    color: '#6366f1',
    x: 96,
    z: 96,
    doorX: 76,
    doorZ: 76,
    district: 'skyline',
    hasInterior: true,
    desc: 'Sede corporativa blindada da ECHO no setor Skyline.',
  },
];

export const PROPERTIES_CATALOG = [
  {
    id: 'prop_shibuya_loft',
    name: 'Loft Shibuya Nexus',
    type: 'Apartamento',
    district: 'SHIBUYA NEXUS',
    price: 0,
    ownedByDefault: true,
    incomePerMin: 0,
    x: -12.5,
    z: 15,
    desc: 'Apartamento inicial de Ren com vista para o cruzamento principal.',
  },
  {
    id: 'prop_shinjuku_garage',
    name: 'Garagem Privada Shibuya Norte',
    type: 'Garagem',
    district: 'SHINJUKU ZERO',
    price: 12000,
    incomePerMin: 300,
    x: -13,
    z: -76,
    desc: 'Garagem segura com renda passiva de estacionamento VIP.',
  },
  {
    id: 'prop_ramen_franchise',
    name: 'Franquia Kurosaki Ramen',
    type: 'Negócio',
    district: 'AKIBA CYBER',
    price: 18500,
    incomePerMin: 650,
    x: 76,
    z: -15,
    desc: 'Restaurante 24h automatizado gerando N¥ 650 por minuto.',
  },
  {
    id: 'prop_skyline_penthouse',
    name: 'Cobertura Skyline Tower',
    type: 'Apartamento',
    district: 'SKYLINE PLAZA',
    price: 55000,
    incomePerMin: 1800,
    x: 76,
    z: 76,
    desc: 'Penthouse corporativa de alto padrão com renda acionária.',
  },
];

export function snapToRoad(v) {
  return Math.round(v / BLOCK_SIZE) * BLOCK_SIZE;
}

export function computeStreetRoute(startX, startZ, targetX, targetZ) {
  const pts = [{ x: startX, z: startZ }];
  const sRoadX = snapToRoad(startX);
  const sRoadZ = snapToRoad(startZ);
  const tRoadX = snapToRoad(targetX);
  const tRoadZ = snapToRoad(targetZ);

  if (Math.abs(startX - sRoadX) < Math.abs(startZ - sRoadZ)) {
    pts.push({ x: sRoadX, z: startZ });
    pts.push({ x: sRoadX, z: tRoadZ });
    pts.push({ x: tRoadX, z: tRoadZ });
  } else {
    pts.push({ x: startX, z: sRoadZ });
    pts.push({ x: tRoadX, z: sRoadZ });
    pts.push({ x: tRoadX, z: tRoadZ });
  }
  pts.push({ x: targetX, z: targetZ });

  const clean = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = clean[clean.length - 1];
    if (Math.hypot(pts[i].x - prev.x, pts[i].z - prev.z) > 2) clean.push(pts[i]);
  }
  return clean;
}
