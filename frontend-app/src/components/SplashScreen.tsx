import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

interface Props { onComplete: () => void; }

// ══════════════════════════════════════════════════════
//  SVG ICONS
// ══════════════════════════════════════════════════════
const IconProcurement = ({ c='#CC1F1F' }: {c?:string}) => (
  <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
    <circle cx="16" cy="16" r="12" stroke={c} strokeWidth="1.5"/>
    <circle cx="16" cy="16" r="7"  stroke={c} strokeWidth="1.5"/>
    <circle cx="16" cy="16" r="2.5" fill={c}/>
    <line x1="16" y1="2"  x2="16" y2="8"  stroke={c} strokeWidth="1.5" strokeLinecap="round"/>
    <line x1="16" y1="24" x2="16" y2="30" stroke={c} strokeWidth="1.5" strokeLinecap="round"/>
    <line x1="2"  y1="16" x2="8"  y2="16" stroke={c} strokeWidth="1.5" strokeLinecap="round"/>
    <line x1="24" y1="16" x2="30" y2="16" stroke={c} strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
);

const IconContracts = ({ c='#CC1F1F' }: {c?:string}) => (
  <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
    <rect x="6" y="2" width="20" height="28" rx="3" stroke={c} strokeWidth="1.5"/>
    <line x1="11" y1="9"  x2="21" y2="9"  stroke={c} strokeWidth="1.5" strokeLinecap="round"/>
    <line x1="11" y1="14" x2="21" y2="14" stroke={c} strokeWidth="1.5" strokeLinecap="round"/>
    <line x1="11" y1="19" x2="17" y2="19" stroke={c} strokeWidth="1.5" strokeLinecap="round"/>
    <path d="M17 22 L21 22 L21 26 L17 26" stroke={c} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M19 22 L19 19" stroke={c} strokeWidth="1.5" strokeLinecap="round"/>
  </svg>
);

const IconAnalytics = ({ c='#CC1F1F' }: {c?:string}) => (
  <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
    <line x1="4" y1="28" x2="28" y2="28" stroke={c} strokeWidth="1.5" strokeLinecap="round"/>
    <rect x="6"  y="18" width="5" height="10" rx="1" fill={c} fillOpacity="0.5"/>
    <rect x="14" y="12" width="5" height="16" rx="1" fill={c} fillOpacity="0.75"/>
    <rect x="22" y="6"  width="5" height="22" rx="1" fill={c}/>
    <polyline points="8.5,16 16.5,10 24.5,4" fill="none" stroke="#3B8BD4" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="24.5" cy="4" r="2" fill="#3B8BD4"/>
  </svg>
);

const IconSuppliers = ({ c='#3B8BD4' }: {c?:string}) => (
  <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
    <rect x="3"  y="12" width="26" height="18" rx="2" stroke={c} strokeWidth="1.5"/>
    <rect x="7"  y="6"  width="18" height="8"  rx="1" stroke={c} strokeWidth="1.5"/>
    <rect x="12" y="2"  width="8"  height="6"  rx="1" stroke={c} strokeWidth="1.5"/>
    <rect x="7"  y="20" width="4"  height="6"  rx="1" fill={c} fillOpacity="0.6"/>
    <rect x="14" y="20" width="4"  height="6"  rx="1" fill={c} fillOpacity="0.6"/>
    <rect x="21" y="20" width="4"  height="6"  rx="1" fill={c} fillOpacity="0.6"/>
  </svg>
);

