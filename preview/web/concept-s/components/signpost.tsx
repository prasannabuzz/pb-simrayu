import { useId } from 'react';

/** The footer's drawing: the official logo in white, as tall as a signpost, with our own travellers, bird and hill plants around it.
 *  The logo's outlines are copied from brand/logo/simrayu-horizontal-mono-white-transparent.svg and must not be redrawn. Its baseline is y 88. */
const word = 'M142.95 88.77Q136.72 88.77 132.13 86.88Q127.55 84.99 123.77 80.93L131.68 72.95Q134.27 75.68 137.21 77.12Q140.15 78.55 143.86 78.55Q147.01 78.55 148.72 77.47Q150.44 76.38 150.44 74.49Q150.44 72.74 149.18 71.59Q147.92 70.43 145.86 69.56Q143.79 68.68 141.31 67.88Q138.82 67.07 136.33 65.91Q133.85 64.76 131.78 63.08Q129.72 61.4 128.46 58.88Q127.2 56.36 127.2 52.65Q127.2 47.89 129.47 44.53Q131.75 41.17 135.81 39.35Q139.87 37.53 145.26 37.53Q150.65 37.53 155.2 39.35Q159.75 41.17 162.69 44.39L154.71 52.3Q152.47 50.06 150.16 48.94Q147.85 47.82 145.12 47.82Q142.53 47.82 141.06 48.73Q139.59 49.64 139.59 51.32Q139.59 53 140.85 54.05Q142.11 55.1 144.18 55.9Q146.24 56.71 148.73 57.55Q151.21 58.39 153.66 59.51Q156.11 60.63 158.18 62.38Q160.24 64.13 161.5 66.79Q162.76 69.45 162.76 73.23Q162.76 80.65 157.55 84.71Q152.33 88.77 142.95 88.77Z M168.43 88V38.37H180.96V88Z M189.08 88V38.37H198.11L214.98 63.92L231.85 38.37H240.88V88H228.49V62.59L219.04 76.8H210.92L201.54 62.59V88ZM249.21 88V54.75H255.51V58.6Q255.79 58.18 256.07 57.83Q259.01 54.05 264.54 54.05Q267.06 54.05 269.09 54.92Q271.12 55.8 272.87 57.83L268.74 62.1Q267.69 60.98 266.43 60.49Q265.17 60 263.49 60Q259.99 60 257.75 62.24Q255.51 64.48 255.51 69.03V88Z M292.33 88.7Q287.78 88.7 284.07 86.43Q280.36 84.15 278.23 80.23Q276.09 76.31 276.09 71.41Q276.09 66.51 278.23 62.59Q280.36 58.67 284.04 56.36Q287.71 54.05 292.33 54.05Q296.11 54.05 299.12 55.59Q301.71 56.99 303.39 59.3V54.75H309.76V88H303.39V83.52Q301.71 85.76 299.19 87.09Q296.18 88.7 292.33 88.7ZM293.38 82.75Q298.07 82.75 300.94 79.56Q303.81 76.38 303.81 71.41Q303.81 67.98 302.52 65.42Q301.22 62.87 298.84 61.44Q296.46 60 293.31 60Q290.16 60 287.75 61.47Q285.33 62.94 283.97 65.5Q282.6 68.05 282.6 71.34Q282.6 74.7 283.97 77.25Q285.33 79.81 287.78 81.28Q290.23 82.75 293.38 82.75Z M319.98 101.93 328.17 85.13 315.08 54.75H322.08L331.67 78.34L341.82 54.75H348.82L333.28 88.28L326.98 101.93Z M367.65 88.7Q363.52 88.7 360.27 86.84Q357.01 84.99 355.19 81.7Q353.37 78.41 353.37 74.07V54.75H359.67V73.79Q359.67 76.52 360.62 78.52Q361.56 80.51 363.38 81.56Q365.2 82.61 367.65 82.61Q371.36 82.61 373.46 80.27Q375.56 77.92 375.56 73.79V54.75H381.86V74.07Q381.86 78.41 380.04 81.7Q378.22 84.99 375.04 86.84Q371.85 88.7 367.65 88.7Z';
const deep = '#005f35', leaf = '#01924f', fresh = '#6dc863', pink = '#d6456b', marigold = '#f7983e', hair = '#2b1d1a';

