import { getCategory, type CategorySlug } from "./constants";

interface Palette {
  bg1: string;
  bg2: string;
  ink: string;
  a: string;
  b: string;
  soft: string;
}

const PALETTES: Record<CategorySlug, Palette> = {
  science: { bg1: "#10243C", bg2: "#1E3F5E", ink: "#F4EBDD", a: "#7CC4E3", b: "#F4A23C", soft: "#2E5878" },
  nature: { bg1: "#183428", bg2: "#30543C", ink: "#F5EFD9", a: "#9BC98A", b: "#F4C26B", soft: "#3F6B4B" },
  technology: { bg1: "#1D1A38", bg2: "#37305F", ink: "#F2EEFF", a: "#B3A4EC", b: "#F4A23C", soft: "#4A407A" },
  life: { bg1: "#3A241E", bg2: "#643F30", ink: "#FBEFE2", a: "#F3B07E", b: "#F6D08A", soft: "#74483A" },
  art: { bg1: "#351B29", bg2: "#5C2C42", ink: "#FBEDE6", a: "#F29A86", b: "#F4C26B", soft: "#7A3A52" },
  history: { bg1: "#2A2017", bg2: "#4B3A27", ink: "#F7EEDB", a: "#D8AE68", b: "#C7B596", soft: "#5F4A32" },
  philosophy: { bg1: "#1B2E2C", bg2: "#32504C", ink: "#F1F0E2", a: "#9DC7B7", b: "#E8C477", soft: "#42655F" },
  psychology: { bg1: "#2B1B33", bg2: "#4C3160", ink: "#F6EEFA", a: "#D2A6E3", b: "#F4B56A", soft: "#644178" },
  space: { bg1: "#0D1830", bg2: "#1E3560", ink: "#EEF3FF", a: "#8FB8F0", b: "#F4A23C", soft: "#2B4A7D" },
};

function rng(seed: number) {
  let s = Math.abs(Math.floor(seed * 7919 + 104729)) % 2147483647;
  if (s <= 0) s = 1;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}

function stars(r: () => number, count: number, color: string) {
  let out = "";
  for (let i = 0; i < count; i++) {
    out += `<circle cx="${(r() * 1200).toFixed(0)}" cy="${(r() * 520).toFixed(0)}" r="${(1.4 + r() * 3.2).toFixed(1)}" fill="${color}" opacity="${(0.25 + r() * 0.55).toFixed(2)}"/>`;
  }
  return out;
}

function spark(x: number, y: number, size: number, fill: string, opacity = 1) {
  return `<path d="M${x} ${y - size} Q${x + size * 0.18} ${y - size * 0.18} ${x + size} ${y} Q${x + size * 0.18} ${y + size * 0.18} ${x} ${y + size} Q${x - size * 0.18} ${y + size * 0.18} ${x - size} ${y} Q${x - size * 0.18} ${y - size * 0.18} ${x} ${y - size}Z" fill="${fill}" opacity="${opacity}"/>`;
}

function science(p: Palette, r: () => number) {
  const cx = 680 + (r() - 0.5) * 60;
  const cy = 330 + (r() - 0.5) * 30;
  return `
  ${stars(r, 34, p.ink)}
  <circle cx="${cx + 180}" cy="140" r="120" fill="${p.a}" opacity=".07"/>
  <circle cx="220" cy="540" r="180" fill="${p.b}" opacity=".06"/>
  <g transform="translate(${cx} ${cy}) rotate(${-18 + r() * 16})">
    <ellipse rx="300" ry="108" fill="none" stroke="${p.a}" stroke-width="7" opacity=".85"/>
    <ellipse rx="300" ry="108" fill="none" stroke="${p.b}" stroke-width="7" opacity=".8" transform="rotate(60)"/>
    <ellipse rx="300" ry="108" fill="none" stroke="${p.ink}" stroke-width="5" opacity=".35" transform="rotate(120)"/>
    <circle r="52" fill="${p.b}"/>
    <circle r="52" fill="none" stroke="${p.ink}" stroke-width="3" opacity=".35" transform="translate(-10 -10)"/>
    <circle cx="300" r="19" fill="${p.ink}"/>
    <circle cx="-150" cy="196" r="15" fill="${p.b}"/>
    <circle cx="-150" cy="-196" r="13" fill="${p.a}"/>
  </g>
  <g stroke="${p.a}" stroke-width="4" opacity=".55" fill="none">
    <path d="M110 470 h90 l40 -40 h70 l35 35 h95"/>
    <circle cx="110" cy="470" r="9" fill="${p.b}" stroke="none"/>
    <circle cx="200" cy="430" r="7" fill="${p.a}" stroke="none"/>
    <circle cx="440" cy="465" r="7" fill="${p.ink}" stroke="none"/>
    <path d="M960 470 h70 l38 -42 h82"/>
    <circle cx="960" cy="470" r="9" fill="${p.b}" stroke="none"/>
    <circle cx="1070" cy="428" r="7" fill="${p.a}" stroke="none"/>
  </g>
  ${spark(310, 170, 22, p.b, 0.9)}
  ${spark(1010, 200, 14, p.ink, 0.65)}`;
}

