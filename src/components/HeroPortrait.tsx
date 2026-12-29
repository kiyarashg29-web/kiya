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
  const skin = ['#f2c29b', '#c98d5f', '#8a5a3b', '#e8b48c', '#a9714b'][hash(hero.id) % 5];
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
