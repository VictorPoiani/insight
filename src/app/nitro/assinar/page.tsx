'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import {
  FontItem,
  FrameItem,
  IntroItem,
  NITRO_BUNDLES,
  NITRO_ITEMS,
  getNitroItem,
  TagItem,
  ThemeItem,
  TitleItem,
  type BannerItem,
} from '@/lib/nitro/catalog';
import { ThemeMiniature } from '@/components/nitro/ThemeMiniature';
import { useNitro } from '@/components/nitro/NitroProvider';
import { CosmeticAvatar, FramePreview, NameFont, NitroBadge, TagPill, TitleText } from '@/components/nitro/Cosmetics';
import { IntroOverlay } from '@/components/nitro/ProfileIntro';
import { BannerArt } from '@/components/nitro/NitroBanner';
import { NitroReactionGlyph } from '@/components/nitro/NitroReactions';
import { NITRO_REACTIONS, NITRO_SETS } from '@/lib/nitro/features';
import { InsightAsterisk } from '@/components/brand/InsightAsterisk';
import { NITRO_PRICE_BRL, describeNitroSource } from '@/lib/nitro/entitlement';
import { useNitroBilling } from '@/lib/nitro/useNitroBilling';
import './assinar.css';

const PRICE = NITRO_PRICE_BRL.toFixed(2).replace('.', ',');

const nitroOnly = <T extends { requirement: { type: string } }>(i: T) => i.requirement.type === 'nitro';
const FRAMES = NITRO_ITEMS.filter((i): i is FrameItem => i.kind === 'frame' && nitroOnly(i));
const TITLES = NITRO_ITEMS.filter((i): i is TitleItem => i.kind === 'title' && nitroOnly(i));
const TAGS = NITRO_ITEMS.filter((i): i is TagItem => i.kind === 'tag' && nitroOnly(i));
const INTROS = NITRO_ITEMS.filter((i): i is IntroItem => i.kind === 'intro' && nitroOnly(i));
const THEMES = NITRO_ITEMS.filter((i): i is ThemeItem => i.kind === 'theme');
const FONTS = NITRO_ITEMS.filter((i): i is FontItem => i.kind === 'font');
const BANNERS = NITRO_ITEMS.filter((i): i is BannerItem => i.kind === 'banner');
/** Vitrine da página de planos: alguns banners que se revezam. */
const BANNER_SHOW = ['banner-ipe', 'banner-galaxia', 'banner-neon', 'banner-biolum', 'banner-aurora', 'banner-synthwave']
  .map((id) => BANNERS.find((b) => b.id === id))
  .filter((b): b is BannerItem => !!b);

/** Troca o índice a cada `ms` (pausado com movimento reduzido). */
function useCycle(length: number, ms: number) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (length < 2) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setI((v) => (v + 1) % length), ms);
    return () => clearInterval(t);
  }, [length, ms]);
  return i;
}