function nature(p: Palette, r: () => number) {
  const sx = 860 + (r() - 0.5) * 90;
  const sy = 235 + (r() - 0.5) * 40;
  let leaves = "";
  for (let i = 0; i < 7; i++) {
    const y = 550 - i * 42;
    const x = 175 + i * 22;
    const angle = -55 + i * 10;
    leaves += `<g transform="translate(${x} ${y}) rotate(${angle})"><path d="M0 0 C40 -46 120 -46 170 0 C120 46 40 46 0 0Z" fill="${i % 2 ? p.a : p.b}" opacity="${0.9 - i * 0.06}"/><path d="M0 0 H160" stroke="${p.bg1}" stroke-width="4" opacity=".3"/></g>`;
  }
  return `
  ${stars(r, 16, p.ink)}
  <circle cx="${sx}" cy="${sy}" r="160" fill="${p.b}" opacity=".92"/>
  <circle cx="${sx}" cy="${sy}" r="210" fill="none" stroke="${p.b}" stroke-width="3" opacity=".28"/>
  <g fill="none" stroke="${p.ink}" stroke-width="7" stroke-linecap="round" opacity=".8">
    <path d="M610 190 q24 -26 48 0 q24 -26 48 0"/>
    <path d="M730 130 q17 -18 34 0 q17 -18 34 0"/>
  </g>
  <path d="M0 520 C190 420 330 470 470 520 C640 580 780 440 930 486 C1040 520 1120 480 1200 440 V760 H0Z" fill="${p.soft}"/>
  <path d="M0 610 C200 520 380 570 560 612 C760 660 930 560 1200 580 V760 H0Z" fill="${p.bg1}" opacity=".92"/>
  <path d="M0 690 C250 630 480 700 720 690 C900 682 1040 640 1200 660 V760 H0Z" fill="${p.bg2}"/>
  ${leaves}
  ${spark(390, 130, 20, p.ink, 0.75)}
  ${spark(1110, 310, 14, p.b, 0.9)}`;
}

