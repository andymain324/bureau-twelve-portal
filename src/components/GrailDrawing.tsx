import type { GrailDial, GrailDrawingStyle, GrailMetal } from "@/lib/types";

// The Grail, drawn in line while we look for it and in colour once it is found. Six shapes cover most
// watches; none copies a particular maker's design. Angles are in degrees clockwise from twelve.

const CX = 200;
const CY = 280;
const LINE = "#cdb699";

const DIALS: Record<GrailDial, { face: string; inner: string; ink: string; strap: string }> = {
  blue: { face: "#1a3769", inner: "#162f5b", ink: "#efe6d6", strap: "#1c2f4a" },
  black: { face: "#1b1b1a", inner: "#2b2a28", ink: "#efe6d6", strap: "#2a2522" },
  silver: { face: "#e9e4d8", inner: "#dcd5c5", ink: "#2b2a28", strap: "#2a2522" },
  green: { face: "#1f4a38", inner: "#193d2e", ink: "#efe6d6", strap: "#3a2a20" },
  champagne: { face: "#d9bf93", inner: "#ccb084", ink: "#33291c", strap: "#4a3323" },
  brown: { face: "#4d3324", inner: "#3f291c", ink: "#efe6d6", strap: "#33221a" },
  grey: { face: "#5b5e61", inner: "#4d5053", ink: "#efe6d6", strap: "#2f3032" },
};
const METALS: Record<GrailMetal, string> = { steel: "#7f8488", gold: "#b3924f", rose: "#b07f63" };

const r1 = (n: number) => Math.round(n * 10) / 10;
function at(r: number, deg: number, cx = CX, cy = CY): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180;
  return [r1(cx + r * Math.cos(a)), r1(cy + r * Math.sin(a))];
}
const seg = (from: number, to: number, deg: number, cx = CX, cy = CY) => `M${at(from, deg, cx, cy).join(" ")}L${at(to, deg, cx, cy).join(" ")}`;
const ring = (n: number, from: (i: number) => number, to: number, cx = CX, cy = CY, skip: (i: number) => boolean = () => false) =>
  Array.from({ length: n }, (_, i) => (skip(i) ? "" : seg(from(i), to, (i * 360) / n, cx, cy))).join("");

/** A leaf-shaped hand: a thin stem that swells, then comes to a point. */
function leaf(deg: number, length: number, width: number) {
  const base = at(length * 0.32, deg);
  const tip = at(length, deg);
  const mid = at(length * 0.62, deg);
  const l = at(width, deg - 90, ...mid);
  const r = at(width, deg + 90, ...mid);
  return `M${base.join(" ")}Q${l.join(" ")} ${tip.join(" ")}Q${r.join(" ")} ${base.join(" ")}Z`;
}

