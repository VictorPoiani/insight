'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { IntroItem, NitroCosmetics, getNitroItem } from '@/lib/nitro/catalog';
import { prefersReducedMotion, useNitro, useProfileCosmetics } from './NitroProvider';
import dynamic from 'next/dynamic';
import { createClient } from '@/lib/supabase/client';

// cenas ilustradas das aberturas (~118 KB de JS+CSS): só baixa quando uma toca
const IntroScene = dynamic(() => import('./intro/scenes').then((m) => m.IntroScene), { ssr: false });

type CSSVars = CSSProperties & Record<`--${string}`, string | number>;

function rand(seed: number) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Camada de tela cheia que toca uma animação de abertura uma vez.
 * Clique ou qualquer tecla pula. Não bloqueia a leitura do perfil por baixo.
 */
/** Quanto esperar o vídeo começar antes de desistir e tocar a cena animada. */
const VIDEO_WAIT_MS = 1400;

export function IntroOverlay({ intro, onDone }: { intro: IntroItem; onDone: () => void }) {
  // 'wait': vídeo carregando (animações pausadas) · 'video': tocando · 'scene': cena CSS
  const [mode, setMode] = useState<'wait' | 'video' | 'scene'>(intro.video ? 'wait' : 'scene');
  const videoRef = useRef<HTMLVideoElement>(null);
  const src = useMemo(() => {
    if (!intro.video) return null;
    const portrait = typeof window !== 'undefined' && window.innerHeight > window.innerWidth;
    return `/nitro/intro/video/${intro.video}-${portrait ? 'port' : 'land'}.mp4`;
  }, [intro.video]);

  useEffect(() => {
    if (mode !== 'wait') return;
    const t = setTimeout(() => setMode('scene'), VIDEO_WAIT_MS);
    return () => clearTimeout(t);
  }, [mode]);

  useEffect(() => {
    if (mode === 'wait') return;
    const timer = setTimeout(onDone, intro.durationMs + 150);
    const onKey = () => onDone();
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKey);
    };
  }, [intro, onDone, mode]);

  const particles = useMemo(() => {
    const p = intro.particles;
    if (!p) return [];
    return Array.from({ length: p.count }, (_, i) => {
      const colors = p.colors?.length ? p.colors : ['#ffffff'];
      const angle = rand(i + 1) * Math.PI * 2;
      const dist = 25 + rand(i + 5) * 45;
      const style: CSSVars = {
        '--x': `${Math.round(rand(i + 2) * 100)}%`,
        '--y': `${Math.round(rand(i + 9) * 60)}%`,
        '--dx': `${Math.round((rand(i + 4) - 0.5) * 30)}vw`,
        '--tx': `${Math.round(Math.cos(angle) * dist)}vmax`,
        '--ty': `${Math.round(Math.sin(angle) * dist)}vmax`,
        '--a': `${Math.round(rand(i + 3) * 360)}deg`,
        // 3 planos de profundidade: perto (grande, rápido), meio, longe (pequeno, lento, apagado)
        '--s': `${Math.round((12 + rand(i + 6) * 18) * [1.35, 1, 0.6][i % 3])}px`,
        '--zo': [1, 0.85, 0.5][i % 3],
        '--zf': [0.8, 1, 1.25][i % 3],
        '--d': `${(rand(i + 8) * intro.durationMs * 0.35) / 1000}s`,
        '--c': colors[i % colors.length],
      };
      return { key: i, style };
    });
  }, [intro]);

  const rootStyle: CSSVars = {
    '--nx-dur': `${intro.durationMs}ms`,
    '--nx-rbg': intro.reveal
      ? intro.reveal.colors.length > 1
        ? `linear-gradient(160deg, ${intro.reveal.colors.join(', ')})`
        : intro.reveal.colors[0]
      : 'transparent',
  };

  return (
    <div
      className={`nx-intro${mode === 'wait' ? ' nx-intro--wait' : ''}`}
      style={rootStyle}
      onClick={onDone}
      role="presentation"
      aria-hidden
      data-intro={intro.id}
    >
      {src && mode !== 'scene' ? (
        <video
          ref={videoRef}
          className="nx-intro-video"
          src={src}
          autoPlay
          muted
          playsInline
          preload="auto"
          disablePictureInPicture
          onPlaying={() => setMode((m) => (m === 'wait' ? 'video' : m))}
          onError={() => setMode('scene')}
        />
      ) : intro.scene ? (
        <IntroScene id={intro.scene} />
      ) : intro.reveal?.kind === 'split' ? (
        <>
          <div className="nx-rv nx-rv-half nx-rv-half--l" />
          <div className="nx-rv nx-rv-half nx-rv-half--r" />
          <div className="nx-rv-ribbon" />
        </>
      ) : intro.reveal ? (
        <div className={`nx-rv nx-rv--${intro.reveal.kind}`} />
      ) : null}

      {!intro.scene && !intro.video && <div className="nx-vignette" />}
      {!intro.scene && !intro.video && <div className="nx-sweep" />}
      {!intro.scene && intro.fx === 'speedlines' && <div className="nx-fx nx-fx--speedlines" />}
      {!intro.scene && intro.fx === 'glitch' && <div className="nx-fx nx-fx--glitch" />}
      {!intro.scene && intro.fx === 'flash' && <div className="nx-fx nx-fx--flash" />}

      {!intro.scene && intro.particles &&
        particles.map((p) => (
          <span key={p.key} className={`nx-ip nx-ip--${intro.particles!.mode}`} style={p.style}>

          </span>
        ))}

      <span className="nx-intro-skip">Toque para pular</span>
    </div>
  );
}