function technology(p: Palette, r: () => number) {
  const rot = Math.round((r() - 0.5) * 10);
  let traces = "";
  for (let i = 0; i < 5; i++) {
    const yOff = -88 + i * 44;
    const left = 260 - i * 18;
    traces += `<path d="M${470} ${360 + yOff} H${left + 60} l-34 34 V${560 + i * 22}" fill="none" stroke="${i % 2 ? p.a : p.b}" stroke-width="6" opacity=".65"/><circle cx="${left + 26}" cy="${560 + i * 22}" r="9" fill="${i % 2 ? p.a : p.b}"/>`;
    const right = 730 + i * 18;
    traces += `<path d="M${730} ${360 + yOff} H${right + 60} l34 -34 V${190 - i * 22}" fill="none" stroke="${i % 2 ? p.b : p.a}" stroke-width="6" opacity=".65"/><circle cx="${right + 94}" cy="${190 - i * 22}" r="9" fill="${i % 2 ? p.b : p.a}"/>`;
  }
  let pins = "";
  for (let i = 0; i < 7; i++) {
    const off = -108 + i * 36;
    pins += `<rect x="458" y="${360 + off - 8}" width="38" height="16" rx="6" fill="${p.ink}" opacity=".7"/><rect x="704" y="${360 + off - 8}" width="38" height="16" rx="6" fill="${p.ink}" opacity=".7"/><rect x="${600 + off - 8}" y="218" width="16" height="38" rx="6" fill="${p.ink}" opacity=".7"/><rect x="${600 + off - 8}" y="464" width="16" height="38" rx="6" fill="${p.ink}" opacity=".7"/>`;
  }
  return `
  <g opacity=".18" stroke="${p.ink}" stroke-width="2">
    ${Array.from({ length: 10 }, (_, i) => `<path d="M${i * 120} 0 V760"/>`).join("")}
    ${Array.from({ length: 7 }, (_, i) => `<path d="M0 ${i * 110} H1200"/>`).join("")}
  </g>
  ${traces}
  ${pins}
  <g transform="translate(600 360) rotate(${rot})">
    <rect x="-140" y="-140" width="280" height="280" rx="46" fill="${p.soft}" stroke="${p.ink}" stroke-width="4"/>
    <rect x="-92" y="-92" width="184" height="184" rx="26" fill="${p.bg1}" stroke="${p.a}" stroke-width="6"/>
    <path d="M-44 -44 H20 V-8 H44 V44" fill="none" stroke="${p.b}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="-44" cy="-44" r="13" fill="${p.ink}"/>
    <circle cx="44" cy="44" r="13" fill="${p.b}"/>
    <circle cx="48" cy="-52" r="8" fill="${p.a}"/>
    <circle cx="-36" cy="44" r="8" fill="${p.a}"/>
  </g>
  ${stars(r, 20, p.ink)}
  ${spark(230, 180, 20, p.b, 0.9)}
  ${spark(990, 560, 16, p.a, 0.8)}`;
}

function life(p: Palette, r: () => number) {
  const steam = (x: number) => `<path d="M${x} 372 c-24 -34 22 -50 0 -86 c-20 -32 16 -44 4 -72" fill="none" stroke="${p.ink}" stroke-width="7" stroke-linecap="round" opacity=".45"/>`;
  return `
  <circle cx="${880 + (r() - 0.5) * 50}" cy="260" r="250" fill="${p.b}" opacity=".14"/>
  <path d="M700 520 V280 a170 170 0 0 1 340 0 V520Z" fill="${p.bg1}" opacity=".55"/>
  <path d="M730 520 V284 a140 140 0 0 1 280 0 V520Z" fill="${p.a}" opacity=".85"/>
  <circle cx="885" cy="340" r="74" fill="${p.b}"/>
  <path d="M730 430 C790 392 840 404 880 424 C930 394 985 400 1010 420 V520 H730Z" fill="${p.bg2}" opacity=".8"/>
  <rect x="0" y="520" width="1200" height="240" fill="${p.bg1}" opacity=".72"/>
  <ellipse cx="495" cy="548" rx="255" ry="26" fill="${p.bg1}" opacity=".85"/>
  <path d="M345 430 h260 v92 a46 46 0 0 1 -46 46 h-168 a46 46 0 0 1 -46 -46Z" fill="${p.ink}"/>
  <path d="M603 452 h42 a44 44 0 0 1 0 88 h-42" fill="none" stroke="${p.ink}" stroke-width="20"/>
  <ellipse cx="475" cy="430" rx="130" ry="20" fill="${p.b}" opacity=".85"/>
  ${steam(430)}
  ${steam(500)}
  <g transform="translate(80 556) rotate(-4)">
    <path d="M0 40 C80 4 170 4 235 36 V134 C170 102 80 102 0 138Z" fill="${p.a}" opacity=".92"/>
    <path d="M235 36 C300 4 390 4 470 40 V138 C390 102 300 102 235 134Z" fill="${p.ink}" opacity=".92"/>
    <path d="M235 36 V134" stroke="${p.bg1}" stroke-width="8" opacity=".5"/>
    <path d="M36 68 C92 46 160 46 204 62 M36 94 C92 72 160 72 204 88 M270 62 C314 46 382 46 438 68 M270 88 C314 72 382 72 438 94" fill="none" stroke="${p.bg1}" stroke-width="6" opacity=".35" stroke-linecap="round"/>
  </g>
  ${spark(200, 180, 22, p.b, 0.9)}
  ${spark(1090, 140, 16, p.ink, 0.6)}
  ${stars(r, 14, p.ink)}`;
}