/** Revela o bloco ao entrar na tela. */
function Reveal({ children, delay = 0, className = '' }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setShown(true);
      return;
    }
    // threshold 0: blocos largos/altos (ou maiores que a tela) também aparecem
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0, rootMargin: '0px 0px -8% 0px' }
    );
    io.observe(el);
    // garantia: nada fica invisível se o observador não disparar
    const t = setTimeout(() => setShown(true), 2500);
    return () => {
      io.disconnect();
      clearTimeout(t);
    };
  }, []);
  return (
    <div ref={ref} className={`na-reveal ${shown ? 'is-in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/** Linha de recurso: texto de um lado, demonstração viva do outro. */
function Feature({
  eyebrow,
  title,
  text,
  stat,
  demo,
  flip,
  tone = 'violet',
}: {
  tone?: 'violet' | 'pink' | 'cyan' | 'amber' | 'green';
  eyebrow: string;
  title: string;
  text: string;
  stat?: string;
  demo: ReactNode;
  flip?: boolean;
}) {
  return (
    <Reveal className={`na-feature na-tone-${tone} ${flip ? 'na-feature--flip' : ''}`}>
      <div className="na-feature-copy">
        <p className="na-kicker">{eyebrow}</p>
        <h3 className="na-h3">{title}</h3>
        <p className="na-text">{text}</p>
        {stat && <p className="na-stat">{stat}</p>}
      </div>
      <div className="na-stage">{demo}</div>
    </Reveal>
  );
}

/** Recurso menor, na grade de extras. */
function Extra({ title, text, demo, soon }: { title: string; text: string; demo: ReactNode; soon?: boolean }) {
  return (
    <div className="na-extra">
      <div className="na-extra-demo">{demo}</div>
      <h4 className="na-h4">
        {title}
        {soon && <span className="na-soon-tag">Em breve</span>}
      </h4>
      <p className="na-text na-text--sm">{text}</p>
    </div>
  );
}

const FAQ: [string, string][] = [
  ['O Nitro muda o que eu posso postar?', 'Não. O Nitro é só visual e comunidade. Limites de upload, criação de tópicos e comunidades continuam vindo dos Níveis de Contribuinte.'],
  ['Posso testar antes de assinar?', 'Pode. A galeria tem um provador: você aplica qualquer moldura, abertura, tema ou estilo de nome no seu próprio perfil, só para você ver.'],
  ['Como cancelo?', 'Quando quiser, nas configurações. Seus itens ficam guardados e voltam se você assinar de novo.'],
  ['E se eu chegar ao Nível 5?', 'Grão-Mestre ganha o Nitro vitalício. Quem já assinava recebe a mensalidade de volta.'],
];

const AVATAR = '/assets/net/default-perfil';

type PlanState = 'open' | 'subscribed' | 'lifetime';

/** Botão do card do Nitro: assinar só aparece sem assinatura viva (ou depois de cancelar). */
function PlanCta({ state, billing, starting, onSubscribe }: { state: PlanState; billing: boolean; starting: boolean; onSubscribe: () => void }) {
  if (state === 'lifetime') return <span className="na-plan-soon na-plan-soon--ok">Vitalício ativo</span>;
  if (state === 'subscribed') return <span className="na-plan-soon na-plan-soon--ok">Assinatura ativa</span>;
  if (!billing) return <span className="na-plan-soon">Em breve</span>;
  return (
    <button type="button" className="na-btn na-btn--primary na-plan-btn" disabled={starting} onClick={onSubscribe}>
      {starting ? 'Abrindo…' : 'Assinar agora'}
    </button>
  );
}

export default function NitroCheckoutPage() {
  const { viewer, hasAccess, entitlement } = useNitro();
  const [testing, setTesting] = useState<IntroItem | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const billing = useNitroBilling();
  const lifetime = entitlement.lifetime || viewer?.role === 'admin' || Boolean(viewer?.has_lifetime_nitro);
  const subscribed = viewer?.nitro_status === 'active' || viewer?.nitro_status === 'past_due';
  const planState: PlanState = lifetime ? 'lifetime' : subscribed ? 'subscribed' : 'open';

  // volta do Mercado Pago: a ativação chega pelo webhook em alguns segundos
  useEffect(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('retorno')) {
      setNotice('Recebemos o retorno do Mercado Pago. Assim que o pagamento for aprovado, o Nitro é ativado automaticamente — pode levar alguns minutos.');
    }
  }, []);

  async function subscribe() {
    if (!billing.enabled) {
      setNotice('A assinatura abre em breve. Enquanto isso, experimente tudo no provador!');
      return;
    }
    if (!viewer) {
      window.location.href = '/login?next=/nitro/assinar';
      return;
    }
    setStarting(true);
    setNotice(null);
    try {
      const res = await fetch('/api/nitro/checkout', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      setNotice(data.error || 'Não foi possível abrir o pagamento agora.');
    } catch {
      setNotice('Sem conexão. Tente de novo.');
    }
    setStarting(false);
  }

  const frameI = useCycle(FRAMES.length, 2200);
  const titleI = useCycle(TITLES.length, 1800);
  const introI = useCycle(INTROS.length, 2600);
  const themeI = useCycle(THEMES.length, 2400);
  const fontI = useCycle(FONTS.length, 1700);
  const bannerI = useCycle(BANNER_SHOW.length, 4000);
  const avatar = viewer?.avatar_url || AVATAR;
  const name = viewer?.display_name || viewer?.full_name || viewer?.username || 'Seu nome';

  const tagRows = useMemo(() => {
    const half = Math.ceil(TAGS.length / 2);
    return [TAGS.slice(0, half), TAGS.slice(half)];
  }, []);

  const frame = FRAMES[frameI];
  const title = TITLES[titleI];
  const intro = INTROS[introI];

  const stats: [number, string][] = [
    [FRAMES.length, 'molduras'],
    [INTROS.length, 'aberturas'],
    [THEMES.length, 'temas de app'],
    [FONTS.length, 'estilos de nome'],
    [TITLES.length, 'títulos'],
    [TAGS.length, 'tags'],
  ];
  const tag = TAGS[titleI % TAGS.length];
  const banner = BANNER_SHOW[bannerI];

  const cta =
    planState !== 'open' ? (
      <Link href="/nitro" className="na-btn na-btn--primary">
        Abrir minha galeria
      </Link>
    ) : (
      <button
        type="button"
        className="na-btn na-btn--primary"
        aria-disabled={!billing.enabled || starting}
        disabled={starting}
        onClick={() => void subscribe()}
      >
        {starting
          ? 'Abrindo o Mercado Pago…'
          : !billing.enabled
            ? 'Assinatura em breve'
            : viewer?.nitro_status === 'canceled' && hasAccess
              ? 'Assinar de novo'
              : `Assinar por R$ ${PRICE}/mês`}
      </button>
    );

  return (
    <div className="na-page">
      <div aria-hidden className="na-bg" />

      <div className="na-wrap">
        <nav className="na-top">
          <Link href="/nitro" className="na-back">
            <ArrowLeft className="w-4 h-4" /> Galeria
          </Link>
          {!billing.enabled && <span className="na-status">Assinaturas abrem em breve</span>}
        </nav>

        {/* HERO */}
        <section className="na-hero">
          <p className="na-brand">
            <NitroBadge size={18} /> Insight Nitro
          </p>
          <h1 className="na-h1">
            Seu perfil,
            <br />
            <span className="na-grad">do seu jeito.</span>
          </h1>
          <p className="na-lead">
            Molduras animadas, aberturas de perfil, temas para o app inteiro e estilos de nome. Por R$ {PRICE} por
            mês, ou grátis para sempre no Nível 5.
          </p>
          <div className="na-ctas">
            {cta}
            <Link href="/nitro" className="na-btn na-btn--ghost">
              Experimentar no provador
            </Link>
          </div>
          {notice && <p className="na-notice">{notice}</p>}
          {hasAccess && <p className="na-notice">Seu acesso: {describeNitroSource(entitlement)}</p>}

          {/* Cartão de perfil vivo */}
          <div className="na-showcase">
            <div className="na-profile">
              <div className="na-profile-banner">
                {banner && <BannerArt key={banner.id} item={banner} />}
              </div>
              <div className="na-profile-row">
                <div className="na-profile-avatar">
                  {frame && (
                    <FramePreview key={frame.id} frameId={frame.id} size={112} live>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={avatar} alt="" className="w-28 h-28 rounded-full object-cover bg-neutral-800" />
                    </FramePreview>
                  )}
                </div>
                <div className="na-profile-id">
                  <p className="na-profile-name">
                    {title ? <TitleText key={title.id} title={title}>{name}</TitleText> : name}
                    <NitroBadge size={18} />
                  </p>
                  <div className="na-profile-tags">{tag && <TagPill key={tag.id} tagId={tag.id} />}</div>
                </div>
              </div>
              <dl className="na-profile-meta">
                <div>
                  <dt>Moldura</dt>
                  <dd key={frame?.id} className="na-fade-in">{frame?.name}</dd>
                </div>
                <div>
                  <dt>Título</dt>
                  <dd key={title?.id} className="na-fade-in">{title?.name}</dd>
                </div>
                <div>
                  <dt>Banner</dt>
                  <dd key={banner?.id} className="na-fade-in">{banner?.name}</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* NÚMEROS */}
        <Reveal>
          <ul className="na-stats">
            {stats.map(([n, label]) => (
              <li key={label}>
                <strong>{n}</strong>
                <span>{label}</span>
              </li>
            ))}
          </ul>
        </Reveal>

        {/* RECURSOS */}
        <section className="na-section">
          <Feature
            tone="violet"
            eyebrow="Molduras"
            title="Molduras que se mexem"
            stat={`${FRAMES.length} molduras, de fogo e aurora a bichinhos modelados em 3D`}
            text="Renderizadas quadro a quadro e animadas no perfil, nos posts e nas listas. Ficam paradas quando a página pede economia."
            demo={
              <div className="na-frame-row">
                {[0, 1, 2].map((k) => {
                  const f = FRAMES[(frameI + k * 5) % FRAMES.length];
                  const sz = k === 1 ? 96 : 68;
                  return (
                    <FramePreview key={`${k}-${f.id}`} frameId={f.id} size={sz} live>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={avatar} alt="" className="rounded-full object-cover bg-neutral-800" style={{ width: sz, height: sz }} />
                    </FramePreview>
                  );
                })}
              </div>
            }
          />

          <Feature
            tone="pink"
            flip
            eyebrow="Aberturas"
            title="Uma entrada para quem visita"
            stat={`${INTROS.length} cenas`}
            text="Uma animação curta toca quando alguém abre seu perfil: selo arcano, grimório vivo, eclipse carmesim, cristais do éter e muito mais."
            demo={
              <button type="button" className="na-intro" onClick={() => intro && setTesting(intro)}>
                <span className="na-play" aria-hidden />
                <span className="na-intro-label">
                  <small>Assistir</small>
                  <span key={intro?.id} className="na-fade-in">{intro?.name}</span>
                </span>
              </button>
            }
          />

          <Feature
            tone="cyan"
            eyebrow="Temas de app"
            title="O Insight inteiro na sua cor"
            stat={`${THEMES.length} temas, incluindo Vidro e Vidro Noturno`}
            text="Troque as cores do app todo, do feed às configurações. O tema é só seu: quem visita continua vendo o padrão."
            demo={
              <div className="na-theme-row">
                {[0, 1, 2].map((k) => {
                  const t = THEMES[(themeI + k) % THEMES.length];
                  return (
                    <figure key={`${k}-${t.id}`} className={`na-theme ${k === 1 ? 'is-main' : ''}`}>
                      <ThemeMiniature themeId={t.id} name={name} large={k === 1} />
                      <figcaption>{t.name}</figcaption>
                    </figure>
                  );
                })}
              </div>
            }
          />

          <Feature
            tone="amber"
            flip
            eyebrow="Nome e título"
            title="Seu nome com personalidade"
            stat={`${FONTS.length} estilos de nome e ${TITLES.length} efeitos de título`}
            text="Pixel, gótica, neon, máquina de escrever, caligrafia… combine o estilo com um título que brilha, flui ou pega fogo."
            demo={
              <div className="na-name-demo">
                <span className="na-name-line">
                  {FONTS[fontI] && (
                    <NameFont key={FONTS[fontI].id} font={FONTS[fontI]}>
                      {name}
                    </NameFont>
                  )}
                </span>
                <small key={FONTS[fontI]?.id} className="na-fade-in">{FONTS[fontI]?.name}</small>
                <span className="na-name-line na-name-line--title">
                  {title && (
                    <TitleText key={title.id} title={title}>
                      {name}
                    </TitleText>
                  )}
                </span>
                <small key={title?.id} className="na-fade-in">{title?.name}</small>
              </div>
            }
          />

          <Feature
            tone="green"
            eyebrow="Tags"
            title="Tags que contam quem você é"
            stat={`${TAGS.length} tags com ícone desenhado`}
            text="Memes brasileiros, K-Pop, filmes, música e jogos, ao lado do seu nome em todo lugar."
            demo={
              <div className="na-marquee">
                {tagRows.map((row, r) => (
                  <div key={r} className={`na-marquee-row ${r ? 'na-marquee-row--rev' : ''}`}>
                    {[...row, ...row].map((t, i) => (
                      <TagPill key={`${t.id}-${i}`} tagId={t.id} />
                    ))}
                  </div>
                ))}
              </div>
            }
          />
        </section>

        {/* EXTRAS */}
        <section className="na-section">
          <Reveal>
            <h2 className="na-h2">E mais alguns detalhes</h2>
          </Reveal>
          <Reveal className="na-extras">
            <Extra
              title="Reações animadas"
              text="Fogo que solta faíscas, coração que bate, foguete que decola."
              demo={
                <span className="flex items-center gap-2">
                  {NITRO_REACTIONS.slice(0, 4).map((r) => (
                    <NitroReactionGlyph key={r.key} reaction={r.key} size={26} />
                  ))}
                </span>
              }
            />
            <Extra
              title="Conjuntos e rotação"
              text={`${NITRO_SETS.length} conjuntos. Favorite itens e o perfil troca de visual a cada dia.`}
              demo={
                <CosmeticAvatar profile={{ id: 'nitro-set-demo' }} size={48} preview={NITRO_SETS[0].items} live>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={avatar} alt="" className="rounded-full object-cover bg-neutral-800" style={{ width: 48, height: 48 }} />
                </CosmeticAvatar>
              }
            />
            <Extra
              title="Insight* em Rainbow"
              text="A logo e os asteriscos de carregamento em espectro."
              demo={
                <span className="ia-force-rainbow na-asterisk">
                  <InsightAsterisk />
                </span>
              }
            />
            <Extra
              title="Selo Nitro"
              text="Ao lado do nome, com o seu cartão Nitro no hover."
              demo={<NitroBadge size={26} />}
            />
            <Extra title="Grupo VIP" text="Comunidade no WhatsApp com quem apoia o Insight* de perto." demo={<span className="na-vip">VIP</span>} />
            <Extra title="Mais IA" soon text="Limites maiores nos recursos de IA quando eles chegarem." demo={<span className="na-ai" aria-hidden />} />
          </Reveal>
        </section>

        {/* SUPER PACOTE */}
        {(() => {
          const b = NITRO_BUNDLES.find((x) => x.featured)!;
          const frameB = getNitroItem(b.items.frame, 'frame');
          const titleB = getNitroItem(b.items.title, 'title');
          const fontB = getNitroItem(b.items.font, 'font');
          const themeB = getNitroItem(b.items.theme, 'theme');
          const rows: [string, string | undefined][] = [
            ['Moldura', frameB?.name],
            ['Título', titleB?.name],
            ['Tag', getNitroItem(b.items.tag, 'tag')?.name],
            ['Abertura', getNitroItem(b.items.intro, 'intro')?.name],
            ['Estilo de nome', fontB?.name],
            ['Tema', themeB?.name],
          ];
          const nm = titleB ? <TitleText title={titleB}>{name}</TitleText> : name;
          return (
            <section className="na-section">
              <Reveal className="na-bundle">
                <div className="na-bundle-art">
                  {frameB && (
                    <FramePreview frameId={frameB.id} size={120} live>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={avatar} alt="" className="rounded-full object-cover bg-neutral-800" style={{ width: 120, height: 120 }} />
                    </FramePreview>
                  )}
                  <div className="na-bundle-name">
                    {fontB ? <NameFont font={fontB}>{nm}</NameFont> : nm}
                  </div>
                </div>
                <div className="na-bundle-copy">
                  <p className="na-kicker">Boas-vindas</p>
                  <h2 className="na-h2">Um de cada, no primeiro dia</h2>
                  <p className="na-text">{b.tagline}</p>
                  <dl className="na-bundle-list">
                    {rows.map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </Reveal>
            </section>
          );
        })()}

        {/* PLANOS */}
        <section className="na-section" id="planos">
          <Reveal>
            <h2 className="na-h2 na-center">Planos</h2>
          </Reveal>
          <div className="na-plans">
            <Reveal className="na-plan">
              <p className="na-plan-name">Gratuito</p>
              <p className="na-plan-price">R$ 0</p>
              <ul>
                <li>Moldura e tag da sua patente</li>
                <li>Abertura de patente nos Níveis 4 e 5</li>
                <li>Galeria e provador</li>
              </ul>
            </Reveal>
            <Reveal delay={60} className="na-plan na-plan--hot">
              <p className="na-plan-name">
                <NitroBadge size={16} /> Nitro
              </p>
              <p className="na-plan-price">
                R$ {PRICE}
                <small>/mês</small>
              </p>
              <ul>
                <li>Todas as {FRAMES.length} molduras e {INTROS.length} aberturas</li>
                <li>{THEMES.length} temas, {FONTS.length} estilos de nome e {TITLES.length} títulos</li>
                <li>{TAGS.length} tags, banners e reações animadas</li>
                <li>Super Pacote de boas-vindas</li>
                <li>Selo, Rainbow e grupo VIP</li>
              </ul>
              <PlanCta state={planState} billing={billing.enabled} starting={starting} onSubscribe={() => void subscribe()} />
            </Reveal>
            <Reveal delay={120} className="na-plan">
              <p className="na-plan-name">Nível 5 · Grão-Mestre</p>
              <p className="na-plan-price">
                Vitalício
              </p>
              <ul>
                <li>Nitro para sempre, com tudo liberado</li>
                <li>Moldura e abertura exclusivas de Grão-Mestre</li>
                <li>Quem assinava recebe a mensalidade de volta</li>
              </ul>
              <Link href="/apoie" className="na-plan-link">
                Ver níveis de contribuinte →
              </Link>
            </Reveal>
          </div>
        </section>

        {/* PERGUNTAS */}
        <section className="na-section na-faq">
          <Reveal>
            <h2 className="na-h2 na-center">Perguntas frequentes</h2>
          </Reveal>
          <Reveal>
            {FAQ.map(([q, a]) => (
              <details key={q} className="na-q">
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </Reveal>
        </section>
      </div>

      {testing && <IntroOverlay intro={testing} onDone={() => setTesting(null)} />}
    </div>
  );
}