type At = { x: number; y?: number; s?: number; r?: number };
const at = ({ x, y = 88, s = 1, r = 0 }: At) => `translate(${x} ${y}) rotate(${r}) scale(${s})`;
const Blade = ({ dark = deep, light = leaf, ...p }: At & { dark?: string; light?: string }) => <g transform={at(p)}><path d="M0 0C-8-8-8-22 0-32 8-22 8-8 0 0Z" fill={light} /><path d="M0 0C8-8 8-22 0-32Z" fill={dark} /></g>;
const Fern = ({ fill = leaf, ...p }: At & { fill?: string }) => <g transform={at(p)} fill={fill}>{[-74, -50, -27, -6, 16, 38, 60, 80].map((a, i) => <path key={a} transform={`rotate(${a}) scale(${i % 2 ? 1 : 0.84})`} d="M0 0C-1.6-6-1.2-12 0-17 1.2-12 1.6-6 0 0Z" />)}</g>;
const Rock = (p: At) => <g transform={at(p)}><path d="M-11 0-8.5-7-2-10.5 5-8.5 9.5-3 11 0Z" fill="#8b98a1" /><path d="M-2-10.5 5-8.5 9.5-3 11 0H1.5L3-5Z" fill="#65737d" /></g>;
const Mound = ({ x, w, h, fill }: { x: number; w: number; h: number; fill: string }) => <path d={`M${x} 88C${x + w * 0.2} ${88 - h * 1.3} ${x + w * 0.8} ${88 - h * 1.3} ${x + w} 88Z`} fill={fill} />;
const Marigold = (p: At) => <g transform={at(p)}><path d="M0 0C-.6-4 .5-7 0-11" stroke={deep} strokeWidth="0.9" fill="none" /><path d="M0-3C-3-3.5-4-5.5-4-7-1.8-6.8-.3-5.5 0-3Z" fill={leaf} />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <circle key={a} cx={2 * Math.round(Math.cos(a * Math.PI / 180) * 100) / 100} cy={-12 + 2 * Math.round(Math.sin(a * Math.PI / 180) * 100) / 100} r="1.35" fill={marigold} />)}<circle cy="-12" r="1.7" fill="#ffc06b" /></g>;
/** Rhododendron, Nepal's national flower. */
const Bloom = (p: At) => <g transform={at(p)}>{[-100, -60, 60, 100].map((a) => <path key={a} transform={`rotate(${a})`} d="M0 0C-2.6-4-2-8.5 0-11 2-8.5 2.6-4 0 0Z" fill={deep} />)}{[[-3, -1.5], [3, -1.5], [0, -4.6], [0, 0.6]].map(([x, y]) => <g key={`${x}${y}`} transform={`translate(${x} ${y})`}>{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} transform={`rotate(${a})`} cy="-1.7" rx="1.3" ry="1.8" fill={pink} />)}<circle r="0.9" fill="#ffd3dd" /></g>)}</g>;

