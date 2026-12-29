import type { HeroDef } from '../game/types';

/**
 * Original vector hero portraits, painted per hero/class in SVG:
 * unique silhouette (hoods, crowns, robot visor, ethereal wisps…),
 * layered armor/robe with gem accents, class weaponry, synergy emblem,
 * starfield backdrop and a soft rim light. Replaces emoji placeholders
 * in hero cards, the cinematic inspector and the summon reveal.
 */
export default function HeroPortrait({ hero, large = false }: { hero: HeroDef; large?: boolean }) {
  const c = hero.color;
  const cls = hero.heroClass;
  const gid = `hp-${hero.id}`;
  const SKIN_OVERRIDES: Record<string, string> = { 'the-titan': '#a87fb8', elderbark: '#7a5a38', 'bandit-r9': '#a9835f', 'wile-trickster': '#9fb8d8', aegis: '#8a5a3b' };
  const skin = SKIN_OVERRIDES[hero.id] ?? ['#f2c29b', '#c98d5f', '#8a5a3b', '#e8b48c', '#a9714b'][hash(hero.id) % 5];
  const hair = ['#2b2118', '#5b3a1e', '#b8b0a4', '#7c2d12', '#334155', '#6d28d9'][hash(hero.id + 'h') % 6];
  const isRobot = hero.id === 'orun';
  const isCosmic = hero.rarity === 'Cosmic' || hero.rarity === 'Mythic';
  const bulky = cls === 'Warrior' || cls === 'Defender' || cls === 'Commander';
  const robe = cls === 'Mage' || cls === 'Support';
  const hood = cls === 'Assassin' || hero.id === 'the-archivist';

  return (
    <svg viewBox="0 0 200 240" className={`hero-svg ${large ? 'hero-svg--large' : ''}`} role="img" aria-label={`${hero.name} portrait`}>
      <defs>
        <radialGradient id={`${gid}-bg`} cx="50%" cy="32%" r="85%">
          <stop offset="0%" stopColor={c} stopOpacity="0.55" />
          <stop offset="55%" stopColor="#141b3d" />
          <stop offset="100%" stopColor="#070b1d" />
        </radialGradient>
        <linearGradient id={`${gid}-armor`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={c} />
          <stop offset="55%" stopColor="#2a3352" />
          <stop offset="100%" stopColor="#141a30" />
        </linearGradient>
        <linearGradient id={`${gid}-cloth`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={c} stopOpacity="0.85" />
          <stop offset="100%" stopColor="#10162c" />
        </linearGradient>
        <radialGradient id={`${gid}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={c} stopOpacity="0.9" />
          <stop offset="100%" stopColor={c} stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="200" height="240" fill={`url(#${gid}-bg)`} />
      {/* starfield + distant planet */}
      {stars(hero.id).map(([x, y, r, o], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#ffffff" opacity={o} />
      ))}
      <circle cx="168" cy="38" r="17" fill="none" stroke={c} strokeWidth="1.6" opacity="0.55" />
      <circle cx="168" cy="38" r="7" fill={c} opacity="0.35" />
      <ellipse cx="168" cy="38" rx="27" ry="7" fill="none" stroke={c} strokeWidth="1.3" opacity="0.5" transform="rotate(-18 168 38)" />

      {/* aura */}
      <ellipse cx="100" cy="128" rx="72" ry="86" fill={`url(#${gid}-glow)`} opacity="0.5" />
      {/* v6: floor shadow + hero-color halo ring ground the figure; sparkles for high rarity */}
      <ellipse cx="100" cy="223" rx="58" ry="12" fill="#000000" opacity="0.42" />
      <ellipse cx="100" cy="221" rx="58" ry="12" fill="none" stroke={c} strokeWidth="1.4" opacity="0.35" />
      <circle cx="100" cy="94" r="67" fill="none" stroke={c} strokeWidth="1.2" opacity="0.26" strokeDasharray="3 7" />
      {(hero.rarity === 'Legendary' || hero.rarity === 'Mythic' || hero.rarity === 'Cosmic') && (
        <g stroke={c} strokeWidth="1.6" opacity="0.8" strokeLinecap="round">
          <path d="M36 40 v14 M29 47 h14" />
          <path d="M164 118 v12 M158 124 h12" />
        </g>
      )}
      {isCosmic && (
        <g opacity="0.85">
          <ellipse cx="100" cy="52" rx="34" ry="9" fill="none" stroke={c} strokeWidth="2" />
          <ellipse cx="100" cy="52" rx="22" ry="6" fill={c} opacity="0.35" />
        </g>
      )}

      {/* cape / robe back layer */}
      {(bulky || cls === 'Commander') && (
        <path d="M52 96 Q100 74 148 96 L160 226 Q100 204 40 226 Z" fill={`url(#${gid}-cloth)`} opacity="0.9" />
      )}
      {robe && (
        <path d="M58 92 Q100 70 142 92 L154 230 100 214 46 230 Z" fill={`url(#${gid}-cloth)`} opacity="0.92" />
      )}

      {/* shoulders / pauldrons */}
      {bulky ? (
        <g>
          <ellipse cx="52" cy="104" rx="24" ry="19" fill={`url(#${gid}-armor)`} stroke={c} strokeWidth="1.6" />
          <ellipse cx="148" cy="104" rx="24" ry="19" fill={`url(#${gid}-armor)`} stroke={c} strokeWidth="1.6" />
          <path d="M32 96 Q52 82 72 96" fill="none" stroke="#e2e8f0" strokeWidth="2" opacity="0.6" />
          <path d="M128 96 Q148 82 168 96" fill="none" stroke="#e2e8f0" strokeWidth="2" opacity="0.6" />
        </g>
      ) : (
        <g>
          <ellipse cx="58" cy="102" rx="16" ry="13" fill={`url(#${gid}-armor)`} opacity="0.95" />
          <ellipse cx="142" cy="102" rx="16" ry="13" fill={`url(#${gid}-armor)`} opacity="0.95" />
        </g>
      )}

      {/* torso armor / robe front */}
      <path d="M64 96 Q100 84 136 96 L142 190 Q100 204 58 190 Z" fill={`url(#${gid}-armor)`} />
      <path d="M64 96 Q100 84 136 96 L138 140 Q100 152 62 140 Z" fill={c} opacity="0.30" />
      <path d="M100 92 L100 196" stroke={c} strokeWidth="3" opacity="0.8" />
      <path d="M64 118 Q100 130 136 118" fill="none" stroke="#0b1020" strokeWidth="5" opacity="0.55" />
      <path d="M62 162 Q100 174 138 162" fill="none" stroke="#0b1020" strokeWidth="5" opacity="0.5" />
      {/* chest emblem */}
      <circle cx="100" cy="122" r="11" fill="#0b1020" stroke={c} strokeWidth="2.4" />
      <text x="100" y="127" textAnchor="middle" fontSize="11" fill={c} fontWeight="800">{hero.emoji}</text>
      {/* belt gem */}
      <rect x="88" y="176" width="24" height="9" rx="3" fill="#0b1020" stroke={c} strokeWidth="1.4" />
      <circle cx="100" cy="180.5" r="3" fill={c} />

      {/* arms */}
      <path d="M58 108 Q40 140 48 178" fill="none" stroke={`url(#${gid}-armor)`} strokeWidth="13" strokeLinecap="round" />
      <path d="M142 108 Q164 138 156 176" fill="none" stroke={`url(#${gid}-armor)`} strokeWidth="13" strokeLinecap="round" />
      <circle cx="48" cy="180" r="6.5" fill={skin} />
      <circle cx="156" cy="178" r="6.5" fill={skin} />

      {/* class weaponry */}
      <Weapon cls={cls} color={c} heroId={hero.id} />

      {/* neck + head */}
      <rect x="90" y="68" width="20" height="22" rx="6" fill={skin} opacity="0.9" />
      {isRobot ? (
        <g>
          <rect x="66" y="22" width="68" height="58" rx="16" fill="#3a4358" stroke={c} strokeWidth="2.4" />
          <rect x="74" y="34" width="52" height="24" rx="10" fill="#0b1020" />
          <circle cx="88" cy="46" r="5" fill={c} />
          <circle cx="112" cy="46" r="5" fill={c} />
          <path d="M86 68 Q100 74 114 68" stroke={c} strokeWidth="2.4" fill="none" />
          <path d="M100 22 L100 8 M92 12 L108 12" stroke={c} strokeWidth="3" strokeLinecap="round" />
          <circle cx="100" cy="8" r="3.4" fill={c} />
          <rect x="58" y="38" width="8" height="22" rx="3" fill="#2a3352" />
          <rect x="134" y="38" width="8" height="22" rx="3" fill="#2a3352" />
        </g>
      ) : (
        <g>
          <ellipse cx="100" cy="48" rx="27" ry="31" fill={skin} />
          {/* face */}
          <circle cx="90" cy="50" r="3.1" fill="#1f2430" />
          <circle cx="110" cy="50" r="3.1" fill="#1f2430" />
          <path d="M84 43 Q90 40 96 43 M104 43 Q110 40 116 43" stroke="#1f2430" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <path d="M93 64 Q100 68 107 64" stroke="#8a4b32" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <ellipse cx="84" cy="59" rx="5" ry="3" fill="#f0a08a" opacity="0.5" />
          <ellipse cx="116" cy="59" rx="5" ry="3" fill="#f0a08a" opacity="0.5" />
          {hood ? (
            <path d="M64 66 Q58 18 100 12 Q142 18 136 66 Q130 44 100 40 Q70 44 64 66Z" fill={`url(#${gid}-cloth)`} stroke={c} strokeWidth="1.8" />
          ) : hero.id === 'azura' || hero.id === 'aurelion' || hero.id === 'solgard' ? (
            <g>
              <path d="M72 34 Q100 6 128 34 L122 26 Q100 14 78 26Z" fill={hair} />
              <path d="M84 20 L88 34 L96 18 L100 32 L106 16 L110 32 L116 20 L118 36 Q100 26 82 36Z" fill={c} stroke="#fbbf24" strokeWidth="1.4" />
              <circle cx="100" cy="24" r="4" fill="#fde68a" />
            </g>
          ) : hero.heroClass === 'Mage' || hero.id === 'lyra' || hero.id === 'the-archivist' ? (
            <g>
              <path d="M100 6 L128 52 Q100 62 72 52Z" fill={`url(#${gid}-cloth)`} stroke={c} strokeWidth="1.8" />
              <ellipse cx="100" cy="54" rx="30" ry="7" fill={c} opacity="0.85" />
              <path d="M74 40 Q70 64 78 78 Q84 62 82 44Z M126 40 Q130 64 122 78 Q116 62 118 44Z" fill={hair} opacity="0.9" />
            </g>
          ) : (
            <g>
              <path d="M70 52 Q66 18 100 16 Q134 18 130 52 Q126 34 112 30 Q118 42 112 46 Q100 32 82 40 Q72 44 70 52Z" fill={hair} />
              <path d="M70 50 Q68 76 78 84 Q84 66 80 48Z M130 50 Q132 76 122 84 Q116 66 120 48Z" fill={hair} opacity="0.85" />
            </g>
          )}
          <LegendHeadgear id={hero.id} color={c} />
          {/* earring / circlet sparkle for some heroes */}
          {(hash(hero.id + 'e') % 2 === 0) && <circle cx="72" cy="60" r="2.6" fill={c} />}
          {(hash(hero.id + 'e') % 2 === 1) && <circle cx="128" cy="60" r="2.6" fill={c} />}
        </g>
      )}

      {/* rim light + floor glow */}
      <ellipse cx="100" cy="224" rx="58" ry="9" fill={c} opacity="0.28" />
      <path d="M58 190 Q100 204 142 190" fill="none" stroke={c} strokeWidth="2" opacity="0.55" />
    </svg>
  );
}

/** Distinctive headgear / face identity for Legends-roster heroes (original designs). */
function LegendHeadgear({ id, color }: { id: string; color: string }) {
  const eye = (cx: number, cy: number, fill = '#f8fafc', rx = 7, ry = 5) => (
    <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={fill} stroke="#0b1020" strokeWidth="1.6" transform={`rotate(-18 ${cx} ${cy})`} />
  );
  switch (id) {
    case 'aegis-prime': return (
      <g>
        <path d="M68 42 Q100 6 132 42 L128 60 Q100 46 72 60Z" fill="#b91c1c" stroke="#fbbf24" strokeWidth="2" />
        <path d="M74 38 Q100 16 126 38" fill="none" stroke="#fde68a" strokeWidth="3" opacity="0.85" />
        <path d="M82 52 L118 52" stroke="#67e8f9" strokeWidth="4" strokeLinecap="round" />
        <circle cx="100" cy="26" r="4" fill="#67e8f9" />
      </g>
    );
    case 'stormlord': return (
      <g>
        <path d="M70 30 Q52 22 44 8 Q60 10 68 20Z" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.4" />
        <path d="M130 30 Q148 22 156 8 Q140 10 132 20Z" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.4" />
        <path d="M84 66 Q100 78 116 66 L112 84 Q100 90 88 84Z" fill="#cbd5e1" opacity="0.9" />
        <path d="M76 34 Q100 22 124 34" fill="none" stroke={color} strokeWidth="3" />
      </g>
    );
    case 'verdant-titan': return (
      <g>
        <path d="M76 44 Q100 38 124 44 L122 52 Q100 47 78 52Z" fill="#14532d" />
        <path d="M72 76 Q100 86 128 76 L124 88 Q100 96 76 88Z" fill="#166534" opacity="0.85" />
      </g>
    );
    case 'sentinel-captain': return (
      <g>
        <path d="M72 34 Q100 16 128 34 L126 48 Q100 38 74 48Z" fill="#1d4ed8" stroke="#93c5fd" strokeWidth="1.6" />
        <path d="M100 22 L103 29 L110 29 L104 34 L106 41 L100 37 L94 41 L96 34 L90 29 L97 29Z" fill="#f8fafc" />
      </g>
    );
    case 'sovereign-panther': return (
      <g>
        <path d="M74 24 L82 8 L92 20Z" fill="#1e293b" stroke={color} strokeWidth="1.6" />
        <path d="M126 24 L118 8 L108 20Z" fill="#1e293b" stroke={color} strokeWidth="1.6" />
        <path d="M76 84 Q100 96 124 84" fill="none" stroke="#e2e8f0" strokeWidth="3" />
        {[84, 94, 104, 114].map((x) => <path key={x} d={`M${x} 88 L${x + 3} 96 L${x + 6} 88Z`} fill="#f8fafc" />)}
      </g>
    );
    case 'arachne-kid': return <g>{eye(89, 51)}{eye(111, 51)}</g>;
    case 'ghost-web': return (
      <g>
        <path d="M66 36 Q100 14 134 36 L128 56 Q100 44 72 56Z" fill="#f8fafc" opacity="0.85" />
        {eye(89, 52, '#fbcfe8')}{eye(111, 52, '#fbcfe8')}
      </g>
    );
    case 'night-spider': return (
      <g>
        <path d="M68 38 Q100 12 132 38 L128 52 Q100 40 72 52Z" fill="#1e3a8a" />
        {eye(89, 52, '#f87171', 8, 4.6)}{eye(111, 52, '#f87171', 8, 4.6)}
        <path d="M150 168 L162 182 L154 184 L162 192 L148 188Z" fill="#cbd5e1" />
      </g>
    );
    case 'noir-spider': return (
      <g>
        <rect x="78" y="10" width="44" height="18" rx="4" fill="#1f2430" />
        <ellipse cx="100" cy="30" rx="40" ry="7" fill="#111827" />
        <rect x="78" y="22" width="44" height="5" fill="#475569" />
        {eye(89, 52, '#e2e8f0', 6.4, 4.6)}{eye(111, 52, '#e2e8f0', 6.4, 4.6)}
      </g>
    );
    case 'the-titan': return (
      <g>
        <path d="M84 72 Q100 78 116 72 M86 78 Q100 84 114 78" fill="none" stroke="#6d4c7a" strokeWidth="2.4" />
        <g>
          <rect x="146" y="168" width="20" height="17" rx="5" fill="#f59e0b" stroke="#92400e" strokeWidth="1.6" />
          <circle cx="151" cy="174" r="3" fill="#38bdf8" /><circle cx="157" cy="172" r="3" fill="#e879f9" /><circle cx="163" cy="175" r="3" fill="#f87171" />
        </g>
      </g>
    );
    case 'wile-trickster': return (
      <g>
        <path d="M74 26 Q56 8 48 2 Q64 6 76 18Z" fill="#fbbf24" stroke="#92400e" strokeWidth="1.4" />
        <path d="M126 26 Q144 8 152 2 Q136 6 124 18Z" fill="#fbbf24" stroke="#92400e" strokeWidth="1.4" />
        <path d="M82 40 Q100 30 118 40" fill="none" stroke={color} strokeWidth="3" />
      </g>
    );
    case 'captain-aurora': return (
      <g>
        <path d="M96 6 L104 6 L102 30 L98 30Z" fill="#dc2626" />
        <path d="M98 18 Q122 8 128 26 Q110 26 100 24Z" fill="#f59e0b" opacity="0.9" />
        <circle cx="100" cy="14" r="5" fill="#fde68a" opacity="0.8" />
      </g>
    );
    case 'the-regent': return (
      <g>
        <path d="M70 30 Q100 10 130 30 L126 68 Q100 76 74 68Z" fill="#9aa7b8" stroke="#475569" strokeWidth="2" />
        <path d="M88 46 L96 46 M104 46 L112 46" stroke="#4ade80" strokeWidth="3.4" strokeLinecap="round" />
        <path d="M100 48 L100 66" stroke="#64748b" strokeWidth="2" />
        <path d="M58 86 L74 74 L82 90 L94 76 L106 90 L118 76 L126 90 L142 74 L142 94 Q100 104 58 94Z" fill="#e2e8f0" opacity="0.92" />
      </g>
    );
    case 'doctor-meridian': return (
      <g>
        <path d="M92 64 L108 64 L104 82 Q100 84 96 82Z" fill="#3f2d20" />
        <path d="M90 66 Q100 70 110 66" fill="none" stroke="#3f2d20" strokeWidth="3" />
        <path d="M72 70 L84 88 L76 92Z M128 70 L116 88 L124 92Z" fill={color} opacity="0.85" />
        <circle cx="100" cy="122" r="15" fill="none" stroke="#fbbf24" strokeWidth="2.6" />
      </g>
    );
    case 'rogueclaw': return (
      <g>
        <path d="M68 36 L76 14 L84 28 L94 8 L102 26 L112 10 L118 28 L128 16 L130 38 Q100 26 68 36Z" fill="#2b2118" />
        <path d="M72 48 L70 70 L76 66 L76 48Z M128 48 L130 70 L124 66 L124 48Z" fill="#2b2118" />
      </g>
    );
    case 'magnetar': return (
      <g>
        <path d="M68 44 Q66 12 100 10 Q134 12 132 44 L124 40 Q126 22 100 20 Q74 22 76 40Z" fill="#7f1d1d" stroke="#fca5a5" strokeWidth="1.8" />
        <path d="M80 24 Q100 16 120 24" fill="none" stroke="#fca5a5" strokeWidth="2.4" />
      </g>
    );
    case 'tempest-queen': return (
      <g>
        <circle cx="68" cy="34" r="13" fill="#f1f5f9" /><circle cx="132" cy="34" r="13" fill="#f1f5f9" />
        <circle cx="100" cy="14" r="11" fill="#f8fafc" />
        <path d="M78 30 Q100 20 122 30 L120 38 Q100 30 80 38Z" fill="#fbbf24" />
        <circle cx="100" cy="28" r="3.4" fill="#38bdf8" />
      </g>
    );
    case 'bandit-r9': return (
      <g>
        <path d="M76 22 L72 8 L88 16Z M124 22 L128 8 L112 16Z" fill="#8a5a33" stroke="#5b3a1e" strokeWidth="1.6" />
        <ellipse cx="100" cy="66" rx="13" ry="9" fill="#d9b98a" />
        <ellipse cx="100" cy="60" rx="5" ry="3.6" fill="#3f2d20" />
        <path d="M84 34 Q100 28 116 34" fill="none" stroke="#475569" strokeWidth="5" />
        <circle cx="88" cy="33" r="6" fill="none" stroke="#f59e0b" strokeWidth="2.4" />
        <circle cx="112" cy="33" r="6" fill="none" stroke="#f59e0b" strokeWidth="2.4" />
      </g>
    );
    case 'elderbark': return (
      <g>
        <path d="M78 44 Q100 52 122 44 M80 66 Q100 72 120 66" fill="none" stroke="#4a3423" strokeWidth="2.4" opacity="0.8" />
        <path d="M100 16 Q100 6 108 2" fill="none" stroke="#4a6b2f" strokeWidth="2.6" />
        <ellipse cx="112" cy="4" rx="6" ry="3.4" fill="#65a30d" transform="rotate(-24 112 4)" />
        <ellipse cx="98" cy="3" rx="5" ry="3" fill="#84cc16" transform="rotate(20 98 3)" />
      </g>
    );
    case 'lotus-empath': return (
      <g>
        <path d="M86 24 Q78 8 70 4 M114 24 Q122 8 130 4" fill="none" stroke="#be185d" strokeWidth="2.4" />
        <circle cx="69" cy="4" r="3.4" fill="#f9a8d4" /><circle cx="131" cy="4" r="3.4" fill="#f9a8d4" />
      </g>
    );
    default: return null;
  }
}

function Weapon({ cls, color, heroId }: { cls: string; color: string; heroId: string }) {
  const steel = '#cbd5e1';
  if (heroId === 'sister' || cls === 'Support') {
    return (
      <g>
        <path d="M156 176 L172 96" stroke="#8a5a33" strokeWidth="4" strokeLinecap="round" />
        <rect x="163" y="72" width="18" height="24" rx="4" fill="none" stroke="#fbbf24" strokeWidth="3" />
        <circle cx="172" cy="84" r="5" fill="#fde68a" />
        <circle cx="172" cy="84" r="11" fill="#fde68a" opacity="0.3" />
      </g>
    );
  }
  if (cls === 'Defender') {
    return (
      <g>
        <path d="M30 120 L16 148 Q16 184 44 196 Q70 186 72 150 L58 122 Q44 112 30 120Z" fill="#334155" stroke={color} strokeWidth="3" />
        <path d="M44 130 L44 182 M30 150 L58 150" stroke={color} strokeWidth="3" opacity="0.8" />
        <circle cx="44" cy="150" r="6" fill={color} />
      </g>
    );
  }
  if (cls === 'Assassin') {
    return (
      <g>
        <path d="M150 178 L186 118 L172 142 L188 140 L160 184Z" fill={steel} stroke="#64748b" strokeWidth="1.4" />
        <path d="M152 172 L162 164" stroke="#0b1020" strokeWidth="4" strokeLinecap="round" />
        <path d="M40 176 L26 206" stroke="#0b1020" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
      </g>
    );
  }
  if (cls === 'Engineer') {
    return (
      <g>
        <rect x="148" y="150" width="26" height="20" rx="5" fill="#475569" stroke={color} strokeWidth="2" />
        <circle cx="161" cy="160" r="6" fill="none" stroke={color} strokeWidth="2.4" />
        <path d="M161 154 L161 150 M161 170 L161 166 M155 160 L151 160 M171 160 L167 160" stroke={color} strokeWidth="2" />
        <path d="M52 172 L38 128 L46 124 L58 166Z" fill="#78716c" />
        <path d="M38 128 L28 116 M46 124 L52 110" stroke="#a8a29e" strokeWidth="3.4" strokeLinecap="round" />
      </g>
    );
  }
  if (cls === 'Mage' || cls === 'Cosmic Entity') {
    return (
      <g>
        <path d="M158 182 L176 84" stroke="#6b4423" strokeWidth="4.4" strokeLinecap="round" />
        <circle cx="178" cy="72" r="10" fill="none" stroke={color} strokeWidth="3" />
        <circle cx="178" cy="72" r="5.5" fill={color} />
        <circle cx="178" cy="72" r="15" fill={color} opacity="0.28" />
        <path d="M178 54 L178 46 M162 62 L156 56 M194 62 L200 56" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
      </g>
    );
  }
  // Warrior / Commander: greatsword
  return (
    <g>
      <path d="M154 180 L186 74 L192 92 L168 188Z" fill={steel} stroke="#64748b" strokeWidth="1.4" />
      <path d="M186 74 L192 92 L180 96Z" fill="#f8fafc" />
      <path d="M146 176 L170 168" stroke="#fbbf24" strokeWidth="5" strokeLinecap="round" />
      <circle cx="150" cy="182" r="4.4" fill={color} />
    </g>
  );
}

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function stars(id: string): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  let h = hash(id) + 7;
  const rnd = () => { h = (Math.imul(h, 1103515245) + 12345) | 0; return ((h >>> 0) % 1000) / 1000; };
  for (let i = 0; i < 26; i++) out.push([rnd() * 200, rnd() * 120, 0.8 + rnd() * 1.5, 0.25 + rnd() * 0.6]);
  return out;
}
