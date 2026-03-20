import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mail, Lock, User, ArrowRight, Loader2, Eye, EyeOff } from 'lucide-react';

interface LoginUser {
  user_id: number;
  email: string;
  full_name: string;
  role: string;
  avatar_url: string | null;
}

interface LoginPageProps {
  apiBase: string;
  onLogin: (user: LoginUser) => void;
}

/* ── Particle canvas (lightweight) ─── */
interface Particle { x: number; y: number; vx: number; vy: number; r: number; alpha: number; }

function useParticles(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  const particlesRef = useRef<Particle[]>([]);
  const rafRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const dpr = window.devicePixelRatio || 1;

    function resize() {
      const w = window.innerWidth, h = window.innerHeight;
      canvas!.width = w * dpr; canvas!.height = h * dpr;
      canvas!.style.width = w + 'px'; canvas!.style.height = h + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      particlesRef.current = Array.from({ length: 60 }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.2, vy: (Math.random() - 0.5) * 0.2,
        r: Math.random() * 1.2 + 0.3, alpha: Math.random() * 0.15 + 0.03,
      }));
    }
    resize();
    window.addEventListener('resize', resize);

    function draw() {
      const w = window.innerWidth, h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      const ps = particlesRef.current;
      ps.forEach(p => {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0) p.x = w; if (p.x > w) p.x = 0;
        if (p.y < 0) p.y = h; if (p.y > h) p.y = 0;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = '#E30613'; ctx.globalAlpha = p.alpha; ctx.fill();
      });
      ctx.globalAlpha = 0.03; ctx.strokeStyle = '#E30613'; ctx.lineWidth = 0.5;
      for (let i = 0; i < ps.length; i++) {
        for (let j = i + 1; j < ps.length; j++) {
          const dx = ps[i].x - ps[j].x, dy = ps[i].y - ps[j].y;
          if (dx * dx + dy * dy < 8000) {
            ctx.beginPath(); ctx.moveTo(ps[i].x, ps[i].y); ctx.lineTo(ps[j].x, ps[j].y); ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
      rafRef.current = requestAnimationFrame(draw);
    }
    rafRef.current = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(rafRef.current); window.removeEventListener('resize', resize); };
  }, [canvasRef]);
}