/** Sits on the second bar with his feet on the first, reading his phone. */
const Traveller = () => (
  <g strokeLinecap="round" strokeLinejoin="round" fill="none">
    <rect x="37.8" y="32.5" width="8" height="17.5" rx="3.2" fill={pink} /><path d="M40.5 40.5h5.3" stroke="#a92e50" strokeWidth="1.2" />
    <path d="M35 47.4 22.6 47 20.8 61.5" stroke="#223a5c" strokeWidth="4.8" /><path d="M22.9 62.3v3.7h-8.4c0-2.2 2.4-2.4 4.3-3.9Z" fill="#7a3b2a" />
    <path d="M27.6 50C27 43 27.3 36.5 30.4 33.4 33 31.2 37.4 31.3 39 34.4 40.8 38 40.7 44.5 40 50Z" fill={marigold} />
    <path d="M35.6 47.6 19.6 46.8 15.4 61.5" stroke="#31517f" strokeWidth="4.8" /><path d="M17.5 62.3v3.7H9c0-2.2 2.4-2.4 4.3-3.9Z" fill="#8f4a35" />
    <path d="M34 33.5V27.5" stroke="#b87850" strokeWidth="3.8" />
    <g transform="translate(0 2.2)">
    <path d="M28.5 20.5C28.2 22 27.3 23.2 27.1 24c-.1.5.9.6 1 .9.2 1.2.2 3.3 1.7 3.7 2 .5 5.7-.2 6.7-3.6V19h-8Z" fill="#d1936a" />
    <path d="M28.3 20.4c2.6.4 5 .3 5.4 2.6.2 1.2 1 2 1.2 4.6 2.2-.8 3.7-3 3.5-7.6Z" fill={hair} /><circle cx="34.3" cy="23.7" r="1.1" fill="#d1936a" />
    <path d="M27.7 20.6C27.5 16 28.6 14 33 12.6c4 .3 5.8 3 5.7 7.6-3.6 1.2-7.5 1.2-11 .4Z" fill={pink} /><path d="m29.3 18 1.6-1.9 1.6 1.9 1.6-1.9 1.6 1.9 1.6-1.9" stroke="#ffd3dd" strokeWidth="0.7" />
    <path d="M29.3 22.9c.4.4.9.4 1.3.1M29.2 26.5c.6.5 1.4.4 1.9-.1" stroke={hair} strokeWidth="0.55" />
    </g>
    <path d="M35.6 35.8 32.8 43.2 26 39.8" stroke="#df7d22" strokeWidth="3.7" /><rect x="22.7" y="33.6" width="1.5" height="6.4" rx="0.6" transform="rotate(-16 23.4 37)" fill={hair} /><circle cx="24.7" cy="39" r="1.5" fill="#d1936a" />
  </g>
);
/** Looks out of the u. Drawn behind the letter; only her arms come in front of it. */
const Friend = () => (
  <g strokeLinecap="round" strokeLinejoin="round" fill="none">
    <path d="M361.8 45C360.5 37 363.5 33.3 368 33.3s7.8 4 7.2 10.2c-.3 4 1.8 6.8 1.3 11.5h-14Z" fill={hair} /><circle cx="372.8" cy="33" r="3" fill={hair} />
    <path d="M358 78V60.5c0-5.5 4-8 9.7-8s9.8 2.5 9.8 8V78c0 5-4 7-9.8 7s-9.7-2-9.7-7Z" fill="#1d7f92" /><path d="M365.3 54v-6h5.2v6c-1.5 2-3.8 2-5.2 0Z" fill="#a9673f" />
    <path d="M362.8 40.5c-.2 1.5-1 2.7-1.2 3.4-.1.5.7.6.8 1 .2 1.7.5 3.8 2.2 4.3 2.3.6 6-.2 6.8-4.7.4-2.4.2-4-.3-5.5-2.8.9-5.8.8-8.3 1.5Z" fill="#c27f55" />
    <path d="M362.4 41.2c3.6-.2 6.6-1.6 8-4.2.7 2 1.2 3.9 2.6 5.2.7-5.5-1.4-8.2-5-8.2s-5.7 2.6-5.6 7.2Z" fill={hair} />
    <path d="M364 43.3c.4.4.9.4 1.3.1M364.2 46.7c.7.6 1.6.5 2.2-.2" stroke={hair} strokeWidth="0.55" /><circle cx="370.9" cy="46" r="0.7" fill={marigold} />
    <path d="M361.5 54.2c3.5 3.5 9 3.5 12.6 0l1.3 2.5c-4.4 4-10.8 4-15.2 0Z" fill={marigold} /><path d="M363.8 58.5 362.9 68l3.5.6 1-9.3Z" fill="#df7d22" />
  </g>
);
const Arms = () => <g strokeLinecap="round" strokeLinejoin="round" fill="none"><path d="M374.9 58.5 382.4 53.6 383.2 45.5" stroke="#176c7d" strokeWidth="3.7" /><path d="M383.3 43.5V39.5" stroke="#c27f55" strokeWidth="2.3" /><path d="M383.3 40.2 381.6 36.9M383.3 40 383.2 36M383.4 40 385 36.7M382.9 41.5 380.7 40" stroke="#c27f55" strokeWidth="1" /></g>;
/** The Himalayan monal, Nepal's national bird. */
const Monal = (p: At) => <g transform={at(p)}><path d="M3-6.5 16.5-3.6 15.8-.7 4-2.5Z" fill="#b5622b" /><path d="M-7-9C-7-2.5 1-.8 6-4 9-6.2 7.5-10.5 2-12.2-2-13.2-7-12.5-7-9Z" fill="#2d3f8f" /><path d="M-2.5-9.5C2-11.5 7-9 10-4.3 5-3.2-1-4-2.5-9.5Z" fill="#1d8a8f" /><path d="M-.5-8.8C2.5-9.5 5.5-8 7.6-5.3" stroke="#7fd0c8" strokeWidth="0.6" fill="none" /><path d="M-7-9.5C-8-13-7.3-16-5-17.5-2-17 0-14 2.2-12.2-.5-9.5-4-8.3-7-9.5Z" fill="#d9772b" /><circle cx="-5.4" cy="-17.3" r="2.6" fill={leaf} /><path d="m-7.7-17.9-3 1.7 3.2.3Z" fill="#5b5148" /><circle cx="-6" cy="-17.7" r="0.85" fill="#bfe3f5" /><circle cx="-6.1" cy="-17.7" r="0.45" fill={hair} /><g stroke={leaf} strokeWidth="0.5">{[[-5.4, -24], [-3.3, -23.6], [-1.6, -22.4]].map(([x, y]) => <g key={x}><path d={`M-4.7-19.3 ${x} ${y}`} /><circle cx={x} cy={y} r="0.55" fill="#1d8a8f" /></g>)}</g><path d="M-1.5-2.5V0M1.5-2.5V0" stroke="#5b5148" strokeWidth="0.7" /></g>;

