// Logo mark: the inside of a room corner (two walls + floor) with a mihrab-style arch, a shelf, a rug and a sparkle (= makeover).
window.MARK = (s) => `
<svg viewBox="0 0 200 200" width="${s}" height="${s}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1c2"/><stop offset=".5" stop-color="#e2b856"/><stop offset="1" stop-color="#a8741f"/></linearGradient>
    <linearGradient id="wl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f7a63"/><stop offset="1" stop-color="#1f5a49"/></linearGradient>
    <linearGradient id="wr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b4c3e"/><stop offset="1" stop-color="#133a30"/></linearGradient>
    <linearGradient id="fl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8955a"/><stop offset="1" stop-color="#9c6a38"/></linearGradient>
  </defs>
  <g stroke="url(#g)" stroke-width="3.2" stroke-linejoin="round">
    <path d="M100 22 L32 61 L32 148 L100 109 Z" fill="url(#wl)"/>
    <path d="M100 22 L168 61 L168 148 L100 109 Z" fill="url(#wr)"/>
    <path d="M100 109 L32 148 L100 187 L168 148 Z" fill="url(#fl)"/>
  </g>
  <!-- rug -->
  <path d="M100 128 L66 148 L100 168 L134 148 Z" fill="#7b1e2b" stroke="url(#g)" stroke-width="2"/>
  <path d="M100 138 L83 148 L100 158 L117 148 Z" fill="none" stroke="url(#g)" stroke-width="1.4"/>
  <!-- arch on the right wall (drawn in wall coordinates) -->
  <g transform="matrix(1,0.5735,0,1,100,22)">
    <path d="M22 92 L22 50 Q22 32 38 22 Q54 32 54 50 L54 92 Z" fill="#0f3028" stroke="url(#g)" stroke-width="2.6" stroke-linejoin="round"/>
    <circle cx="38" cy="52" r="4" fill="url(#g)"/>
  </g>
  <!-- shelf with books on the left wall -->
  <g transform="matrix(1,-0.5735,0,1,100,22)">
    <path d="M-58 82 L-16 82" stroke="url(#g)" stroke-width="3.2" stroke-linecap="round"/>
    <rect x="-54" y="64" width="6" height="18" fill="#f3d98e"/><rect x="-46" y="61" width="6" height="21" fill="#e2b856"/>
    <rect x="-38" y="66" width="6" height="16" fill="#f3d98e"/><rect x="-28" y="70" width="10" height="12" rx="5" fill="#e2b856"/>
  </g>
  <!-- sparkle -->
  <path d="M164 6 C166 17 169 20 180 22 C169 24 166 27 164 38 C162 27 159 24 148 22 C159 20 162 17 164 6 Z" fill="url(#g)"/>
  <circle cx="184" cy="44" r="3" fill="#f3d98e"/><circle cx="146" cy="44" r="2" fill="#f3d98e"/>
</svg>`;
