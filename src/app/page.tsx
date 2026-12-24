'use client';

import { OnlineDot, usePresence } from '@/components/presence/PresenceProvider';
import { useEffect, useState, useCallback, useMemo, useRef, Suspense } from 'react';
import Link from 'next/link';
import { notify } from '@/lib/ui/feedback';
import { CosmeticAvatar, CosmeticName, CosmeticTag } from '@/components/nitro/Cosmetics';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Post, Profile } from '@/types/database';
import { PostCard, resolvePostVisibility } from '@/components/feed/PostCard';
import { ProfileHoverCard } from '@/components/feed/ProfileHoverCard';
import { useMyBlocks } from '@/lib/blocks';
import { NewsCard } from '@/components/news/NewsCard';
import { NewsFeed, NewsTopicPicker } from '@/components/news/NewsFeed';
import { useNewsFeed, useNewsFollows, useNewsSearch, type NewsItem } from '@/components/news/useNews';
import dynamic from 'next/dynamic';
import { useProgressiveList } from '@/lib/useProgressiveList';
// o editor só é baixado quando a pessoa abre o compositor
import { WeeklyRankingCard } from '@/components/feed/WeeklyRankingCard';
import { DonorThanksBar } from '@/components/feed/DonorThanksBar';
const PostComposer = dynamic(() => import('@/components/feed/PostComposer').then((m) => m.PostComposer), { ssr: false });
import { InsightAsterisk } from '@/components/brand/InsightAsterisk';
import {
  Search,
  Users,
  Sparkles,
  UserPlus,
  UserCheck,
  ShieldCheck,
  X,
  Hash,
  PenSquare,
  ChevronLeft,
  ChevronRight,
  Newspaper,
  ArrowUp,
} from 'lucide-react';

const FOUNDER_PROFILE_ID = '96d271a9-9102-49b1-b593-9279c5dfe3f4';
/** posts por página do feed */
const POSTS_PAGE = 30;
/** membros carregados de início (os mais ativos); a busca vai ao servidor */
const MEMBERS_PAGE = 24;

/**
 * Animação de Carregamento Oficial do Asterisco de 8 pontas (*) do Insight
 */
function AsteriskLoader({
  size = 'md',
  label,
  fullHeight = false,
}: {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  label?: string;
  fullHeight?: boolean;
}) {
  const sizeMap = { xs: 14, sm: 22, md: 38, lg: 52 };
  const px = sizeMap[size];

  if (size === 'xs') {
    return (
      <span
        style={{ width: px, height: px }}
        className="inline-flex items-center justify-center shrink-0"
      >
        <InsightAsterisk fill="solid" className="w-full h-full animate-spin text-accent" style={{ animationDuration: '1.15s' }} />
      </span>
    );
  }

  return (
    <div
      className={`w-full flex flex-col items-center justify-center gap-3 select-none ${
        fullHeight ? 'min-h-[55vh] py-16' : 'py-14'
      }`}
    >
      <style jsx>{`
        @keyframes insightAsteriskSpin3D {
          0% {
            transform: perspective(400px) rotateX(16deg) rotateY(-16deg) rotateZ(0deg) scale(0.94);
          }
          50% {
            transform: perspective(400px) rotateX(-16deg) rotateY(16deg) rotateZ(180deg) scale(1.05);
          }
          100% {
            transform: perspective(400px) rotateX(16deg) rotateY(-16deg) rotateZ(360deg) scale(0.94);
          }
        }
      `}</style>

      <div className="relative flex items-center justify-center">
        <div
          style={{ width: px * 1.5, height: px * 1.5 }}
          className="absolute rounded-full bg-accent/20 blur-xl animate-pulse pointer-events-none"
        />

        <div
          style={{
            width: px,
            height: px,
            animation: 'insightAsteriskSpin3D 1.55s cubic-bezier(0.4, 0, 0.2, 1) infinite',
          }}
          className="relative z-10 drop-shadow-[0_6px_16px_rgba(37,99,235,0.35)]"
        >
          <InsightAsterisk fill="gradient" stroke="#93c5fd" className="w-full h-full" />
        </div>
      </div>

      {label && (
        <span className="text-xs font-mono font-medium text-muted tracking-wide animate-pulse">
          {label}
        </span>
      )}
    </div>
  );
}

/** Ponto no fim do feed: quando aparece na tela, pede a próxima página. */
function LoadMoreSentinel({ onVisible, loading }: { onVisible: () => void; loading: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onVisible);
  cb.current = onVisible;
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && cb.current(), { rootMargin: '800px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className="py-8 flex justify-center" aria-live="polite">
      {loading && <AsteriskLoader size="sm" label="Carregando mais Insights..." />}
    </div>
  );
}