export function Signpost({ className }: { className?: string }) {
  const vein = useId();
  return (
    <svg role="img" aria-label="SIMrayu" viewBox="-16 -8 418 118" className={className}>
      <path d="M-10 88 22 68 58 47l14 10 18-15 28 24 20-9 34-29 18 15 14-10 34 30 26-13 32 22 26-14 30-24 20 18 28 32Z" fill="#b5d5e6" />
      <Mound x={-14} w={60} h={13} fill={fresh} /><Mound x={92} w={52} h={15} fill={fresh} /><Mound x={150} w={70} h={9} fill={fresh} /><Mound x={234} w={64} h={12} fill={fresh} /><Mound x={300} w={60} h={9} fill={fresh} /><Mound x={350} w={50} h={13} fill={fresh} />
      <Blade x={2} s={0.95} r={-34} /><Blade x={6} s={0.8} r={-8} light={fresh} dark={leaf} /><Fern x={42} s={0.9} fill={deep} />
      <Blade x={106} s={1.1} r={-14} /><Blade x={112} s={1.2} r={16} light={fresh} dark={leaf} /><Blade x={120} s={0.8} r={44} />
      <Blade x={184} s={0.85} r={8} /><Fern x={214} s={1.3} fill={deep} /><Fern x={243} s={0.85} fill={deep} /><Blade x={266} s={0.75} r={18} /><Blade x={262} s={0.6} r={-18} light={fresh} dark={leaf} />
      <Blade x={312} s={0.7} r={6} light={fresh} dark={leaf} /><Fern x={346} s={1.2} fill={deep} /><Blade x={383} s={0.95} r={34} /><Blade x={380} s={0.8} r={12} light={fresh} dark={leaf} />
      <Friend />
      <rect x="-14" y="87.5" width="414" height="5" rx="2.5" fill="#b48a68" /><path d="M-11.5 90.5h409" stroke="#8d684b" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
      <mask id={vein} maskUnits="userSpaceOnUse" x="60" y="-2" width="46" height="92"><path d="M60-2h46v92H60Z" fill="#fff" /><path d="M85 11C79.5 31 75.5 56 73.6 78" stroke="#000" strokeWidth="2.1" strokeLinecap="round" fill="none" /></mask>
      <g fill="#fff"><rect y="66" width="15" height="21.5" rx="3.4" /><rect x="23.25" y="50" width="14.5" height="37.5" rx="3.4" /><rect x="46.5" y="33" width="14.5" height="54.5" rx="3.4" /><path d="M87.5 0C70 21 62.5 58 71 87.5 91.5 77 100.5 40 87.5 0Z" mask={`url(#${vein})`} /><path d={word} /></g>
      <Traveller /><Arms /><Monal x={236} y={38.4} s={0.95} />
      <Rock x={-4} s={0.8} /><Fern x={6} s={0.55} /><Marigold x={19} s={0.8} /><Rock x={99} s={0.9} /><Bloom x={111} y={74} s={1.05} /><Bloom x={119.5} y={81} s={0.75} /><Marigold x={165.5} s={0.85} /><Fern x={184.5} s={0.5} /><Rock x={243} s={0.6} /><Marigold x={262} s={0.75} /><Marigold x={267.5} s={0.95} /><Fern x={347} s={0.5} /><Rock x={391} s={0.7} /><Bloom x={385.5} y={82} s={0.7} />
    </svg>
  );
}