function art(p: Palette, r: () => number) {
  const cx = 640 + (r() - 0.5) * 40;
  return `
  <circle cx="190" cy="130" r="220" fill="${p.a}" opacity=".12"/>
  <circle cx="1060" cy="640" r="260" fill="${p.b}" opacity=".1"/>
  <path d="M90 610 C190 540 280 650 390 590" fill="none" stroke="${p.a}" stroke-width="28" stroke-linecap="round" opacity=".55"/>
  <path d="M80 660 C160 620 240 690 330 660" fill="none" stroke="${p.b}" stroke-width="12" stroke-linecap="round" opacity=".7"/>
  <g transform="translate(${cx} 350) rotate(${-5 + r() * 8})">
    <rect x="-250" y="-190" width="500" height="380" rx="10" fill="${p.bg1}" opacity=".55" transform="translate(22 24)"/>
    <rect x="-250" y="-190" width="500" height="380" rx="8" fill="#F8EFDF"/>
    <clipPath id="canvasClip"><rect x="-222" y="-162" width="444" height="324" rx="3"/></clipPath>
    <g clip-path="url(#canvasClip)">
      <circle cx="-80" cy="-20" r="150" fill="${p.a}"/>
      <path d="M-240 170 C-120 20 20 180 130 40 C190 -30 250 10 280 -20 V200 H-240Z" fill="${p.b}"/>
      <path d="M40 200 C90 60 180 120 250 160 V210Z" fill="${p.bg2}" opacity=".85"/>
      <path d="M-222 60 C-120 -20 0 100 110 30 C170 -10 220 10 222 10" fill="none" stroke="#F8EFDF" stroke-width="22" opacity=".85" stroke-linecap="round"/>
      <circle cx="128" cy="-92" r="44" fill="${p.bg1}" opacity=".85"/>
      <circle cx="128" cy="-92" r="44" fill="none" stroke="${p.ink}" stroke-width="8" opacity=".5"/>
      <path d="M-180 -120 l70 80 M-150 -140 l70 80" stroke="${p.a}" stroke-width="10" opacity=".65" stroke-linecap="round"/>
    </g>
    <rect x="-222" y="-162" width="444" height="324" fill="none" stroke="${p.bg1}" stroke-width="5" opacity=".25"/>
  </g>
  <g transform="translate(170 520) rotate(-8)">
    <path d="M0 0 C90 -34 200 -6 245 60 C160 96 58 78 0 0Z" fill="#EADBC2"/>
    <ellipse cx="60" cy="18" rx="28" ry="18" fill="${p.a}" transform="rotate(-18 60 18)"/>
    <ellipse cx="132" cy="26" rx="30" ry="20" fill="${p.b}" transform="rotate(-12 132 26)"/>
    <ellipse cx="196" cy="56" rx="24" ry="16" fill="${p.bg2}" transform="rotate(22 196 56)"/>
    <circle cx="100" cy="68" r="13" fill="${p.ink}" opacity=".9"/>
  </g>
  <g transform="translate(930 560) rotate(-38)">
    <rect x="-10" y="-160" width="24" height="200" rx="10" fill="${p.b}"/>
    <rect x="-22" y="-220" width="48" height="66" rx="16" fill="${p.ink}"/>
    <path d="M-22 -156 C-40 -80 -36 -40 -10 0 C10 -40 22 -90 22 -156Z" fill="${p.a}"/>
  </g>
  ${stars(r, 22, p.ink)}
  ${spark(350, 120, 24, p.b, 0.95)}
  ${spark(1000, 150, 16, p.ink, 0.7)}`;
}

