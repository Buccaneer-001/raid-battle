// HPバーの金細工の飾り（中央の薔薇の紋章と、両端の渦巻き飾り）。すべてSVGで描いている。

// 色と金属の質感（同じページに複数あっても同じ定義なので問題ない）
export function OrnamentDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="orn-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7e4a6" />
          <stop offset="0.3" stopColor="#cfa64e" />
          <stop offset="0.6" stopColor="#7d5a20" />
          <stop offset="0.82" stopColor="#c99c45" />
          <stop offset="1" stopColor="#4a3210" />
        </linearGradient>
        <radialGradient id="orn-rose" cx="0.4" cy="0.35" r="0.75">
          <stop offset="0" stopColor="#fbe9b0" />
          <stop offset="0.45" stopColor="#c99a42" />
          <stop offset="1" stopColor="#5a3d12" />
        </radialGradient>
        <filter id="orn-metal" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="0.9" result="blur" />
          <feSpecularLighting in="blur" surfaceScale="2.5" specularConstant="0.85" specularExponent="16" lightingColor="#fff1c2" result="spec">
            <feDistantLight azimuth="235" elevation="40" />
          </feSpecularLighting>
          <feComposite in="spec" in2="SourceAlpha" operator="in" result="specIn" />
          <feComposite in="SourceGraphic" in2="specIn" operator="arithmetic" k1="0" k2="1" k3="0.75" k4="0" result="lit" />
          <feDropShadow in="lit" dx="0" dy="1.5" stdDeviation="1.2" floodColor="#000" floodOpacity="0.8" />
        </filter>
        {/* 薔薇（中心 0,0 / 半径 約10） */}
        <g id="orn-rose-shape">
          {[0, 72, 144, 216, 288].map((a) => (
            <circle key={a} cx={6.2 * Math.cos((a - 90) * (Math.PI / 180))} cy={6.2 * Math.sin((a - 90) * (Math.PI / 180))} r="4.6" fill="url(#orn-rose)" stroke="#3a260c" strokeWidth="0.6" />
          ))}
          <circle r="6.4" fill="url(#orn-rose)" stroke="#3a260c" strokeWidth="0.6" />
          <path d="M0.6,0 a0.9,0.9 0 1,1 -1.6,-0.4 a2.1,2.1 0 1,1 3.6,1.6 a3.4,3.4 0 1,1 -6.2,-1.8 a4.6,4.6 0 1,1 8.6,0.4" fill="none" stroke="#3a260c" strokeWidth="0.75" strokeLinecap="round" />
        </g>
        {/* 葉 */}
        <path id="orn-leaf" d="M0,0 C3,-3.6 8,-4 12,-1 C8,1.6 3,2 0,0 Z M1.5,-0.4 L10,-1.1" fill="url(#orn-gold)" stroke="#3a260c" strokeWidth="0.5" />
        {/* 右向きの渦巻き */}
        <path id="orn-scroll" d="M0,0 C6,-7 20,-8 27,-2 C32,3 29,10 23,10 C18,10 17,5 20,3.5 C22,2.5 24,4 23.5,5.5" fill="none" stroke="url(#orn-gold)" strokeWidth="2.6" strokeLinecap="round" />
      </defs>
    </svg>
  )
}

// バーの上下中央の紋章（top=上向き、bottom=下向き・小さめ）
export function Crest({ position }: { position: 'top' | 'bottom' }) {
  const flip = position === 'bottom'
  return (
    <svg className={`hp-crest ${position}`} viewBox="-62 -20 124 30" aria-hidden="true" focusable="false">
      <g filter="url(#orn-metal)" transform={flip ? 'scale(1,-1) translate(0,-4)' : undefined}>
        <g transform="translate(8,5) scale(1,-1)">
          <use href="#orn-scroll" />
          <use href="#orn-scroll" transform="translate(22,2) scale(0.7)" />
        </g>
        <g transform="translate(-8,5) scale(-1,-1)">
          <use href="#orn-scroll" />
          <use href="#orn-scroll" transform="translate(22,2) scale(0.7)" />
        </g>
        <use href="#orn-leaf" transform="translate(7,2) rotate(-25)" />
        <use href="#orn-leaf" transform="translate(-7,2) scale(-1,1) rotate(-25)" />
        <use href="#orn-leaf" transform="translate(6,5) rotate(4) scale(1.3)" />
        <use href="#orn-leaf" transform="translate(-6,5) scale(-1,1) rotate(4) scale(1.3)" />
        <use href="#orn-rose-shape" transform="translate(0,-2) scale(1.15)" />
      </g>
    </svg>
  )
}

// 両端の飾り（left / right は左右反転）
export function EndCap({ side }: { side: 'left' | 'right' }) {
  return (
    <svg className={`hp-cap ${side}`} viewBox="0 0 44 64" aria-hidden="true" focusable="false">
      <g filter="url(#orn-metal)">
        {/* 柱 */}
        <rect x="28" y="10" width="7" height="44" rx="1.5" fill="url(#orn-gold)" stroke="#3a260c" strokeWidth="0.7" />
        <rect x="26" y="7" width="11" height="4" rx="1" fill="url(#orn-gold)" stroke="#3a260c" strokeWidth="0.6" />
        <rect x="26" y="53" width="11" height="4" rx="1" fill="url(#orn-gold)" stroke="#3a260c" strokeWidth="0.6" />
        {/* 上下の渦巻き */}
        <use href="#orn-scroll" transform="translate(27,30) rotate(-125) scale(0.85)" />
        <use href="#orn-scroll" transform="translate(27,34) scale(1,-1) rotate(-125) scale(0.85)" />
        <use href="#orn-leaf" transform="translate(16,32) rotate(200)" />
        <use href="#orn-leaf" transform="translate(16,32) rotate(160)" />
        <use href="#orn-rose-shape" transform="translate(19,32) scale(0.95)" />
      </g>
    </svg>
  )
}