/** Escolhe qual abertura tocar para um perfil (patente 4/5 tem prioridade). */
export function resolveIntro(
  cosmetics: NitroCosmetics | null,
  level: number
): IntroItem | null {
  // Níveis 4 e 5 ganham a abertura da patente automaticamente,
  // mesmo sem nenhum cosmético salvo (o dono pode desligar em levelAnimation)
  if (level >= 4 && cosmetics?.levelAnimation !== false) {
    const tier = getNitroItem(level >= 5 ? 'intro-tier-5' : 'intro-tier-4', 'intro');
    if (tier) return tier;
  }
  if (!cosmetics || cosmetics.introEnabled === false) return null;
  return getNitroItem(cosmetics.intro, 'intro');
}

/**
 * Toca a abertura do perfil uma vez por sessão, respeitando:
 * toggle do dono, preferência do visitante e "reduzir movimento".
 */
export function ProfileIntro({
  profile,
}: {
  profile: { id: string; cosmetics?: NitroCosmetics | null; contributor_level?: number | null };
}) {
  const cosmetics = useProfileCosmetics(profile);
  const { prefs, viewer } = useNitro();
  const [intro, setIntro] = useState<IntroItem | null>(null);

  // Estatística de vitrine: "perfil visto X vezes com essa abertura / esse banner".
  // Conta quem visitou (logado, não o dono), uma vez por pessoa por dia — o banco garante.
  const savedIntro = profile.cosmetics?.intro ?? null;
  const savedBanner = profile.cosmetics?.banner ?? null;
  useEffect(() => {
    if (!viewer || viewer.id === profile.id || (!savedIntro && !savedBanner)) return;
    const key = `nitro-view-${profile.id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      // sem sessionStorage: o banco ainda conta só uma vez por dia
    }
    createClient().rpc('nitro_record_profile_view', { p_profile: profile.id }).then(() => {});
  }, [viewer, profile.id, savedIntro, savedBanner]);

  useEffect(() => {
    const chosen = resolveIntro(cosmetics, profile.contributor_level ?? 0);
    if (!chosen || !prefs.playIntros || prefersReducedMotion()) return;
    const key = `nitro-intro-${profile.id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    } catch {
      // sem sessionStorage: toca mesmo assim
    }
    setIntro(chosen);
    // Só na montagem / troca de perfil
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile.id, cosmetics?.intro, cosmetics?.introEnabled, cosmetics?.levelAnimation, profile.contributor_level]);

  if (!intro) return null;
  return <IntroOverlay intro={intro} onDone={() => setIntro(null)} />;
}