function history(p: Palette, r: () => number) {
  return `
  ${stars(r, 26, p.ink)}
  <circle cx="760" cy="300" r="230" fill="${p.a}" opacity=".16"/>
  <circle cx="760" cy="300" r="170" fill="none" stroke="${p.b}" stroke-width="3" opacity=".35"/>
  <g transform="translate(0 0)">
    <path d="M360 610 V340 a310 260 0 0 1 620 0 V610" fill="none" stroke="${p.b}" stroke-width="38" opacity=".85"/>
    <path d="M408 610 V346 a262 212 0 0 1 524 0 V610" fill="none" stroke="${p.ink}" stroke-width="6" opacity=".45"/>
    ${[440, 540, 640, 740, 840, 940].map((x) => `<g><rect x="${x - 22}" y="300" width="44" height="330" fill="${p.a}" opacity=".88"/><rect x="${x - 36}" y="290" width="72" height="22" rx="8" fill="${p.ink}" opacity=".75"/><rect x="${x - 36}" y="616" width="72" height="22" rx="8" fill="${p.ink}" opacity=".75"/><path d="M${x - 8} 322 V600 M${x + 10} 322 V600" stroke="${p.bg1}" stroke-width="4" opacity=".3"/></g>`).join("")}
    <rect x="300" y="634" width="760" height="34" rx="10" fill="${p.ink}" opacity=".82"/>
    <rect x="270" y="668" width="820" height="24" rx="8" fill="${p.a}" opacity=".72"/>
  </g>
  <g transform="translate(180 570)">
    <path d="M0 0 H250 L300 90 H-50Z" fill="${p.bg1}" opacity=".85"/>
    <path d="M60 0 C130 -70 190 -70 240 0" fill="none" stroke="${p.b}" stroke-width="8" stroke-linecap="round"/>
    <circle cx="150" cy="-34" r="18" fill="${p.b}"/>
    <path d="M-50 90 C50 60 180 80 300 90" fill="none" stroke="${p.ink}" stroke-width="6" opacity=".55" stroke-dasharray="4 16" stroke-linecap="round"/>
  </g>
  ${spark(300, 170, 26, p.b, 0.95)}
  ${spark(1040, 190, 16, p.ink, 0.65)}
  ${spark(1030, 540, 12, p.a, 0.8)}`;
}

function philosophy(p: Palette, r: () => number) {
  const tilt = (r() - 0.5) * 4;
  return `
  ${stars(r, 34, p.ink)}
  <circle cx="860" cy="280" r="230" fill="${p.b}" opacity=".14"/>
  <circle cx="860" cy="280" r="150" fill="${p.b}" opacity=".9"/>
  <g transform="translate(600 350) rotate(${tilt})">
    <path d="M-330 -170 L0 -270 L330 -170 Z" fill="${p.soft}" stroke="${p.ink}" stroke-width="5" opacity=".95"/>
    <path d="M-280 -160 H280 V-130 H-280Z" fill="${p.ink}" opacity=".55"/>
    ${[-240, -120, 0, 120, 240]
      .map(
        (x) =>
          `<g><rect x="${x - 30}" y="-130" width="60" height="270" rx="6" fill="${p.a}" opacity=".9"/><path d="M${x - 12} -116 V126 M${x + 12} -116 V126" stroke="${p.bg1}" stroke-width="5" opacity=".28"/><rect x="${x - 44}" y="-140" width="88" height="20" rx="7" fill="${p.ink}" opacity=".72"/><rect x="${x - 44}" y="140" width="88" height="20" rx="7" fill="${p.ink}" opacity=".72"/></g>`,
      )
      .join("")}
    <rect x="-320" y="160" width="640" height="26" rx="8" fill="${p.ink}" opacity=".8"/>
    <rect x="-350" y="186" width="700" height="20" rx="7" fill="${p.a}" opacity=".65"/>
  </g>
  <g transform="translate(250 500) rotate(-8)">
    <path d="M0 0 C80 -30 180 -10 220 40 C150 80 60 62 0 0Z" fill="${p.ink}" opacity=".94"/>
    <path d="M220 40 C280 12 360 16 420 46 C360 78 280 78 220 40Z" fill="${p.ink}" opacity=".8"/>
    <path d="M36 18 C90 4 150 8 190 28 M250 40 C300 28 350 32 392 44" fill="none" stroke="${p.bg1}" stroke-width="5" opacity=".3" stroke-linecap="round"/>
  </g>
  <g transform="translate(1080 560)">
    <circle cx="0" cy="0" r="62" fill="${p.soft}"/>
    <path d="M18 -16 A34 34 0 1 0 18 16" fill="none" stroke="${p.b}" stroke-width="10" stroke-linecap="round"/>
  </g>
  ${spark(250, 160, 24, p.b, 0.95)}
  ${spark(1050, 150, 16, p.ink, 0.65)}
  ${spark(430, 120, 12, p.a, 0.85)}`;
}