export default function LoginPage({ apiBase, onLogin }: LoginPageProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useParticles(canvasRef);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const body = mode === 'login'
        ? { email, password }
        : { email, password, full_name: fullName };

      const res = await fetch(`${apiBase}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Something went wrong');
        setLoading(false);
        return;
      }

      onLogin(data.user);
    } catch {
      setError('Cannot connect to server. Try again later.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden"
         style={{ background: 'radial-gradient(ellipse at center, #111118 0%, #0a0a0f 50%, #050508 100%)' }}>

      {/* Particle canvas */}
      <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, zIndex: 0 }} />

      {/* Subtle radial glow */}
      <div className="absolute inset-0 pointer-events-none" style={{ zIndex: 1 }}>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full"
             style={{ background: 'radial-gradient(circle, rgba(227,6,19,0.06) 0%, transparent 70%)' }} />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: 'easeOut' }}
        className="relative w-full max-w-md mx-4"
        style={{ zIndex: 10 }}
      >
        {/* Logo + Branding */}
        <div className="text-center mb-8">
          <img src="/CHAINIQ-logoo.png" alt="ChainIQ" className="h-10 mx-auto mb-5" style={{ filter: 'brightness(1.1)' }} />
          <div className="mb-2">
            <span style={{ fontFamily: '"Space Grotesk", sans-serif', fontSize: 'clamp(28px, 5vw, 42px)', fontWeight: 800, color: '#E30613' }}>AI</span>
            <span style={{ fontFamily: '"Space Grotesk", sans-serif', fontSize: 'clamp(18px, 3vw, 28px)', fontWeight: 300, color: 'rgba(255,255,255,0.2)', margin: '0 8px' }}>+</span>
            <span style={{ fontFamily: '"Space Grotesk", sans-serif', fontSize: 'clamp(24px, 4.5vw, 38px)', fontWeight: 800, color: 'rgba(255,255,255,0.85)', letterSpacing: '-0.02em' }}>PROCUREMENT</span>
          </div>
          <p style={{ fontFamily: '"IBM Plex Sans", sans-serif', fontSize: 10, fontWeight: 600, letterSpacing: '0.3em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.2)' }}>
            Sourcing Intelligence Platform
          </p>
        </div>

        {/* Card */}
        <div className="rounded-2xl overflow-hidden border"
             style={{ background: 'linear-gradient(135deg, rgba(25,25,35,0.9), rgba(15,15,22,0.95))', borderColor: 'rgba(255,255,255,0.06)', backdropFilter: 'blur(20px)', boxShadow: '0 25px 60px rgba(0,0,0,0.5)' }}>
          {/* Tab toggle */}
          <div className="flex" style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <button
              onClick={() => { setMode('login'); setError(''); }}
              className="flex-1 py-3.5 text-sm font-semibold transition-colors relative"
              style={{ color: mode === 'login' ? '#fff' : 'rgba(255,255,255,0.3)' }}
            >
              Sign In
              {mode === 'login' && (
                <motion.div layoutId="tab-indicator" className="absolute bottom-0 left-0 right-0 h-0.5" style={{ background: '#E30613' }} />
              )}
            </button>
            <button
              onClick={() => { setMode('register'); setError(''); }}
              className="flex-1 py-3.5 text-sm font-semibold transition-colors relative"
              style={{ color: mode === 'register' ? '#fff' : 'rgba(255,255,255,0.3)' }}
            >
              Create Account
              {mode === 'register' && (
                <motion.div layoutId="tab-indicator" className="absolute bottom-0 left-0 right-0 h-0.5" style={{ background: '#E30613' }} />
              )}
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <AnimatePresence mode="wait">
              {error && (
                <motion.div
                  key="error"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="rounded-lg px-4 py-2.5 text-xs font-medium"
                  style={{ background: 'rgba(227,6,19,0.1)', border: '1px solid rgba(227,6,19,0.2)', color: '#E30613' }}
                >
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence mode="wait">
              {mode === 'register' && (
                <motion.div
                  key="name-field"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'rgba(255,255,255,0.35)' }}>
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'rgba(255,255,255,0.2)' }} />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Edwin Soto"
                      className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg transition-all"
                      style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#fff', outline: 'none' }}
                      onFocus={(e) => e.currentTarget.style.borderColor = 'rgba(227,6,19,0.4)'}
                      onBlur={(e) => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'}
                      required={mode === 'register'}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'rgba(255,255,255,0.35)' }}>
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'rgba(255,255,255,0.2)' }} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg transition-all"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#fff', outline: 'none' }}
                  onFocus={(e) => e.currentTarget.style.borderColor = 'rgba(227,6,19,0.4)'}
                  onBlur={(e) => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'}
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'rgba(255,255,255,0.35)' }}>
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'rgba(255,255,255,0.2)' }} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 text-sm rounded-lg transition-all"
                  style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', color: '#fff', outline: 'none' }}
                  onFocus={(e) => e.currentTarget.style.borderColor = 'rgba(227,6,19,0.4)'}
                  onBlur={(e) => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'}
                  required
                  minLength={6}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: 'rgba(255,255,255,0.3)' }}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-all disabled:opacity-60 disabled:cursor-not-allowed"
              style={{ background: '#E30613', color: '#fff', boxShadow: '0 4px 20px rgba(227,6,19,0.3)' }}
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  {mode === 'login' ? 'Sign In' : 'Create Account'}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Footer */}
          <div className="px-6 pb-5 text-center">
            <p className="text-[11px]" style={{ color: 'rgba(255,255,255,0.2)' }}>
              {mode === 'login'
                ? "Don't have an account? Click Create Account above."
                : 'Already registered? Switch to Sign In above.'}
            </p>
          </div>
        </div>

        {/* Bottom branding */}
        <p className="text-center mt-6 font-medium tracking-wider uppercase"
           style={{ fontSize: 9, color: 'rgba(255,255,255,0.1)', letterSpacing: '0.25em' }}>
          Audit-Ready Autonomous Sourcing &middot; Start Hack 2026
        </p>
      </motion.div>
    </div>
  );
}