const IconLogistics = ({ c='#3B8BD4' }: {c?:string}) => (
  <svg viewBox="0 0 32 32" width="22" height="22" fill="none">
    <circle cx="6"  cy="26" r="3" stroke={c} strokeWidth="1.5"/>
    <circle cx="26" cy="6"  r="3" stroke={c} strokeWidth="1.5"/>
    <circle cx="16" cy="16" r="2.5" fill={c}/>
    <path d="M8.5 23.5 Q16 16 23.5 8.5" stroke={c} strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2 3"/>
    <polyline points="20,6 26,6 26,12" stroke={c} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

// ══════════════════════════════════════════════════════
//  MINI CHARTS
// ══════════════════════════════════════════════════════
const ChartProcurement = () => (
  <svg viewBox="0 0 110 50" width="110" height="50">
    <path d="M5,40 L20,32 L35,35 L50,22 L65,18 L80,12 L95,8 L105,6 L105,50 L5,50 Z"
          fill="#CC1F1F" fillOpacity="0.15"/>
    <polyline points="5,40 20,32 35,35 50,22 65,18 80,12 95,8 105,6"
              fill="none" stroke="#CC1F1F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="105" cy="6" r="3" fill="#CC1F1F"/>
    <line x1="5" y1="25" x2="105" y2="25" stroke="rgba(255,255,255,0.07)" strokeWidth="1"/>
    <line x1="5" y1="43" x2="105" y2="43" stroke="rgba(255,255,255,0.07)" strokeWidth="1"/>
    <text x="5" y="13" fontSize="8" fill="rgba(255,255,255,0.5)" fontFamily="monospace">+24% YTD</text>
  </svg>
);

const ChartContracts = () => (
  <svg viewBox="0 0 110 50" width="110" height="50">
    <rect x="5" y="4"  width="100" height="11" rx="2" fill="rgba(204,31,31,0.22)"/>
    <rect x="5" y="19" width="100" height="11" rx="2" fill="rgba(255,255,255,0.04)"/>
    <rect x="5" y="34" width="100" height="11" rx="2" fill="rgba(255,255,255,0.04)"/>
    <circle cx="12" cy="9.5"  r="3" fill="#CC1F1F"/>
    <circle cx="12" cy="24.5" r="3" fill="#3B8BD4"/>
    <circle cx="12" cy="39.5" r="3" fill="rgba(255,255,255,0.25)"/>
    <rect x="22" y="6"  width="55" height="7" rx="1" fill="rgba(255,255,255,0.14)"/>
    <rect x="22" y="21" width="70" height="7" rx="1" fill="rgba(255,255,255,0.14)"/>
    <rect x="22" y="36" width="38" height="7" rx="1" fill="rgba(255,255,255,0.14)"/>
    <text x="86" y="11"  fontSize="7" fill="rgba(255,255,255,0.5)" fontFamily="monospace">€44K</text>
    <text x="86" y="26"  fontSize="7" fill="rgba(255,255,255,0.5)" fontFamily="monospace">€92K</text>
    <text x="86" y="41"  fontSize="7" fill="rgba(255,255,255,0.5)" fontFamily="monospace">€18K</text>
    <text x="5"  y="49"  fontSize="7" fill="rgba(255,255,255,0.35)" fontFamily="monospace">3 active contracts</text>
  </svg>
);

const ChartAnalytics = () => (
  <svg viewBox="0 0 110 50" width="110" height="50">
    <line x1="5" y1="44" x2="105" y2="44" stroke="rgba(255,255,255,0.1)" strokeWidth="1"/>
    <rect x="9"  y="28" width="13" height="16" rx="2" fill="#CC1F1F" fillOpacity="0.6"/>
    <rect x="28" y="20" width="13" height="24" rx="2" fill="#CC1F1F" fillOpacity="0.72"/>
    <rect x="47" y="11" width="13" height="33" rx="2" fill="#CC1F1F" fillOpacity="0.88"/>
    <rect x="66" y="16" width="13" height="28" rx="2" fill="#3B8BD4" fillOpacity="0.72"/>
    <rect x="85" y="8"  width="13" height="36" rx="2" fill="#3B8BD4" fillOpacity="0.92"/>
    <text x="5" y="9" fontSize="8" fill="rgba(255,255,255,0.5)" fontFamily="monospace">Savings: 8%</text>
  </svg>
);

const ChartSuppliers = () => (
  <svg viewBox="0 0 110 50" width="110" height="50">
    <text x="5" y="11" fontSize="7" fill="rgba(255,255,255,0.45)" fontFamily="monospace">QUALITY</text>
    <rect x="5"  y="14" width="68" height="6" rx="2" fill="rgba(255,255,255,0.08)"/>
    <rect x="5"  y="14" width="59" height="6" rx="2" fill="#CC1F1F" fillOpacity="0.82"/>
    <text x="78" y="20" fontSize="8" fill="#CC1F1F" fontFamily="monospace">87</text>
    <text x="5" y="31" fontSize="7" fill="rgba(255,255,255,0.45)" fontFamily="monospace">RISK</text>
    <rect x="5"  y="34" width="68" height="6" rx="2" fill="rgba(255,255,255,0.08)"/>
    <rect x="5"  y="34" width="11" height="6" rx="2" fill="#3B8BD4" fillOpacity="0.85"/>
    <text x="78" y="40" fontSize="8" fill="#3B8BD4" fontFamily="monospace">16</text>
    <text x="5" y="49" fontSize="7" fill="rgba(255,255,255,0.4)" fontFamily="monospace">ESG</text>
    <rect x="24" y="45" width="68" height="4" rx="2" fill="rgba(255,255,255,0.08)"/>
    <rect x="24" y="45" width="50" height="4" rx="2" fill="rgba(100,205,135,0.72)"/>
    <text x="97" y="49" fontSize="7" fill="rgba(100,205,135,0.85)" fontFamily="monospace">73</text>
  </svg>
);

const ChartLogistics = () => (
  <svg viewBox="0 0 110 50" width="110" height="50">
    <path d="M5,38 L20,35 L35,30 L50,28 L65,20 L80,15 L95,10 L105,7 L105,50 L5,50 Z"
          fill="#3B8BD4" fillOpacity="0.09"/>
    <polyline points="5,38 20,35 35,30 50,28 65,20 80,15 95,10 105,7"
              fill="none" stroke="#3B8BD4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <circle cx="105" cy="7" r="3" fill="#3B8BD4"/>
    <text x="5"  y="14" fontSize="8" fill="rgba(255,255,255,0.5)" fontFamily="monospace">units shipped</text>
    <text x="5"  y="49" fontSize="8" fill="#3B8BD4" fontFamily="monospace">304 requests</text>
  </svg>
);

// ══════════════════════════════════════════════════════
//  CHAIN IQ LOGO
// ══════════════════════════════════════════════════════
const ChainIQLogo = ({ width=112 }: {width?:number}) => (
  <svg width={width} height={width*187/473} viewBox="0 0 473 187" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path fillRule="evenodd" clipRule="evenodd" d="M203.436 128.593H220.74V186.996H203.436V128.593Z" fill="#EB2426"/>
    <path fillRule="evenodd" clipRule="evenodd" d="M276.653 0.67307C290.268 0.67307 302.573 6.12652 311.497 14.9362C320.429 23.7458 325.934 35.9258 325.934 49.3811V131.049C325.934 144.128 320.721 156.01 312.212 164.758L326.184 186.995H309.611L301.05 173.376L293.185 160.854L279.098 138.434H295.68L303.646 151.118C307.143 145.991 309.18 139.823 309.18 133.172V47.2361C309.18 38.3557 305.541 30.3321 299.656 24.5101C293.764 18.6968 285.642 15.0916 276.66 15.0916C258.704 15.0916 244.139 29.4819 244.139 47.2361V58.3756H227.37V49.367C227.37 22.4705 249.43 0.658936 276.66 0.658936L276.653 0.67307Z" fill="#EB2426"/>
    <path fillRule="evenodd" clipRule="evenodd" d="M227.37 128.595H244.103V132.768C244.103 150.727 258.632 165.293 276.567 165.293C282.594 165.293 288.227 163.65 293.056 160.776L300.905 173.445C293.72 177.559 285.424 179.903 276.567 179.903C249.386 179.903 227.376 157.837 227.376 130.614V128.589L227.37 128.595Z" fill="#EB2426"/>
    <path fillRule="evenodd" clipRule="evenodd" d="M203.436 0.676025H220.74V58.3209H203.436V0.676025Z" fill="#EB2426"/>
    <path fillRule="evenodd" clipRule="evenodd" d="M285.761 60.6389V126.365H269.409C261.007 113.101 252.584 99.8372 244.175 86.5721V126.365H227.37V60.6389H244.175C252.584 73.8398 260.999 87.0331 269.409 100.227V60.6389H285.761Z" fill="white"/>
    <path fillRule="evenodd" clipRule="evenodd" d="M173.577 60.6387H157.467L133.412 126.365H149.523L153.12 115.261H177.954L181.55 126.365H197.632L173.591 60.6387H173.577ZM156.809 103.824L165.517 76.9349L174.229 103.824H156.809Z" fill="#EB2426"/>
    <path fillRule="evenodd" clipRule="evenodd" d="M126.919 60.6387V126.365H109.006V101.26H84.9529V126.365H67.04V60.6387H84.9529V88.2157H109.006V60.6387H126.919Z" fill="white"/>
    <path fillRule="evenodd" clipRule="evenodd" d="M61.3523 110.049C55.6455 119.808 45.0485 126.365 32.9142 126.365C14.7306 126.365 0 111.659 0 93.5065C0 75.3567 14.7306 60.6467 32.9142 60.6467C44.5267 60.6467 54.7453 66.6601 60.601 75.7176C56.6251 77.8714 52.6568 80.0219 48.6885 82.1615C47.8155 80.6742 45.6704 77.5028 41.6303 75.5545C34.7874 72.2483 28.1305 75.1784 26.8508 75.7742C20.1362 78.9184 15.8809 86.1842 16.082 93.699C16.2744 101.261 20.9723 107.911 27.2226 110.757C28.7099 111.438 33.3143 113.441 38.8775 111.778C44.6843 110.035 47.5013 105.496 48.1449 104.405C52.5568 106.282 56.9621 108.172 61.373 110.057L61.3523 110.049Z" fill="white"/>
    <path fillRule="evenodd" clipRule="evenodd" d="M203.436 60.6387H220.74V126.365H203.436V60.6387Z" fill="#EB2426"/>
  </svg>
);

// ══════════════════════════════════════════════════════
//  CONSTANTS
// ══════════════════════════════════════════════════════
const HX = 380, HY = 288;

interface Mod {
  id: string; label: string;
  x: number; y: number;
  lcolor: string;
  delay: number;
  icon: ReactNode;
  chart: ReactNode;
}

const MODULES: Mod[] = [
  { id:'procurement', label:'Procurement', x:595, y:118, lcolor:'#CC1F1F', delay:1100, icon:<IconProcurement/>,         chart:<ChartProcurement/> },
  { id:'contracts',   label:'Contracts',   x: 98, y:188, lcolor:'#CC1F1F', delay:1250, icon:<IconContracts/>,           chart:<ChartContracts/> },
  { id:'analytics',   label:'Analytics',   x:648, y:372, lcolor:'#CC1F1F', delay:1400, icon:<IconAnalytics/>,           chart:<ChartAnalytics/> },
  { id:'suppliers',   label:'Suppliers',   x:510, y:498, lcolor:'#3B8BD4', delay:1550, icon:<IconSuppliers c="#3B8BD4"/>, chart:<ChartSuppliers/> },
  { id:'logistics',   label:'Logistics',   x:128, y:432, lcolor:'#3B8BD4', delay:1700, icon:<IconLogistics/>,           chart:<ChartLogistics/> },
];

const PATHS = [
  `M${HX},${HY} C462,262 538,148 595,118`,
  `M${HX},${HY} C292,278 178,215 98,188`,
  `M${HX},${HY} C502,296 580,350 648,372`,
  `M${HX},${HY} C466,385 498,452 510,498`,
  `M${HX},${HY} C285,356 208,412 128,432`,
];

const FLOAT_NAMES = ['ciq-fa','ciq-fb','ciq-fc','ciq-fd','ciq-fe'];
const FLOAT_DURS  = ['3.5s','4.1s','3.8s','4.4s','3.9s'];

// ══════════════════════════════════════════════════════
//  CSS
// ══════════════════════════════════════════════════════
const CSS = `
  @keyframes ciq-orb-pulse {
    0%,100% { box-shadow: 0 0 0 8px rgba(204,31,31,.12), 0 0 40px 10px rgba(204,31,31,.5), 0 0 90px 28px rgba(204,31,31,.25); }
    50%     { box-shadow: 0 0 0 13px rgba(204,31,31,.08), 0 0 58px 16px rgba(204,31,31,.68), 0 0 125px 40px rgba(204,31,31,.32); }
  }
  @keyframes ciq-ring-spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
  @keyframes ciq-pulse-ring {
    0%   { transform:translate(-50%,-50%) scale(.5); opacity:.8; }
    100% { transform:translate(-50%,-50%) scale(4);  opacity:0; }
  }
  @keyframes ciq-hub-in {
    from { transform:translate(-50%,-50%) scale(.2); opacity:0; }
    to   { transform:translate(-50%,-50%) scale(1);  opacity:1; }
  }
  @keyframes ciq-fa { 0%,100%{transform:translate(-50%,-50%) translateY(0)}    50%{transform:translate(-50%,-50%) translateY(-14px)} }
  @keyframes ciq-fb { 0%,100%{transform:translate(-50%,-50%) translateY(-8px)} 50%{transform:translate(-50%,-50%) translateY(9px)}   }
  @keyframes ciq-fc { 0%,100%{transform:translate(-50%,-50%) translateY(7px)}  50%{transform:translate(-50%,-50%) translateY(-11px)} }
  @keyframes ciq-fd { 0%,100%{transform:translate(-50%,-50%) translateY(-5px)} 50%{transform:translate(-50%,-50%) translateY(12px)}  }
  @keyframes ciq-fe { 0%,100%{transform:translate(-50%,-50%) translateY(10px)} 50%{transform:translate(-50%,-50%) translateY(-6px)}  }
  @keyframes ciq-card-in { from{opacity:0} to{opacity:1} }
  @keyframes ciq-line-in { from{opacity:0} to{opacity:1} }
  @keyframes ciq-flow-red  { from{stroke-dashoffset:0} to{stroke-dashoffset:-56} }
  @keyframes ciq-flow-blue { from{stroke-dashoffset:0} to{stroke-dashoffset:-56} }
  @keyframes ciq-dot-pulse { 0%,100%{opacity:1;transform:scale(1)} 50%{opacity:.4;transform:scale(.72)} }
  @keyframes ciq-title-glow {
    0%,100% { text-shadow: 0 0 26px rgba(204,31,31,.9), 0 0 58px rgba(204,31,31,.45); }
    50%     { text-shadow: 0 0 48px rgba(204,31,31,1),  0 0 98px rgba(204,31,31,.7); }
  }
  @keyframes ciq-fade-up { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:translateY(0)} }
  @keyframes ciq-fade-in { from{opacity:0} to{opacity:1} }
  @keyframes ciq-btn-in  { from{opacity:0;transform:translateY(18px)} to{opacity:1;transform:translateY(0)} }
  @keyframes ciq-grid    { 0%{background-position:0 0} 100%{background-position:80px 80px} }
  @keyframes ciq-splash-in  { from{opacity:0} to{opacity:1} }
  @keyframes ciq-splash-out { from{opacity:1} to{opacity:0} }
`;

// ══════════════════════════════════════════════════════
//  COMPONENT
// ══════════════════════════════════════════════════════
export function SplashScreen({ onComplete }: Props) {
  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const exitingRef = useRef(false);
  const [exiting, setExiting] = useState(false);

  const exit = () => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    setExiting(true);
    setTimeout(onComplete, 900);
  };

  useEffect(() => {
    const t = setTimeout(() => { if (!exitingRef.current) exit(); }, 9500);
    return () => clearTimeout(t);
  }, []);

  // ── Particle canvas ──
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const resize = () => { canvas.width = window.innerWidth; canvas.height = window.innerHeight; };
    resize();
    window.addEventListener('resize', resize);

    type P = {x:number;y:number;vx:number;vy:number;life:number;max:number;r:number;c:string};
    const COLORS = ['#CC1F1F','#3B8BD4','#8b5cf6','#CC1F1F','#3B8BD4','#CC1F1F'];
    const mk = (): P => {
      const a = Math.random()*Math.PI*2, d = 50+Math.random()*450;
      return {
        x: canvas.width/2+Math.cos(a)*d, y: canvas.height/2+Math.sin(a)*d,
        vx: (Math.random()-.5)*.5, vy: (Math.random()-.5)*.5,
        life: Math.random()*100, max: 100+Math.random()*100,
        r: .5+Math.random()*2, c: COLORS[Math.floor(Math.random()*COLORS.length)],
      };
    };
    const pts: P[] = Array.from({length:130}, mk);
    let id: number;
    const draw = () => {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      for (const p of pts) {
        p.x+=p.vx; p.y+=p.vy; p.life++;
        if (p.life>=p.max) { Object.assign(p, mk()); continue; }
        const a = Math.sin(p.life/p.max*Math.PI);
        ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2);
        ctx.fillStyle = p.c+Math.floor(a*148).toString(16).padStart(2,'0');
        ctx.fill();
      }
      id = requestAnimationFrame(draw);
    };
    draw();
    return () => { cancelAnimationFrame(id); window.removeEventListener('resize',resize); };
  }, []);

  return (
    <>
      <style>{CSS}</style>

      <div
        onClick={exit}
        style={{
          position:'fixed', inset:0, zIndex:9999, overflow:'hidden',
          background:'#030308', cursor:'pointer',
          animation: exiting ? 'ciq-splash-out .9s ease forwards' : 'ciq-splash-in .5s ease forwards',
        }}
      >
        {/* Canvas particles */}
        <canvas ref={canvasRef} style={{position:'absolute',inset:0,pointerEvents:'none'}}/>

        {/* Animated grid */}
        <div style={{
          position:'absolute', inset:0, pointerEvents:'none',
          backgroundImage:'linear-gradient(rgba(204,31,31,.028) 1px,transparent 1px),linear-gradient(90deg,rgba(204,31,31,.028) 1px,transparent 1px)',
          backgroundSize:'80px 80px', animation:'ciq-grid 14s linear infinite',
        }}/>

        {/* Radial vignette */}
        <div style={{
          position:'absolute', inset:0, pointerEvents:'none',
          background:'radial-gradient(ellipse 58% 55% at 50% 54%, transparent 0%, #030308 70%)',
        }}/>

        {/* ════════════════════════════════
            ISO SCENE
            ════════════════════════════════ */}
        <div style={{
          position:'absolute', inset:0,
          display:'flex', alignItems:'center', justifyContent:'center',
          pointerEvents:'none',
        }}>
          <div style={{
            position:'relative', width:760, height:600,
            transformStyle:'preserve-3d',
            transform: exiting
              ? 'perspective(920px) rotateX(48deg) rotateZ(-20deg) scale(4)'
              : 'perspective(920px) rotateX(48deg) rotateZ(-20deg)',
            transition: exiting ? 'transform .9s ease-in, opacity .7s .1s' : undefined,
            opacity: exiting ? 0 : 1,
          }}>

            {/* ── Radar rings (concentric circles around hub) ── */}
            {([220, 370, 520] as number[]).map((size, i) => (
              <div key={i} style={{
                position:'absolute',
                left: HX - size/2, top: HY - size/2,
                width: size, height: size,
                borderRadius:'50%',
                border:`1px solid rgba(${i===2?'59,139,212':'204,31,31'}, ${[0.08,0.05,0.04][i]})`,
                pointerEvents:'none',
              }}/>
            ))}

            {/* ── Connection lines SVG ── */}
            <svg viewBox="0 0 760 600" style={{
              position:'absolute', inset:0, width:'100%', height:'100%',
              pointerEvents:'none', overflow:'visible',
            }}>
              {PATHS.map((d, i) => {
                const isRed = MODULES[i].lcolor === '#CC1F1F';
                const flowAnim = isRed ? 'ciq-flow-red' : 'ciq-flow-blue';
                const dur = isRed ? '1.8s' : '2.2s';
                return (
                  <g key={i} style={{animation:`ciq-line-in .5s ease ${870+i*55}ms both`}}>
                    {/* Glow base */}
                    <path d={d} fill="none" stroke={MODULES[i].lcolor}
                      strokeWidth="4" strokeOpacity=".12" strokeLinecap="round"/>
                    {/* Static line */}
                    <path d={d} fill="none" stroke={MODULES[i].lcolor}
                      strokeWidth="1" strokeOpacity=".32" strokeLinecap="round"/>
                    {/* Flowing dots */}
                    <path d={d} fill="none" stroke={MODULES[i].lcolor}
                      strokeWidth="2" strokeDasharray="8 6" strokeLinecap="round"
                      strokeOpacity=".55"
                      style={{animation:`${flowAnim} ${dur} linear ${870+i*55}ms infinite`}}/>
                  </g>
                );
              })}
            </svg>

            {/* ── Expanding pulse rings (background) ── */}
            {[0,1,2].map(i => (
              <div key={i} style={{
                position:'absolute', left:HX, top:HY,
                width:100, height:100,
                border:'1.5px solid rgba(204,31,31,.42)',
                borderRadius:'50%',
                animation:`ciq-pulse-ring 2.7s ease-out ${370+i*900}ms infinite`,
              }}/>
            ))}

            {/* ── Hub: pedestal + orb + spinning rings ── */}
            <div style={{
              position:'absolute', left:HX, top:HY,
              display:'flex', flexDirection:'column', alignItems:'center',
              animation:'ciq-hub-in .65s cubic-bezier(0.34,1.56,0.64,1) 370ms both',
            }}>
              {/* Platform base */}
              <div style={{
                width:124, height:8,
                background:'linear-gradient(180deg,#2a0808,#170404)',
                border:'1px solid rgba(204,31,31,.3)',
                borderRadius:'3px 3px 0 0',
                boxShadow:'0 6px 28px rgba(204,31,31,.2)',
              }}/>
              {/* Pedestal */}
              <div style={{
                width:106, height:14,
                background:'linear-gradient(180deg,#1e0606,#120303)',
                border:'1px solid rgba(204,31,31,.38)', borderTop:'none',
                borderRadius:'0 0 6px 6px',
                boxShadow:'0 0 20px rgba(204,31,31,.25), inset 0 -2px 8px rgba(0,0,0,.5)',
                marginBottom:-4,
              }}/>
              {/* Orb */}
              <div style={{
                position:'relative',
                width:88, height:88, borderRadius:'50%',
                background:'radial-gradient(circle at 37% 30%, #ff8080, #CC1F1F 44%, #8B0000)',
                animation:'ciq-orb-pulse 2.4s ease-in-out infinite',
                display:'flex', alignItems:'center', justifyContent:'center',
                overflow:'visible', zIndex:2,
              }}>
                {/* Spinning ring 1 */}
                <div style={{
                  position:'absolute',
                  left:-15, top:-15, width:118, height:118,
                  borderRadius:'50%',
                  border:'1px solid rgba(204,31,31,.18)',
                  borderTopColor:'rgba(204,31,31,.65)',
                  borderRightColor:'rgba(204,31,31,.32)',
                  animation:'ciq-ring-spin 5s linear infinite',
                  pointerEvents:'none',
                }}/>
                {/* Spinning ring 2 */}
                <div style={{
                  position:'absolute',
                  left:-27, top:-27, width:142, height:142,
                  borderRadius:'50%',
                  border:'1px solid rgba(59,139,212,.1)',
                  borderTopColor:'rgba(59,139,212,.38)',
                  animation:'ciq-ring-spin 9s linear infinite reverse',
                  pointerEvents:'none',
                }}/>
                <span style={{
                  color:'#fff', fontSize:20, fontWeight:900,
                  fontFamily:'system-ui,sans-serif',
                  textShadow:'0 0 16px rgba(255,255,255,.95)',
                  letterSpacing:'-.02em', position:'relative', zIndex:1,
                }}>AI</span>
              </div>
            </div>

            {/* ── Module cards ── */}
            {MODULES.map((m, i) => (
              <div key={m.id} style={{
                position:'absolute', left:m.x, top:m.y,
                animationName:`${FLOAT_NAMES[i]}, ciq-card-in`,
                animationDuration:`${FLOAT_DURS[i]}, .45s`,
                animationTimingFunction:'ease-in-out, ease',
                animationIterationCount:'infinite, 1',
                animationDelay:`${m.delay}ms, ${m.delay}ms`,
                animationFillMode:'both, both',
              }}>
                <div style={{
                  width:145,
                  background:'rgba(6,3,3,.92)',
                  border:`1px solid ${m.lcolor}35`,
                  borderRadius:6,
                  padding:'10px 12px',
                  backdropFilter:'blur(8px)',
                  boxShadow:`0 0 20px ${m.lcolor}14, 0 6px 26px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,255,255,.05)`,
                }}>
                  {/* Card header */}
                  <div style={{
                    display:'flex', alignItems:'center', gap:7, marginBottom:10,
                  }}>
                    {/* Status dot */}
                    <div style={{
                      width:5, height:5, borderRadius:'50%', flexShrink:0,
                      background:m.lcolor,
                      boxShadow:`0 0 6px ${m.lcolor}cc`,
                      animation:'ciq-dot-pulse 2s ease-in-out infinite',
                      animationDelay:`${i*0.3}s`,
                    }}/>
                    {/* Label */}
                    <span style={{
                      fontSize:9, fontWeight:600,
                      color:'rgba(255,255,255,.68)',
                      letterSpacing:'.12em', textTransform:'uppercase',
                      fontFamily:'"Courier New",monospace',
                      flex:1,
                    }}>{m.label}</span>
                    {/* Icon */}
                    <div style={{opacity:.82, flexShrink:0}}>{m.icon}</div>
                  </div>
                  {/* Mini chart */}
                  {m.chart}
                </div>
              </div>
            ))}

          </div>{/* iso scene */}
        </div>

        {/* ════════════════════════════════
            UI OVERLAY
            ════════════════════════════════ */}
        <div style={{
          position:'absolute', inset:0, zIndex:20, pointerEvents:'none',
          transition: exiting ? 'opacity .7s' : undefined,
          opacity: exiting ? 0 : 1,
        }}>
          {/* Logo */}
          <div style={{
            position:'absolute', top:26, left:0, right:0,
            display:'flex', justifyContent:'center',
            animation:'ciq-fade-in .6s ease 2.4s both',
          }}>
            <ChainIQLogo width={112}/>
          </div>

          {/* Hero title */}
          <div style={{
            position:'absolute', top:'10%', left:0, right:0, textAlign:'center',
            animation:'ciq-fade-up .75s ease 2.55s both',
          }}>
            <div style={{
              fontSize:'clamp(26px,5.5vw,68px)',
              fontWeight:800,
              fontFamily:'"Syne","Inter",system-ui,sans-serif',
              letterSpacing:'-.025em', lineHeight:.95,
            }}>
              <span style={{color:'#CC1F1F', animation:'ciq-title-glow 2.6s ease-in-out infinite'}}>AI</span>
              <span style={{color:'rgba(255,255,255,.62)'}}> + </span>
              <span style={{color:'rgba(255,255,255,.95)'}}>PROCUREMENT</span>
            </div>
            <div style={{
              marginTop:11, fontSize:11, letterSpacing:'.3em',
              color:'rgba(255,255,255,.3)',
              fontFamily:'"DM Mono","Courier New",monospace',
              textTransform:'uppercase',
              animation:'ciq-fade-up .6s ease 2.8s both',
            }}>
              Sourcing Intelligence Platform
            </div>
          </div>

          {/* Enter button + tagline */}
          <div style={{
            position:'absolute', bottom:54, left:0, right:0,
            display:'flex', flexDirection:'column', alignItems:'center', gap:12,
          }}>
            <button
              onClick={(e) => { e.stopPropagation(); exit(); }}
              style={{
                pointerEvents:'auto',
                background:'transparent',
                border:'1.5px solid rgba(204,31,31,.65)',
                borderRadius:4,
                color:'white',
                fontSize:13, fontWeight:600, letterSpacing:'.2em',
                padding:'16px 42px',
                cursor:'pointer',
                fontFamily:'"DM Mono","Courier New",monospace',
                textTransform:'uppercase',
                transition:'background .25s, box-shadow .25s, transform .2s',
                animation:'ciq-btn-in .5s ease 3.7s both',
              }}
              onMouseEnter={e => {
                const el = e.currentTarget;
                el.style.background='rgba(204,31,31,.14)';
                el.style.boxShadow='0 0 26px rgba(204,31,31,.38)';
                el.style.transform='translateY(-2px)';
              }}
              onMouseLeave={e => {
                const el = e.currentTarget;
                el.style.background='transparent';
                el.style.boxShadow='none';
                el.style.transform='translateY(0)';
              }}
            >
              REQUEST INTELLIGENCE →
            </button>
            <div style={{
              fontSize:10, letterSpacing:'.2em',
              color:'rgba(255,255,255,.18)',
              fontFamily:'"DM Mono","Courier New",monospace',
              textTransform:'uppercase',
              animation:'ciq-fade-in .4s ease 4.1s both',
            }}>
              Audit-Ready Autonomous Sourcing · START Hack 2026
            </div>
          </div>
        </div>

      </div>
    </>
  );
}