function psychology(p: Palette, r: () => number) {
  const nodes = [
    [-50, -90],
    [20, -120],
    [80, -70],
    [100, 0],
    [50, 60],
    [-20, 80],
    [-80, 20],
    [-10, -10],
  ];
  const links: [number, number][] = [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [0, 7], [2, 7], [4, 7], [6, 7], [1, 7],
  ];
  return `
  ${stars(r, 28, p.ink)}
  <circle cx="420" cy="330" r="330" fill="${p.a}" opacity=".1"/>
  <circle cx="960" cy="500" r="220" fill="${p.b}" opacity=".1"/>
  <g transform="translate(600 360)">
    <path d="M-70 -260 C40 -290 150 -230 180 -140 C200 -80 190 -40 230 -10 C250 6 250 36 220 48 C200 58 196 66 200 92 C206 132 170 160 130 160 L110 160 C104 214 80 250 40 264 C22 270 10 258 12 240 C16 206 2 182 -24 172 C-120 138 -190 40 -190 -60 C-190 -180 -140 -246 -70 -260Z" fill="${p.soft}" stroke="${p.ink}" stroke-width="5" opacity=".97"/>
    <g transform="translate(-40 -40)">
      ${links.map(([a, b]) => `<path d="M${nodes[a][0]} ${nodes[a][1]} L${nodes[b][0]} ${nodes[b][1]}" stroke="${p.a}" stroke-width="6" opacity=".6" stroke-linecap="round"/>`).join("")}
      ${nodes.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i === 7 ? 22 : 15}" fill="${i === 7 ? p.b : p.ink}"/>`).join("")}
    </g>
    <circle cx="-30" cy="120" r="16" fill="${p.b}" opacity=".85"/>
    <circle cx="120" cy="-190" r="12" fill="${p.b}" opacity=".85"/>
  </g>
  <g transform="translate(160 560) rotate(-10)">
    <rect x="-60" y="-150" width="200" height="230" rx="26" fill="${p.ink}" opacity=".92"/>
    <rect x="-36" y="-126" width="152" height="182" rx="14" fill="${p.bg1}" opacity=".3"/>
    <path d="M-8 -60 C20 -100 70 -100 98 -60 C70 -20 20 -20 -8 -60Z" fill="${p.a}"/>
    <path d="M-8 -60 H98" stroke="${p.bg1}" stroke-width="5" opacity=".35"/>
    <path d="M24 26 C24 2 70 2 70 26 C70 48 36 48 36 34" fill="none" stroke="${p.b}" stroke-width="9" stroke-linecap="round"/>
  </g>
  ${spark(280, 170, 22, p.b, 0.9)}
  ${spark(1010, 200, 18, p.ink, 0.7)}
  ${spark(1040, 600, 13, p.a, 0.85)}`;
}

function space(p: Palette, r: () => number) {
  const cx = 650 + (r() - 0.5) * 60;
  const cy = 340 + (r() - 0.5) * 30;
  return `
  ${stars(r, 52, p.ink)}
  <circle cx="250" cy="180" r="140" fill="${p.a}" opacity=".08"/>
  <circle cx="1020" cy="560" r="180" fill="${p.b}" opacity=".07"/>
  <g transform="translate(${cx} ${cy}) rotate(${-16 + r() * 10})">
    <ellipse rx="330" ry="96" fill="none" stroke="${p.a}" stroke-width="10" opacity=".55"/>
    <circle r="150" fill="${p.bg2}"/>
    <clipPath id="planetClip"><circle r="150"/></clipPath>
    <g clip-path="url(#planetClip)">
      <path d="M-160 -70 C-90 -110 0 -90 60 -110 C130 -132 170 -100 170 -60 V-20 H-160Z" fill="${p.a}" opacity=".55"/>
      <path d="M-160 30 C-80 0 0 20 70 0 C130 -18 170 10 170 40 V90 C100 120 -40 100 -160 120Z" fill="${p.soft}"/>
      <ellipse cx="20" cy="70" rx="70" ry="26" fill="${p.b}" opacity=".85"/>
      <circle cx="-70" cy="-60" r="22" fill="${p.b}" opacity=".8"/>
    </g>
    <circle r="150" fill="none" stroke="${p.ink}" stroke-width="4" opacity=".35"/>
    <path d="M-330 0 A330 96 0 0 0 330 0" fill="none" stroke="${p.b}" stroke-width="12" opacity=".8"/>
    <circle cx="318" cy="-22" r="14" fill="${p.ink}"/>
  </g>
  <g transform="translate(960 190) rotate(24)">
    <path d="M0 -92 C28 -58 34 4 24 52 H-24 C-34 4 -28 -58 0 -92Z" fill="${p.ink}"/>
    <path d="M-24 52 L-42 96 H-12 L0 62 L12 96 H42 L24 52Z" fill="${p.b}"/>
    <circle cx="0" cy="-14" r="18" fill="${p.bg1}"/>
    <circle cx="0" cy="-14" r="18" fill="none" stroke="${p.a}" stroke-width="5"/>
    <path d="M-24 30 H24" stroke="${p.bg2}" stroke-width="7" opacity=".5"/>
  </g>
  <g transform="translate(230 540)">
    <circle r="74" fill="${p.soft}"/>
    <circle cx="-22" cy="-18" r="16" fill="${p.bg1}" opacity=".45"/>
    <circle cx="24" cy="16" r="24" fill="${p.bg1}" opacity=".35"/>
    <circle r="74" fill="none" stroke="${p.ink}" stroke-width="4" opacity=".35"/>
  </g>
  ${spark(330, 150, 24, p.b, 0.95)}
  ${spark(1090, 420, 16, p.ink, 0.7)}
  ${spark(150, 330, 13, p.a, 0.85)}`;
}

export function coverSvg(category: string, seed: number, title = ""): string {
  const slug = (getCategory(category)?.slug ?? "science") as CategorySlug;
  const p = PALETTES[slug];
  const name = getCategory(slug)?.name ?? "CurioRead";
  const r = rng(seed + 17);
  const artwork = { science, nature, technology, life, art, history, philosophy, psychology, space }[slug](p, r);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 760" width="1200" height="760" role="img" aria-label="${name} cover illustration${title ? ` for ${title.replace(/[<>&"]/g, "")}` : ""}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${p.bg1}"/><stop offset="1" stop-color="${p.bg2}"/></linearGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="${p.bg1}" stop-opacity="0"/><stop offset="1" stop-color="${p.bg1}" stop-opacity=".9"/></linearGradient>
    <pattern id="grain" width="26" height="26" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="${p.ink}" opacity=".11"/></pattern>
  </defs>
  <rect width="1200" height="760" fill="url(#bg)"/>
  <rect width="1200" height="760" fill="url(#grain)"/>
  ${artwork}
  <rect y="480" width="1200" height="280" fill="url(#fade)"/>
  <g transform="translate(64 68)">
    <circle cx="20" cy="20" r="20" fill="${p.b}"/>
    <path d="M29 13 A11 11 0 1 0 29 27" fill="none" stroke="${p.bg1}" stroke-width="5" stroke-linecap="round"/>
    <text x="54" y="27" font-family="Manrope, Helvetica, Arial, sans-serif" font-size="23" font-weight="700" letter-spacing="3.5" fill="${p.ink}">CURIOREAD</text>
  </g>
  <text x="64" y="694" font-family="Fraunces, Georgia, 'Times New Roman', serif" font-size="58" font-weight="700" fill="${p.ink}" letter-spacing="-.5">${name} ${spark(0, 0, 0, p.b)}</text>
  <g transform="translate(1064 660)">
    <circle cx="56" cy="20" r="20" fill="none" stroke="${p.ink}" stroke-width="2" opacity=".35"/>
    <path d="M64 12 l-16 8 l16 8" fill="none" stroke="${p.b}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;
}