function CommunityHomeFeed() {
  const supabase = createClient();
  const searchParams = useSearchParams();

  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [profilesMap, setProfilesMap] = useState<Record<string, Profile>>({});

  const [loggedProfile, setLoggedProfile] = useState<Profile | null>(null);
  const [followingIds, setFollowingIds] = useState<Set<string>>(new Set());
  const [followLoadingId, setFollowLoadingId] = useState<string | null>(null);
  const [isStaff, setIsStaff] = useState(false);

  const [activeTab, setActiveTab] = useState<'for_you' | 'news' | 'following' | 'members'>('for_you');
  const [tabSwitching, setTabSwitching] = useState(false);
  const [search, setSearch] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [showQuickComposer, setShowQuickComposer] = useState(false);
  const [loading, setLoading] = useState(true);
  // feed em páginas: busca mais ao chegar no fim (não para mais em 80 posts)
  const [postsHasMore, setPostsHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadingMoreRef = useRef(false);
  const [membersTotal, setMembersTotal] = useState<number | null>(null);

  const carouselRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  useEffect(() => {
    const qParam = searchParams.get('q');
    const tParam = searchParams.get('tag');
    if (qParam !== null) {
      setSearch(qParam);
      if (qParam.trim()) setMobileSearchOpen(true);
    }
    if (tParam !== null) setSelectedTag(tParam.toLowerCase());
  }, [searchParams]);

  function handleSelectTab(nextTab: 'for_you' | 'news' | 'following' | 'members') {
    if (nextTab === activeTab) return;
    setActiveTab(nextTab);
    setTabSwitching(true);
    setTimeout(() => {
      setTabSwitching(false);
    }, 280);
  }

  const updateCarouselButtons = useCallback(() => {
    const el = carouselRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  function handleScrollCarousel(direction: 'left' | 'right') {
    const el = carouselRef.current;
    if (!el) return;
    const scrollAmount = 480;
    el.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth',
    });
  }

  /** Busca (por id) os autores que ainda não estão no mapa. */
  const fillAuthors = useCallback(
    async (list: Post[], map: Record<string, Profile>) => {
      const missing = Array.from(
        new Set(list.map((p) => p.profile_id || p.author_id).filter((id): id is string => Boolean(id) && !map[id as string]))
      );
      for (let i = 0; i < missing.length; i += 100) {
        const { data } = await supabase.from('profiles').select('*').in('id', missing.slice(i, i + 100));
        for (const prof of (data as Profile[] | null) || []) map[prof.id] = prof;
      }
    },
    [supabase]
  );

  const loadExploreData = useCallback(async () => {
    setLoading(true);

    // cookie de sessão corrompido não pode deixar a home sem feed: segue como visitante
    let session: Awaited<ReturnType<typeof supabase.auth.getSession>>['data']['session'] = null;
    try {
      session = (await supabase.auth.getSession()).data.session;
    } catch {
      session = null;
    }

    let currentLogged: Profile | null = null;

    // membros e posts não dependem de quem está logado: já saem junto com o perfil
    // (antes esperavam perfil e follows terminarem, em cascata)
    const listsP = Promise.all([
      supabase
        .from('profiles')
        .select('*')
        .order('last_seen_at', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false })
        .limit(MEMBERS_PAGE),
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase
        .from('posts')
        .select('*')
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(POSTS_PAGE),
    ]);

    if (session?.user) {
      const { data: myProf } = await supabase
        .from('profiles')
        .select('*')
        .or(`user_id.eq.${session.user.id},id.eq.${session.user.id}`)
        .maybeSingle();

      if (myProf) {
        currentLogged = myProf as Profile;
        setLoggedProfile(currentLogged);
        setIsStaff(
          currentLogged.role === 'admin' ||
            currentLogged.role === 'moderator' ||
            currentLogged.id === FOUNDER_PROFILE_ID
        );

        const { data: followRows } = await supabase
          .from('follows')
          .select('following_id')
          .eq('follower_id', currentLogged.id);

        if (followRows) {
          setFollowingIds(new Set(followRows.map((r) => r.following_id)));
        }
      }
    } else {
      setLoggedProfile(null);
      setIsStaff(false);
      setFollowingIds(new Set());
    }

    // membros: só os mais ativos (o carrossel e a aba Membros), com o total à parte;
    // autores dos posts são buscados por id logo abaixo
    const [{ data: profilesData }, { count: totalMembers }, { data: postsData }] = await listsP;

    const typedProfiles = (profilesData as Profile[] | null) || [];
    setProfiles(typedProfiles);
    setMembersTotal(totalMembers ?? typedProfiles.length);
    const map: Record<string, Profile> = {};
    typedProfiles.forEach((p) => {
      map[p.id] = p;
    });
    if (currentLogged) map[currentLogged.id] = currentLogged;

    const pagePosts = (postsData as Post[] | null) || [];
    await fillAuthors(pagePosts, map);
    setProfilesMap(map);
    setPosts(pagePosts.filter((p) => resolvePostVisibility(p) === 'public'));
    setPostsHasMore(pagePosts.length === POSTS_PAGE);

    setLoading(false);
    setTimeout(updateCarouselButtons, 150);
  }, [supabase, updateCarouselButtons, fillAuthors]);

  /** Próxima página do feed (a partir do post mais antigo carregado). */
  const loadMorePosts = useCallback(async () => {
    if (loadingMoreRef.current || !postsHasMore) return;
    const oldest = posts.reduce<string | null>((m, p) => (!m || p.created_at < m ? p.created_at : m), null);
    if (!oldest) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    const { data } = await supabase
      .from('posts')
      .select('*')
      .lt('created_at', oldest)
      .order('created_at', { ascending: false })
      .limit(POSTS_PAGE);
    const page = (data as Post[] | null) || [];
    const map = { ...profilesMap };
    await fillAuthors(page, map);
    setProfilesMap(map);
    setPosts((prev) => {
      const seen = new Set(prev.map((p) => p.id));
      return [...prev, ...page.filter((p) => !seen.has(p.id) && resolvePostVisibility(p) === 'public')];
    });
    setPostsHasMore(page.length === POSTS_PAGE);
    loadingMoreRef.current = false;
    setLoadingMore(false);
  }, [posts, postsHasMore, profilesMap, supabase, fillAuthors]);

  // seguir/bloquear em outro lugar (menu do post, perfil): atualiza quem eu sigo
  useEffect(() => {
    const me = loggedProfile?.id;
    if (!me) return;
    const on = async () => {
      const { data } = await supabase.from('follows').select('following_id').eq('follower_id', me);
      if (data) setFollowingIds(new Set(data.map((r) => r.following_id)));
    };
    window.addEventListener('insight:follows-changed', on);
    return () => window.removeEventListener('insight:follows-changed', on);
  }, [loggedProfile?.id, supabase]);

  // ---------------------------------------------------- aba Seguindo
  // consulta própria (só de quem eu sigo), em vez de filtrar o feed geral
  const [followPosts, setFollowPosts] = useState<Post[] | null>(null);
  const [followHasMore, setFollowHasMore] = useState(true);
  const [followError, setFollowError] = useState(false);
  const followLoadingRef = useRef(false);
  const followKey = Array.from(followingIds).sort().join(',');
  const followAuthors = useMemo(() => {
    const ids = [...followingIds];
    if (loggedProfile?.id) ids.unshift(loggedProfile.id);
    return ids;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [followKey, loggedProfile?.id]);
  const loadFollowPage = useCallback(
    async (reset: boolean) => {
      if (followLoadingRef.current) return;
      if (!followAuthors.length) {
        setFollowPosts([]);
        setFollowHasMore(false);
        return;
      }
      followLoadingRef.current = true;
      setLoadingMore(true);
      const cur = reset ? [] : followPosts || [];
      const oldest = cur.reduce<string | null>((m, p) => (!m || p.created_at < m ? p.created_at : m), null);
      // em lotes de 60 contas: com centenas de seguidos uma consulta só passava do tamanho de URL aceito
      const chunks: string[][] = [];
      for (let i = 0; i < followAuthors.length; i += 60) chunks.push(followAuthors.slice(i, i + 60));
      const results = await Promise.all(
        chunks.map((ids) => {
          const list = ids.join(',');
          let q = supabase.from('posts').select('*').or(`profile_id.in.(${list}),author_id.in.(${list})`);
          if (oldest) q = q.lt('created_at', oldest);
          return q.order('created_at', { ascending: false }).limit(POSTS_PAGE);
        })
      );
      followLoadingRef.current = false;
      setLoadingMore(false);
      if (results.some((r) => r.error)) {
        if (reset) setFollowPosts([]);
        setFollowHasMore(false);
        setFollowError(true);
        return;
      }
      setFollowError(false);
      const merged = new Map<string, Post>();
      for (const r of results) for (const p of (r.data as Post[] | null) || []) merged.set(p.id, p);
      const all = [...merged.values()].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
      // o que passar da página volta na próxima (ela continua do mais antigo mostrado)
      const page = all.slice(0, POSTS_PAGE);
      const more = all.length > POSTS_PAGE || results.some((r) => ((r.data as Post[] | null) || []).length === POSTS_PAGE);
      const map = { ...profilesMap };
      await fillAuthors(page, map);
      setProfilesMap(map);
      setFollowPosts((prev) => {
        const base = reset ? [] : prev || [];
        const seen = new Set(base.map((p) => p.id));
        return [...base, ...page.filter((p) => !seen.has(p.id) && resolvePostVisibility(p) === 'public')];
      });
      setFollowHasMore(more);
    },
    [followAuthors, followPosts, profilesMap, supabase, fillAuthors]
  );
  useEffect(() => {
    if (activeTab !== 'following' || loading) return;
    setFollowPosts(null);
    setFollowHasMore(true);
    void loadFollowPage(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, loading, followAuthors]);

  // Insight publicado fora do compositor (ex.: repost com comentário) recarrega o feed
  useEffect(() => {
    const onCreated = () => void loadExploreData();
    window.addEventListener('insight:post-created', onCreated);
    return () => window.removeEventListener('insight:post-created', onCreated);
  }, [loadExploreData]);

  useEffect(() => {
    loadExploreData();

    // recarrega só quando a PESSOA muda (entrou, saiu, trocou de conta). O supabase-js
    // reemite SIGNED_IN ao voltar para a aba e TOKEN_REFRESHED periodicamente: recarregar
    // nesses casos perdia a paginação e a rolagem do feed.
    let lastUser: string | null | undefined;
    void supabase.auth.getSession().then(({ data }) => {
      if (lastUser === undefined) lastUser = data.session?.user.id ?? null;
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user.id ?? null;
      if (lastUser === undefined) {
        lastUser = uid;
        return;
      }
      if (uid !== lastUser) {
        lastUser = uid;
        loadExploreData();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [loadExploreData, supabase]);

  async function handleToggleFollow(targetProfile: Profile, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    if (!loggedProfile) {
      window.location.href = '/login';
      return;
    }

    if (loggedProfile.id === targetProfile.id || followLoadingId === targetProfile.id) {
      return;
    }

    setFollowLoadingId(targetProfile.id);
    const alreadyFollowing = followingIds.has(targetProfile.id);

    try {
      if (alreadyFollowing) {
        const { error } = await supabase
          .from('follows')
          .delete()
          .eq('follower_id', loggedProfile.id)
          .eq('following_id', targetProfile.id);
        if (error) {
          notify('Não foi possível deixar de seguir agora. Tente de novo.', 'error');
          return;
        }

        setFollowingIds((prev) => {
          const next = new Set(prev);
          next.delete(targetProfile.id);
          return next;
        });
      } else {
        const { error } = await supabase.from('follows').insert({
          follower_id: loggedProfile.id,
          following_id: targetProfile.id,
        });
        // já seguia (duplicado) conta como seguindo; qualquer outro erro não muda a tela
        if (error && !/23505|duplicate/i.test(`${(error as { code?: string }).code || ''} ${error.message}`)) {
          notify('Não foi possível seguir agora. Tente de novo.', 'error');
          return;
        }

        setFollowingIds((prev) => {
          const next = new Set(prev);
          next.add(targetProfile.id);
          return next;
        });
      }
    } finally {
      setFollowLoadingId(null);
    }
  }

  const trendingTags = useMemo(() => {
    const counts: Record<string, number> = {};
    posts.forEach((p) => {
      (p.tags || []).forEach((raw) => {
        const clean = raw.trim().toLowerCase();
        if (clean) counts[clean] = (counts[clean] || 0) + 1;
      });
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7)
      .map(([tag, count]) => ({ tag, count }));
  }, [posts]);

  const query = search.trim().toLowerCase();

  const filteredProfiles = useMemo(() => {
    return profiles.filter((p) => {
      if (!query) return true;
      return (
        p.full_name?.toLowerCase().includes(query) ||
        p.display_name?.toLowerCase().includes(query) ||
        p.username?.toLowerCase().includes(query) ||
        p.nickname?.toLowerCase().includes(query) ||
        p.bio?.toLowerCase().includes(query)
      );
    });
  }, [profiles, query]);

  const myBlocks = useMyBlocks(loggedProfile?.id ?? null);
  const filteredPosts = useMemo(() => {
    const base = activeTab === 'following' ? followPosts || [] : posts;
    return base.filter((post) => {
      const ownerId = post.profile_id || post.author_id;
      const author = profilesMap[ownerId];
      // contas silenciadas ou bloqueadas não aparecem no feed
      if (myBlocks.has(ownerId)) return false;

      if (activeTab === 'following') {
        if (!followingIds.has(ownerId) && ownerId !== loggedProfile?.id) {
          return false;
        }
      }

      if (selectedTag) {
        const hasTag = post.tags?.some((t) => t.toLowerCase() === selectedTag);
        if (!hasTag) return false;
      }

      if (!query) return true;

      return (
        post.content?.toLowerCase().includes(query) ||
        post.tags?.some((t) => t.toLowerCase().includes(query)) ||
        author?.username?.toLowerCase().includes(query) ||
        author?.full_name?.toLowerCase().includes(query) ||
        author?.display_name?.toLowerCase().includes(query)
      );
    });
  }, [posts, followPosts, profilesMap, activeTab, followingIds, loggedProfile, selectedTag, query, myBlocks]);

  // ---------------------------------------------------- notícias no Para você
  // Só temas que a pessoa segue; a aba Notícias mostra todos.
  const newsFollows = useNewsFollows(loggedProfile?.id ?? null);
  const searchNews = useNewsSearch(activeTab === 'members' ? '' : search, 8);
  const [showAllSearchNews, setShowAllSearchNews] = useState(false);
  useEffect(() => setShowAllSearchNews(false), [search]);
  const mixNews = activeTab === 'for_you' && !selectedTag && !search.trim() && Boolean(loggedProfile);
  const followsKey = Array.from(newsFollows.follows).sort().join(',');
  const forYouNews = useNewsFeed('for_you', {
    enabled: mixNews && newsFollows.follows.size > 0,
    pageSize: 15,
    version: followsKey,
  });
  // o convite para escolher temas fica até sair da página (dá para marcar vários)
  const [showNewsOnboarding, setShowNewsOnboarding] = useState(false);
  useEffect(() => {
    if (mixNews && newsFollows.ready && newsFollows.follows.size === 0) setShowNewsOnboarding(true);
  }, [mixNews, newsFollows.ready, newsFollows.follows.size]);

  type FeedEntry = { kind: 'post'; post: Post } | { kind: 'news'; item: NewsItem } | { kind: 'onboarding' };
  const mixedFeed = useMemo<FeedEntry[]>(() => {
    const out: FeedEntry[] = [];
    const news = mixNews ? forYouNews.items : [];
    const onboarding = mixNews && showNewsOnboarding;
    let k = 0;
    filteredPosts.forEach((post, i) => {
      out.push({ kind: 'post', post });
      if (onboarding && i === 2) out.push({ kind: 'onboarding' });
      // uma notícia a cada 4 posts
      if ((i + 1) % 4 === 0 && k < news.length) out.push({ kind: 'news', item: news[k++] });
    });
    if (onboarding && filteredPosts.length < 3) out.push({ kind: 'onboarding' });
    // feed curto: completa com mais algumas notícias
    const extra = filteredPosts.length < 12 ? 6 : 2;
    for (let n = 0; n < extra && k < news.length; n++) out.push({ kind: 'news', item: news[k++] });
    return out;
  }, [filteredPosts, forYouNews.items, mixNews, showNewsOnboarding]);
  // voltar de um post: o feed reabre no mesmo ponto (quantos itens estavam à vista e a rolagem)
  const [savedFeed] = useState<{ y: number; n: number; key: string } | null>(() => {
    try {
      const raw = sessionStorage.getItem('insight-feed-pos');
      if (!raw) return null;
      const v = JSON.parse(raw) as { y: number; n: number; key: string; at: number };
      return Date.now() - v.at < 10 * 60 * 1000 ? v : null;
    } catch {
      return null;
    }
  });
  const feedKey = `${activeTab}|${selectedTag}|${query}`;
  const progressiveFeed = useProgressiveList(mixedFeed, savedFeed && savedFeed.key === feedKey ? Math.max(8, savedFeed.n) : 8, 8, feedKey);
  const feedPosRef = useRef({ n: 0, key: feedKey });
  feedPosRef.current = { n: progressiveFeed.visible.length, key: feedKey };
  useEffect(() => {
    const save = () => {
      try {
        sessionStorage.setItem('insight-feed-pos', JSON.stringify({ y: window.scrollY, ...feedPosRef.current, at: Date.now() }));
      } catch {}
    };
    // pagehide: navegação que recarrega a página; a limpeza do efeito: navegação dentro do app
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('pagehide', save);
      save();
    };
  }, []);
  const shownCount = progressiveFeed.visible.length;
  const showAllFeed = progressiveFeed.showAll;
  // reabre no ponto salvo; se a página ainda é curta, carrega mais posts até chegar lá (até 6 vezes)
  const restoreTries = useRef(0);
  const [restoringFeed, setRestoringFeed] = useState(true);
  useEffect(() => {
    if (!restoringFeed || loading || loadingMore || !savedFeed || savedFeed.key !== feedKey || !mixedFeed.length) return;
    const t = window.setTimeout(() => {
      const tall = document.documentElement.scrollHeight >= savedFeed.y + window.innerHeight;
      if (tall || restoreTries.current >= 6 || (!postsHasMore && shownCount >= mixedFeed.length)) {
        window.scrollTo(0, savedFeed.y);
        setRestoringFeed(false);
        try {
          sessionStorage.removeItem('insight-feed-pos');
        } catch {}
        return;
      }
      restoreTries.current++;
      if (shownCount < mixedFeed.length) showAllFeed();
      else void loadMorePosts();
    }, 250);
    return () => window.clearTimeout(t);
  }, [restoringFeed, loading, loadingMore, savedFeed, feedKey, mixedFeed.length, postsHasMore, shownCount, showAllFeed, loadMorePosts]);

  const { isOnline } = usePresence();

  // "Novos posts ↑": confere de tempos em tempos se chegou algo depois do mais recente carregado
  const [freshPosts, setFreshPosts] = useState<{ id: string; author: string }[]>([]);
  useEffect(() => {
    setFreshPosts([]);
    if (loading || (activeTab !== 'for_you' && activeTab !== 'following')) return;
    const newest = posts.reduce((m, p) => (p.created_at > m ? p.created_at : m), '');
    if (!newest) return;
    let alive = true;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      const { data } = await supabase
        .from('posts')
        .select('id, profile_id, author_id, visibility, firstVisibility:blocks->0->>postVisibility')
        .gt('created_at', newest)
        .order('created_at', { ascending: false })
        .limit(20);
      if (!alive || !data) return;
      const fresh = (data as { id: string; profile_id: string | null; author_id: string | null; visibility: string | null; firstVisibility: string | null }[])
        .filter((p) => p.visibility !== 'private' && p.firstVisibility !== 'private')
        .map((p) => ({ id: p.id, author: (p.profile_id || p.author_id) as string }))
        .filter((p) => p.author && p.author !== loggedProfile?.id)
        .filter((p) => activeTab !== 'following' || followingIds.has(p.author));
      setFreshPosts(fresh);
    };
    const t = setInterval(() => void check(), 60_000);
    const onVisible = () => void check();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      alive = false;
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [posts, loading, activeTab, followingIds, loggedProfile?.id, supabase]);

  // com filtro (tema, Seguindo, busca) sobram poucos posts: busca mais páginas sozinho (até 10)
  const autoFill = useRef<{ key: string; pages: number }>({ key: '', pages: 0 });
  useEffect(() => {
    if (loading || loadingMore || !postsHasMore || activeTab === 'following') return;
    const filtered = Boolean(selectedTag || query);
    if (!filtered || filteredPosts.length >= 8) return;
    const key = `${activeTab}|${selectedTag}|${query}`;
    if (autoFill.current.key !== key) autoFill.current = { key, pages: 0 };
    if (autoFill.current.pages >= 10) return;
    autoFill.current.pages++;
    void loadMorePosts();
  }, [loading, loadingMore, postsHasMore, selectedTag, query, activeTab, filteredPosts.length, loadMorePosts]);

  // aba Membros com busca: procura no servidor (só os mais ativos vêm de início)
  useEffect(() => {
    if (activeTab !== 'members' || query.length < 2) return;
    const term = query.replace(/[%,()*\\]/g, ' ').trim();
    if (!term) return;
    let alive = true;
    const t = setTimeout(async () => {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .or(`username.ilike.%${term}%,display_name.ilike.%${term}%,full_name.ilike.%${term}%,nickname.ilike.%${term}%`)
        .limit(50);
      if (!alive || !data) return;
      const found = data as Profile[];
      setProfiles((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...found.filter((p) => !seen.has(p.id))];
      });
      setProfilesMap((prev) => {
        const next = { ...prev };
        for (const p of found) next[p.id] = p;
        return next;
      });
    }, 300);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [activeTab, query, supabase]);

  // há rascunho de post guardado? (aparece no botão Publicar enquanto o compositor está fechado)
  const [hasDraft, setHasDraft] = useState(false);
  useEffect(() => {
    if (!loggedProfile?.id || showQuickComposer) return;
    let alive = true;
    let local = false;
    try {
      local = Boolean(localStorage.getItem(`insight-draft:${loggedProfile.id}:post:new`));
    } catch {
      /* modo privado */
    }
    if (local) {
      setHasDraft(true);
      return;
    }
    void supabase
      .from('drafts')
      .select('scope', { count: 'exact', head: true })
      .eq('profile_id', loggedProfile.id)
      .eq('scope', 'post:new')
      .then(({ count }) => alive && setHasDraft((count || 0) > 0));
    return () => {
      alive = false;
    };
  }, [loggedProfile?.id, showQuickComposer, supabase]);

  // aba Membros: próximos perfis (a lista começa com os mais ativos)
  const [loadingMembers, setLoadingMembers] = useState(false);
  const loadMoreMembers = async () => {
    if (loadingMembers) return;
    setLoadingMembers(true);
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .order('last_seen_at', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .range(profiles.length, profiles.length + 47);
    const found = (data as Profile[] | null) || [];
    setProfiles((prev) => {
      const seen = new Set(prev.map((p) => p.id));
      return [...prev, ...found.filter((p) => !seen.has(p.id))];
    });
    setProfilesMap((prev) => {
      const next = { ...prev };
      for (const p of found) next[p.id] = p;
      return next;
    });
    setLoadingMembers(false);
  };

  const syncFollow = (id: string, on: boolean) =>
    setFollowingIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const showFreshPosts = async () => {
    setFreshPosts([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    await loadExploreData();
  };
  // quem está online aparece primeiro no carrossel
  const carouselMembers = useMemo(() => {
    const on = filteredProfiles.filter((p) => isOnline(p.id, p.last_seen_at));
    const off = filteredProfiles.filter((p) => !isOnline(p.id, p.last_seen_at));
    return [...on, ...off];
  }, [filteredProfiles, isOnline]);

  return (
    <div className="w-full min-h-screen bg-background">
      {/* Agradecimento à doação mais recente (cada pessoa vê uma vez) */}
      <DonorThanksBar />

      {/* 1. CABEÇALHO UNIFICADO: 1 LINHA LIMPA NO MOBILE + BUSCA EXPANSÍVEL */}
      <header className="sticky top-0 z-30 bg-background/85 backdrop-blur-md border-b border-border">
        <div className="px-4 sm:px-6 flex items-center justify-between gap-2">
          <div
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
            className="flex items-center gap-4 sm:gap-6 text-xs sm:text-sm font-bold overflow-x-auto [&::-webkit-scrollbar]:hidden"
          >
            <button
              type="button"
              onClick={() => handleSelectTab('for_you')}
              className={`py-3 relative transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'for_you'
                  ? 'text-primary'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              {tabSwitching && activeTab === 'for_you' && <AsteriskLoader size="xs" />}
              <span>Para você</span>
              {activeTab === 'for_you' && (
                <span className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full bg-accent" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('news')}
              className={`py-3 relative transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'news'
                  ? 'text-primary'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              {tabSwitching && activeTab === 'news' && <AsteriskLoader size="xs" />}
              <span>Notícias</span>
              {activeTab === 'news' && (
                <span className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full bg-accent" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('following')}
              className={`py-3 relative transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'following'
                  ? 'text-primary'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              {tabSwitching && activeTab === 'following' && <AsteriskLoader size="xs" />}
              <span>Seguindo</span>
              {activeTab === 'following' && (
                <span className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full bg-accent" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelectTab('members')}
              className={`py-3 relative transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'members'
                  ? 'text-primary'
                  : 'text-secondary hover:text-primary'
              }`}
            >
              {tabSwitching && activeTab === 'members' && <AsteriskLoader size="xs" />}
              <span>Membros</span>
              <span className="px-1.5 py-0.2 rounded-full bg-elevated border border-border text-[10px] font-mono text-muted">
                {query ? filteredProfiles.length : (membersTotal ?? filteredProfiles.length)}
              </span>
              {activeTab === 'members' && (
                <span className="absolute bottom-0 left-0 right-0 h-[2.5px] rounded-full bg-accent" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Botão de lupa compacto no mobile */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen((prev) => !prev)}
              aria-label="Buscar"
              className={`sm:hidden w-8 h-8 rounded-full border flex items-center justify-center transition-colors ${
                mobileSearchOpen || search
                  ? 'bg-accent/15 border-accent text-accent'
                  : 'bg-surface border-border text-secondary hover:text-primary'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
            </button>

            {/* Campo de busca fixo no desktop */}
            <div className="relative hidden sm:block">
              <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar..."
                className="w-44 focus:w-60 h-8 pl-8 pr-7 rounded-full bg-surface border border-border text-xs text-primary placeholder:text-muted focus:outline-none focus:border-accent focus:bg-background transition-all duration-200"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-primary"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {loggedProfile && (
              <button
                type="button"
                onClick={() => setShowQuickComposer(!showQuickComposer)}
                title="Publicar Insight"
                aria-label="Publicar Insight"
                className={`h-8 px-2.5 sm:px-3 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all shrink-0 ${
                  showQuickComposer
                    ? 'bg-elevated text-primary border border-border'
                    : 'bg-accent hover:bg-accent-hover text-white shadow-sm'
                }`}
              >
                <PenSquare className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{hasDraft && !showQuickComposer ? 'Continuar rascunho' : 'Publicar Insight'}</span>
                {hasDraft && !showQuickComposer && (
                  <span className="sm:hidden w-2 h-2 rounded-full bg-amber-300 ring-2 ring-accent" aria-label="Você tem um rascunho" />
                )}
              </button>
            )}
          </div>
        </div>

        {/* Barra de busca expansível exclusiva para mobile */}
        {mobileSearchOpen && (
          <div className="sm:hidden px-4 pb-2.5 pt-0.5">
            <div className="relative">
              <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar posts, #tags ou membros..."
                className="w-full h-9 pl-10 pr-8 rounded-full bg-surface border border-border text-primary placeholder:text-muted focus:outline-none focus:border-accent"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Limpar busca"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-primary"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Visitante sem conta: o que é o Insight e como entrar */}
      {!loading && !loggedProfile && (
        <section className="mx-4 sm:mx-6 mt-4 p-5 rounded-2xl border border-border bg-surface" aria-label="Boas-vindas">
          <p className="text-base font-black text-primary">Bem-vindo ao Insight*</p>
          <p className="mt-1 text-sm text-secondary leading-relaxed">
            Uma comunidade de quem escreve: publique ideias e textos, acompanhe obras capítulo a capítulo e organize sua escrita no Sonnet.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/login?modo=criar" className="px-4 py-2 rounded-full bg-accent text-white text-sm font-bold hover:bg-accent-hover">
              Criar conta
            </Link>
            <Link href="/login" className="px-4 py-2 rounded-full border border-border text-sm font-bold text-primary hover:border-accent/60">
              Entrar
            </Link>
          </div>
        </section>
      )}

      {/* Novos posts chegaram: pílula flutuante logo abaixo do cabeçalho */}
      {freshPosts.length > 0 && (activeTab === 'for_you' || activeTab === 'following') && (
        <div className="sticky top-14 z-20 h-0 pointer-events-none">
          <button
            type="button"
            onClick={() => void showFreshPosts()}
            className="pointer-events-auto absolute left-1/2 -translate-x-1/2 top-2 insight-slide-down inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full bg-accent text-white text-xs font-bold shadow-lg shadow-accent/30 hover:bg-accent-hover transition-colors"
          >
            <span className="flex -space-x-1.5">
              {[...new Set(freshPosts.map((f) => f.author))].slice(0, 3).map((aid) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={aid}
                  src={profilesMap[aid]?.avatar_url || '/assets/net/default-perfil'}
                  alt=""
                  className="w-5 h-5 rounded-full object-cover ring-2 ring-accent bg-elevated"
                />
              ))}
            </span>
            <ArrowUp className="w-3.5 h-3.5" />
            {freshPosts.length === 1 ? '1 novo post' : `${freshPosts.length >= 20 ? '20+' : freshPosts.length} novos posts`}
          </button>
        </div>
      )}

      {/* 2. COMPOSER EXPANSÍVEL */}
      {loggedProfile && showQuickComposer && (
        <div className="border-b border-border bg-surface/20">
          <PostComposer
            authorId={loggedProfile.id}
            isAdmin={true}
            onPostCreated={() => {
              setShowQuickComposer(false);
              loadExploreData();
            }}
          />
        </div>
      )}

      {/* 3. PÍLULAS DE HASHTAGS EM ALTA */}
      {activeTab !== 'members' && activeTab !== 'news' && trendingTags.length > 0 && (
        <div
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          className="px-4 sm:px-6 py-2 border-b border-border flex items-center gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden"
        >
          <span className="text-[11px] font-bold text-muted flex items-center gap-1 shrink-0 mr-1">
            <Sparkles className="w-3 h-3 text-accent" />
            <span>Em alta:</span>
          </span>

          {selectedTag && (
            <button
              type="button"
              onClick={() => setSelectedTag(null)}
              className="px-2 py-0.5 rounded-full bg-elevated border border-border text-[11px] font-semibold text-secondary hover:text-primary shrink-0"
            >
              Todas
            </button>
          )}

          {trendingTags.map(({ tag, count }) => {
            const isSelected = selectedTag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(isSelected ? null : tag)}
                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-mono font-semibold transition-colors shrink-0 ${
                  isSelected
                    ? 'bg-accent text-white border-accent'
                    : 'bg-surface border-border text-secondary hover:text-primary hover:border-accent/50'
                }`}
              >
                <Hash className="w-2.5 h-2.5" />
                <span>{tag}</span>
                <span className="opacity-60 text-[10px]">({count})</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Domingo: ranking semanal de contribuição */}
      {activeTab !== 'members' && activeTab !== 'news' && !search.trim() && <WeeklyRankingCard />}

      {/* 4. CONTEÚDO COM ANIMAÇÃO DO ASTERISCO GIRANDO */}
      {loading || tabSwitching ? (
        <AsteriskLoader
          size="md"
          label={loading ? 'Sincronizando comunidade...' : undefined}
        />
      ) : activeTab === 'news' ? (
        <NewsFeed profileId={loggedProfile?.id ?? null} />
      ) : activeTab === 'members' ? (
        <div className="divide-y divide-border">
          {filteredProfiles.length === 0 ? (
            <p className="py-14 text-center text-xs text-muted">
              Nenhum membro encontrado para &ldquo;{search}&rdquo;.
            </p>
          ) : (
            filteredProfiles.map((prof) => {
              const isFounder = prof.id === FOUNDER_PROFILE_ID;
              const profileHref = `/u/${encodeURIComponent(prof.username)}`;
              const isFollowing = followingIds.has(prof.id);
              const isMe = loggedProfile?.id === prof.id;

              return (
                <Link
                  key={prof.id}
                  href={profileHref}
                  className="px-4 sm:px-6 py-4 hover:bg-surface/40 transition-colors flex items-start justify-between gap-3 group"
                >
                  <ProfileHoverCard profile={prof} className="flex items-start gap-3 min-w-0 flex-1" onFollowChange={(on) => syncFollow(prof.id, on)}>
                    <span className="relative shrink-0">
                      <CosmeticAvatar profile={prof} size={44}>
                        <img
                          src={prof.avatar_url || '/assets/net/default-perfil'}
                          alt={prof.full_name}
                          className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover border border-border bg-elevated"
                        />
                      </CosmeticAvatar>
                      <OnlineDot profileId={prof.id} lastSeenAt={prof.last_seen_at} size={12} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span className="text-sm font-extrabold text-primary group-hover:text-accent transition-colors truncate">
                          <CosmeticName profile={prof}>{prof.display_name || prof.full_name}</CosmeticName>
                        </span>

                        {(prof.role === 'admin' || prof.role === 'moderator' || prof.id === FOUNDER_PROFILE_ID) && (
                          <ShieldCheck className="w-3.5 h-3.5 text-[#00ccff] shrink-0" aria-label="Equipe do Insight" />
                        )}

                        <CosmeticTag profile={prof} className="shrink-0" />

                        {prof.nickname && (
                          <span
                            style={{ color: prof.nickname_color || '#facc15' }}
                            className="text-xs font-bold truncate"
                          >
                            · {prof.nickname}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-muted truncate">
                        @{prof.username}
                        {isFounder && (
                          <span className="ml-2 text-[10px] font-mono text-accent">
                            Fundador
                          </span>
                        )}
                      </p>

                      {prof.bio && (
                        <p className="text-xs text-secondary mt-1.5 line-clamp-2 leading-relaxed">
                          {prof.bio}
                        </p>
                      )}
                    </div>
                  </ProfileHoverCard>

                  {!isMe ? (
                    <button
                      type="button"
                      disabled={followLoadingId === prof.id}
                      onClick={(e) => handleToggleFollow(prof, e)}
                      className={`px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-bold transition-all flex items-center gap-1.5 shrink-0 ${
                        isFollowing
                          ? 'bg-elevated border border-border text-primary hover:border-danger hover:text-danger'
                          : 'bg-primary text-background hover:opacity-90'
                      }`}
                    >
                      {isFollowing ? (
                        <>
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Seguindo</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Seguir</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="px-3 py-1 rounded-full bg-elevated border border-border text-[11px] font-semibold text-muted shrink-0">
                      Meu Perfil
                    </span>
                  )}
                </Link>
              );
            })
          )}
          {!query && membersTotal !== null && profiles.length < membersTotal && (
            <div className="py-5 flex justify-center">
              <button
                type="button"
                disabled={loadingMembers}
                onClick={() => void loadMoreMembers()}
                className="px-4 py-2 rounded-full border border-border text-xs font-semibold text-secondary hover:text-primary disabled:opacity-50"
              >
                {loadingMembers ? 'Carregando...' : `Ver mais membros (${membersTotal - profiles.length})`}
              </button>
            </div>
          )}
        </div>
      ) : (
        <div>
          {activeTab === 'for_you' && !selectedTag && carouselMembers.length > 0 && (
            <section className="px-4 sm:px-6 py-3 border-b border-border bg-surface/20 relative">
              <div className="flex items-center justify-between mb-2.5 gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-secondary flex items-center gap-1.5 truncate">
                  <Users className="w-3.5 h-3.5 text-accent shrink-0" />
                  <span className="truncate">
                    Membros da Comunidade ({carouselMembers.length})
                  </span>
                </span>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleScrollCarousel('left')}
                    disabled={!canScrollLeft}
                    title="Anterior"
                    className="hidden sm:flex w-6 h-6 rounded-full bg-surface border border-border items-center justify-center text-secondary hover:text-primary hover:border-accent disabled:opacity-30 disabled:pointer-events-none transition-all"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleScrollCarousel('right')}
                    disabled={!canScrollRight}
                    title="Próximo"
                    className="hidden sm:flex w-6 h-6 rounded-full bg-surface border border-border items-center justify-center text-secondary hover:text-primary hover:border-accent disabled:opacity-30 disabled:pointer-events-none transition-all"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectTab('members')}
                    className="sm:ml-1.5 text-[11px] font-semibold text-accent hover:underline"
                  >
                    Ver lista
                  </button>
                </div>
              </div>

              <div
                ref={carouselRef}
                onScroll={updateCarouselButtons}
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                className="flex items-stretch gap-2.5 overflow-x-auto scroll-smooth [&::-webkit-scrollbar]:hidden py-1.5"
              >
                {carouselMembers.map((prof) => {
                  const profileHref = `/u/${encodeURIComponent(prof.username)}`;
                  const isFollowing = followingIds.has(prof.id);
                  const isMe = loggedProfile?.id === prof.id;

                  return (
                    <Link
                      key={prof.id}
                      href={profileHref}
                      className="w-[240px] sm:w-[272px] shrink-0 p-2.5 rounded-xl bg-surface border border-border hover:border-accent/60 transition-all flex items-center justify-between gap-2 group"
                    >
                      <ProfileHoverCard profile={prof} className="flex items-center gap-2.5 min-w-0 flex-1" onFollowChange={(on) => syncFollow(prof.id, on)}>
                        <span className="relative shrink-0">
                          <CosmeticAvatar profile={prof} size={36}>
                            <img
                              src={prof.avatar_url || '/assets/net/default-perfil'}
                              alt={prof.full_name}
                              className="w-9 h-9 rounded-full object-cover border border-border bg-elevated"
                            />
                          </CosmeticAvatar>
                          <OnlineDot profileId={prof.id} lastSeenAt={prof.last_seen_at} size={11} />
                        </span>
                        <div className="min-w-0 flex-1 overflow-hidden">
                          <div className="flex items-center gap-1">
                            <p className="text-xs font-bold text-primary group-hover:text-accent transition-colors truncate">
                              <CosmeticName profile={prof}>{prof.display_name || prof.full_name}</CosmeticName>
                            </p>
                            {(prof.role === 'admin' || prof.role === 'moderator' || prof.id === FOUNDER_PROFILE_ID) && (
                              <ShieldCheck className="w-3 h-3 text-[#00ccff] shrink-0" aria-label="Equipe do Insight" />
                            )}
                          </div>
                          <p className="text-[11px] text-muted truncate">@{prof.username}</p>
                          <CosmeticTag profile={prof} className="mt-0.5 max-w-full" />
                        </div>
                      </ProfileHoverCard>

                      {!isMe ? (
                        <button
                          type="button"
                          disabled={followLoadingId === prof.id}
                          onClick={(e) => handleToggleFollow(prof, e)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors shrink-0 ${
                            isFollowing
                              ? 'bg-elevated border border-border text-secondary'
                              : 'bg-primary text-background hover:opacity-90'
                          }`}
                        >
                          {isFollowing ? 'Seguindo' : 'Seguir'}
                        </button>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-elevated border border-border text-[10px] font-semibold text-muted shrink-0">
                          Você
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {search.trim().length >= 2 && searchNews.items.length > 0 && (
            <section className="border-b border-border" aria-label="Notícias relacionadas à busca">
              <div className="px-4 sm:px-6 pt-3 pb-1 flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-secondary flex items-center gap-1.5">
                  <Newspaper className="w-3.5 h-3.5 text-sky-400" /> Notícias sobre &ldquo;{search.trim()}&rdquo;
                </span>
                {searchNews.items.length > 3 && (
                  <button type="button" onClick={() => setShowAllSearchNews((v) => !v)} className="text-[11px] font-semibold text-accent hover:underline">
                    {showAllSearchNews ? 'Ver menos' : `Ver todas (${searchNews.items.length})`}
                  </button>
                )}
              </div>
              {(showAllSearchNews ? searchNews.items : searchNews.items.slice(0, 3)).map((item) => (
                <NewsCard key={`sn-${item.id}`} item={item} onPatch={searchNews.patch} compact />
              ))}
            </section>
          )}

          {activeTab === 'following' && followPosts === null ? (
            <div className="py-16 grid place-items-center">
              <AsteriskLoader size="sm" label="Carregando quem você segue..." />
            </div>
          ) : activeTab === 'following' && followError ? (
            <div className="py-16 px-6 text-center space-y-3">
              <p className="text-sm font-bold text-primary">Não foi possível carregar quem você segue</p>
              <button
                type="button"
                onClick={() => {
                  setFollowPosts(null);
                  setFollowHasMore(true);
                  void loadFollowPage(true);
                }}
                className="px-4 py-2 rounded-full border border-border text-sm font-bold text-primary hover:border-accent/60"
              >
                Tentar de novo
              </button>
            </div>
          ) : filteredPosts.length === 0 && !mixNews ? (
            <div className="py-16 px-6 text-center space-y-2">
              <p className="text-sm font-bold text-primary">
                {activeTab === 'following'
                  ? 'Nenhum Insight das contas que você segue ainda'
                  : 'Nenhum Insight encontrado'}
              </p>
              <p className="text-xs text-muted max-w-sm mx-auto">
                {activeTab === 'following'
                  ? 'Siga outros membros na aba Membros para ver os Insights deles aqui.'
                  : 'Tente buscar outro termo ou limpar o filtro de hashtag.'}
              </p>
            </div>
          ) : (
            <div>
              {progressiveFeed.visible.map((entry) => {
                if (entry.kind === 'news') {
                  return (
                    <NewsCard
                      key={`news-${entry.item.id}`}
                      item={entry.item}
                      onPatch={forYouNews.patch}
                      follows={newsFollows.follows}
                      onToggleFollow={(t) => void newsFollows.toggle(t)}
                    />
                  );
                }
                if (entry.kind === 'onboarding') {
                  return (
                    <div key="news-onboarding" className="px-4 sm:px-6 py-5 border-b border-border bg-gradient-to-br from-accent/10 via-transparent to-transparent">
                      <NewsTopicPicker
                        follows={newsFollows.follows}
                        onToggle={(t) => void newsFollows.toggle(t)}
                        title="Notícias no seu Para você"
                        hint="Siga temas e as melhores notícias deles aparecem aqui, entre os posts. Na aba Notícias tem de tudo."
                      />
                    </div>
                  );
                }
                const post = entry.post;
                const ownerId = post.profile_id || post.author_id;
                const postAuthor = profilesMap[ownerId];
                if (!postAuthor) return null;

                const canManagePost =
                  isStaff || loggedProfile?.id === postAuthor.id;

                return (
                  <PostCard
                    key={post.id}
                    post={post}
                    author={postAuthor}
                    isAdmin={canManagePost}
                    onDelete={(deletedId) =>
                      setPosts((prev) => prev.filter((p) => p.id !== deletedId))
                    }
                  />
                );
              })}
              {progressiveFeed.hasMore && <div ref={progressiveFeed.sentinelRef} className="h-24" aria-hidden />}
              {/* acabou o que está carregado: busca a próxima página no servidor */}
              {!progressiveFeed.hasMore &&
                (activeTab === 'following'
                  ? followHasMore && followPosts !== null && <LoadMoreSentinel onVisible={() => void loadFollowPage(false)} loading={loadingMore} />
                  : postsHasMore && <LoadMoreSentinel onVisible={() => void loadMorePosts()} loading={loadingMore} />)}
              {!progressiveFeed.hasMore && !postsHasMore && posts.length > POSTS_PAGE && (
                <p className="py-10 text-center text-xs text-muted">Você chegou ao começo do Insight.</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<AsteriskLoader size="lg" fullHeight />}>
      <CommunityHomeFeed />
    </Suspense>
  );
}