export function GrailDrawing({
  drawing,
  dial,
  metal,
  found,
  className = "",
}: {
  drawing: GrailDrawingStyle;
  dial: GrailDial;
  metal: GrailMetal;
  /** In colour, once it is theirs. */
  found: boolean;
  className?: string;
}) {
  const c = DIALS[dial];
  // On the dark ground the outline stays light; marks on the dial follow the dial.
  const edge = found ? "#efe6d6" : LINE;
  const ink = found ? c.ink : LINE;
  const fill = (colour: string) => (found ? colour : "none");
  const caseFill = fill(METALS[metal]);
  const face = fill(c.face);
  const inner = fill(c.inner);
  const solid = { fill: ink, stroke: "none" };
  const numerals = (list: number[], r: number, size: number) =>
    list.map((h) => {
      const [x, y] = at(r, h * 30);
      return (
        <text key={h} x={x} y={y + size * 0.36} textAnchor="middle" fontSize={size} {...solid} className="font-serif">
          {h}
        </text>
      );
    });
  const batons = (skip: number[], from: number, to: number) =>
    Array.from({ length: 12 }, (_, i) => i + 1)
      .filter((h) => !skip.includes(h))
      .map((h) => <path key={h} d={seg(from, to, h * 30)} strokeWidth={h % 3 ? 4 : 6} />);
  const subdial = (deg: number, r: number, size: number, hand: number) => {
    const [x, y] = at(r, deg);
    return (
      <g key={deg}>
        <circle cx={x} cy={y} r={size} strokeWidth={1.2} fill={inner} />
        <path d={ring(60, (i) => (i % 5 ? size - 6 : size - 10), size - 3, x, y)} strokeWidth={0.6} />
        <path d={`${seg(-size * 0.22, size * 0.68, hand, x, y)}`} strokeWidth={1.2} />
        <circle cx={x} cy={y} r={2.6} {...solid} />
      </g>
    );
  };
  const minutes = (
    <>
      <path d={ring(60, () => 122, 128)} strokeWidth={0.6} />
      <path d={ring(12, () => 122, 128)} strokeWidth={1.5} />
      <circle cx={CX} cy={CY} r={128} strokeWidth={0.6} />
      <circle cx={CX} cy={CY} r={122} strokeWidth={0.6} />
    </>
  );
  const hands = (hour = 304, minute = 47, reach = 88) => (
    <>
      <path d={`${seg(0, 26, hour)}${seg(0, 30, minute)}`} strokeWidth={2} />
      <path d={leaf(hour, 70, 9) + leaf(minute, reach, 7.5)} {...solid} />
      <circle cx={CX} cy={CY} r={6} {...solid} />
    </>
  );

  if (drawing === "rectangular") {
    const hourLines = Array.from({ length: 12 }, (_, i) => {
      const a = ((i * 30 - 90) * Math.PI) / 180;
      const [cos, sin] = [Math.cos(a), Math.sin(a)];
      const reach = (w: number, h: number) => Math.min(Math.abs(cos) > 1e-6 ? w / Math.abs(cos) : 1e9, Math.abs(sin) > 1e-6 ? h / Math.abs(sin) : 1e9);
      const [from, to] = [reach(54, 82), reach(76, 112)];
      return `M${r1(CX + cos * from)} ${r1(CY + sin * from)}L${r1(CX + cos * to)} ${r1(CY + sin * to)}`;
    }).join("");
    return (
      <svg viewBox="20 0 360 560" fill="none" stroke={edge} strokeLinejoin="round" className={className} aria-hidden>
        <path d="M140 122C137 80 138 40 142 0H258C262 40 263 80 260 122ZM140 438C137 480 138 520 142 560H258C262 520 263 480 260 438Z" strokeWidth={1.4} fill={fill(c.strap)} />
        <path d="M149 0C146 40 145 80 148 116M251 0C254 40 255 80 252 116M149 560C146 520 145 480 148 444M251 560C254 520 255 480 252 444" strokeWidth={0.8} strokeDasharray="6 5" />
        <path d="M309 268h9q9 0 9 12t-9 12h-9Z" strokeWidth={1.3} fill={caseFill} />
        <path d="M91 98q0 -8 8 -8h14q8 0 8 8v14H279v-14q0 -8 8 -8h14q8 0 8 8V462q0 8 -8 8h-14q-8 0 -8 -8v-14H121v14q0 8 -8 8H99q-8 0 -8 -8Z" strokeWidth={1.5} fill={caseFill} />
        <g stroke={ink}>
          <rect x={117} y={160} width={166} height={240} rx={3} strokeWidth={1.3} fill={face} stroke={edge} />
          <rect x={146} y={196} width={108} height={168} strokeWidth={0.7} />
          <rect x={151} y={201} width={98} height={158} strokeWidth={0.7} />
          <path d={hourLines} strokeWidth={4} />
          {hands(304, 47, 60)}
        </g>
      </svg>
    );
  }

  const bezel = drawing === "diver" || drawing === "gmt";
  const pushers = drawing === "chronograph";
  return (
    <svg viewBox="20 0 360 560" fill="none" stroke={edge} strokeLinejoin="round" className={className} aria-hidden>
      <path d="M142 142C138 90 140 40 146 0H254C260 40 262 90 258 142M142 418C138 470 140 520 146 560H254C260 520 262 470 258 418" strokeWidth={1.3} fill={fill(c.strap)} />
      <path d="M152 0C147 45 146 90 150 128M248 0C253 45 254 90 250 128M152 560C147 515 146 470 150 432M248 560C253 515 254 470 250 432" strokeWidth={0.8} strokeDasharray="6 5" />
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sy) => (
          <path
            key={`${sx}${sy}`}
            d={`M${CX + sx * 110} ${CY + sy * 108}C${CX + sx * 98} ${CY + sy * 132} ${CX + sx * 86} ${CY + sy * 152} ${CX + sx * 80} ${CY + sy * 172}L${CX + sx * 60} ${CY + sy * 170}L${CX + sx * 58} ${CY + sy * 138}`}
            strokeWidth={1.3}
            fill={caseFill}
          />
        )),
      )}
      <path d="M352 264h10q7 0 7 6v20q0 6 -7 6h-10" strokeWidth={1.3} fill={caseFill} />
      <path d="M355 268H368M355 273H368M355 278H368M355 283H368M355 288H368M355 293H368" strokeWidth={0.8} />
      {pushers &&
        [-32, 32].map((a) => (
          <g key={a} transform={`rotate(${a} ${CX} ${CY})`}>
            <path d="M352 274h9v12h-9M361 270h8v20h-8Z" strokeWidth={1.3} fill={caseFill} />
          </g>
        ))}
      <circle cx={CX} cy={CY} r={154} strokeWidth={1.5} fill={caseFill} />

      <g stroke={ink}>
        {bezel ? (
          <>
            <circle cx={CX} cy={CY} r={149} strokeWidth={0.8} fill={face} stroke={edge} />
            {drawing === "diver" ? (
              <>
                <path d={`M${at(145, -4).join(" ")}L${at(145, 4).join(" ")}L${at(132, 0).join(" ")}Z`} {...solid} />
                <path d={ring(60, () => 136, 143, CX, CY, (i) => i === 0 || i > 15 || i % 5 === 0)} strokeWidth={0.9} />
                <path d={ring(12, () => 132, 144, CX, CY, (i) => i === 0)} strokeWidth={4} />
              </>
            ) : (
              <>
                <path
                  d={`M${at(149, 90).join(" ")}A149 149 0 0 1 ${at(149, 270).join(" ")}L${at(128, 270).join(" ")}A128 128 0 0 0 ${at(128, 90).join(" ")}Z`}
                  strokeWidth={0.8}
                  fill={ink}
                  fillOpacity={0.2}
                />
                {Array.from({ length: 11 }, (_, i) => (i + 1) * 2).map((h) => {
                  const [x, y] = at(138.5, h * 15);
                  return (
                    <text key={h} x={x} y={y + 5} textAnchor="middle" fontSize={14} {...solid} className="font-serif" transform={`rotate(${h * 15} ${x} ${y})`}>
                      {h}
                    </text>
                  );
                })}
                <path d={`M${at(145, -4).join(" ")}L${at(145, 4).join(" ")}L${at(133, 0).join(" ")}Z`} {...solid} />
              </>
            )}
            <circle cx={CX} cy={CY} r={127} strokeWidth={1.2} fill={face} stroke={edge} />
            <path d={ring(60, (i) => (i % 5 ? 119 : 116), 123)} strokeWidth={0.7} />
            {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => {
              const [x, y] = at(99, h * 30);
              if (h === 12) return <path key={h} d={`M${at(108, -7).join(" ")}L${at(108, 7).join(" ")}L${at(86, 0).join(" ")}Z`} strokeWidth={1.2} fill={found ? ink : "none"} />;
              if (h % 3 === 0) return <path key={h} d={seg(86, 108, h * 30)} strokeWidth={9} />;
              return <circle key={h} cx={x} cy={y} r={8} strokeWidth={1.2} fill={found ? ink : "none"} />;
            })}
          </>
        ) : (
          <>
            <circle cx={CX} cy={CY} r={146} strokeWidth={0.8} stroke={edge} />
            <circle cx={CX} cy={CY} r={134} strokeWidth={1.3} fill={face} stroke={edge} />
            {minutes}
          </>
        )}

        {drawing === "classic" && (
          <>
            {numerals([1, 2, 3, 4, 5, 6, 9, 10, 11, 12], 101, 27)}
            {subdial(228, 66, 40, 130)}
            {hands()}
          </>
        )}
        {drawing === "chronograph" && (
          <>
            {batons([3, 6, 9], 98, 115)}
            {subdial(270, 62, 33, 320)}
            {subdial(90, 62, 33, 40)}
            {subdial(180, 62, 33, 200)}
            {hands(304, 47, 96)}
            <path d={seg(-30, 116, 14)} strokeWidth={1.4} />
            <circle cx={at(-24, 14)[0]} cy={at(-24, 14)[1]} r={5} strokeWidth={1.4} fill={found ? ink : "none"} />
          </>
        )}
        {drawing === "calendar" && (
          <>
            {batons([6], 98, 115)}
            <path d={`M${CX - 44} ${CY - 46}h38v18h-38ZM${CX + 6} ${CY - 46}h38v18h-38Z`} strokeWidth={1.1} fill={inner} />
            <circle cx={CX} cy={CY + 64} r={40} strokeWidth={1.2} fill={inner} />
            <path d={ring(31, () => 34, 38, CX, CY + 64)} strokeWidth={0.8} />
            <path
              d={`M${CX - 29} ${CY + 66}A29 29 0 0 1 ${CX + 29} ${CY + 66}A10 10 0 0 0 ${CX + 9} ${CY + 66}H${CX - 9}A10 10 0 0 0 ${CX - 29} ${CY + 66}Z`}
              strokeWidth={1.1}
              fill={fill("#22365c")}
            />
            <circle cx={CX} cy={CY + 52} r={9} fill={found ? "#e9d9c2" : LINE} stroke="none" />
            {hands(304, 47, 92)}
          </>
        )}
        {bezel && (
          <>
            {drawing === "gmt" && (
              <>
                <path d={seg(0, 96, 128)} strokeWidth={1.8} />
                <path d={`M${at(112, 128).join(" ")}L${at(96, 122).join(" ")}L${at(96, 134).join(" ")}Z`} strokeWidth={1.2} fill={found ? ink : "none"} />
              </>
            )}
            {hands(304, 47, 94)}
          </>
        )}
      </g>
    </svg>
  );
}
