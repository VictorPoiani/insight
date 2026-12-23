'use client';

import { notify } from '@/lib/ui/feedback';
import { repairPushSubscription } from '@/lib/push/repair';
import { usePresence, lastSeenLabel } from '@/components/presence/PresenceProvider';
import { ShareProfileModal } from '@/components/feed/SharePostModal';
import { FollowListModal, type FollowTab } from '@/components/feed/FollowListModal';
import { VerifiedBadge } from '@/components/account/VerifiedBadge';
import { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { Profile } from '@/types/database';
import { createClient } from '@/lib/supabase/client';
import { uploadMediaToInsight } from '@/lib/mediaCompressor';
import { CustomSpotifyPlayer } from './CustomSpotifyPlayer';
import { moderateNow } from '@/components/moderation/ModerationHost';
import { SpotifySearchModal } from './SpotifySearchModal';
import ContributorLevelPill from '@/components/ContributorLevelPill';
import { CosmeticAvatar, CosmeticName, CosmeticTag } from '@/components/nitro/Cosmetics';
import { BannerArt, useProfileBanner } from '@/components/nitro/NitroBanner';
import { useNitro } from '@/components/nitro/NitroProvider';
import { setMyBirthday, useMyBirthday } from '@/lib/account/birthday';
import {
  Bolt,
  BellPlus,
  BellRing,
  UserPlus,
  UserCheck,
  Check,
  X,
  ImagePlus,
  SquarePen,
  MapPin,
  Calendar,
  Cake,
  ShieldCheck,
  Plus,
  Settings,
  Search,
  Sparkles,
  Code2,
  Terminal,
  Database,
  Cpu,
  Gamepad2,
  Palette,
  Share2,
  Layers,
  Globe,
  Crown,
  Brain,
  Target,
  Lightbulb,
  Compass,
  Smile,
  Heart,
  BookOpen,
  Eye,
  Music,
  Guitar,
  Headphones,
  Feather,
  Clapperboard,
  Flame,
  Swords,
  Rocket,
  Wand2,
  Trophy,
  GraduationCap,
  Binary,
  Atom,
  Users,
  Briefcase,
  Coffee,
  Boxes,
  Tag,
  Moon,
  Clock,
  ShieldAlert,
  Wifi,
  WifiOff,
  ChevronDown,
  Link2,
  Trash2,
  ExternalLink,
  ArrowUp,
  ArrowDown,
  Mail,
  Send,
} from 'lucide-react';

interface ProfileHeaderProps {
  profile: Profile;
  postsCount: number;
  isAdmin: boolean;
  onProfileUpdated?: () => void;
}

export interface CustomSocialLinkItem {
  id: string;
  url: string;
  label?: string;
}

interface DetectedPlatform {
  name: string;
  slug: string | null;
  domain: string;
}

const FOUNDER_PROFILE_ID = '96d271a9-9102-49b1-b593-9279c5dfe3f4';

const DEFAULT_VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || '';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const KNOWN_PLATFORMS: {
  match: string[];
  name: string;
  slug: string;
}[] = [
    { match: ['instagram.com'], name: 'Instagram', slug: 'instagram' },
    { match: ['tiktok.com'], name: 'TikTok', slug: 'tiktok' },
    { match: ['spotify.com'], name: 'Spotify', slug: 'spotify' },
    {
      match: ['steamcommunity.com', 'store.steampowered.com', 's.team'],
      name: 'Steam',
      slug: 'steam',
    },
    { match: ['github.com'], name: 'GitHub', slug: 'github' },
    { match: ['linkedin.com'], name: 'LinkedIn', slug: 'linkedin' },
    { match: ['x.com', 'twitter.com'], name: 'X', slug: 'x' },
    { match: ['youtube.com', 'youtu.be'], name: 'YouTube', slug: 'youtube' },
    { match: ['discord.gg', 'discord.com'], name: 'Discord', slug: 'discord' },
    { match: ['twitch.tv'], name: 'Twitch', slug: 'twitch' },
    { match: ['threads.net'], name: 'Threads', slug: 'threads' },
    { match: ['bsky.app'], name: 'Bluesky', slug: 'bluesky' },
    { match: ['behance.net'], name: 'Behance', slug: 'behance' },
    { match: ['dribbble.com'], name: 'Dribbble', slug: 'dribbble' },
    { match: ['figma.com'], name: 'Figma', slug: 'figma' },
    { match: ['notion.so', 'notion.site'], name: 'Notion', slug: 'notion' },
    { match: ['medium.com'], name: 'Medium', slug: 'medium' },
    { match: ['dev.to'], name: 'DEV', slug: 'devdotto' },
    { match: ['reddit.com'], name: 'Reddit', slug: 'reddit' },
    { match: ['pinterest.com'], name: 'Pinterest', slug: 'pinterest' },
    { match: ['wa.me', 'whatsapp.com'], name: 'WhatsApp', slug: 'whatsapp' },
    { match: ['t.me', 'telegram.org'], name: 'Telegram', slug: 'telegram' },
    { match: ['letterboxd.com'], name: 'Letterboxd', slug: 'letterboxd' },
    { match: ['last.fm'], name: 'Last.fm', slug: 'lastdotfm' },
    { match: ['soundcloud.com'], name: 'SoundCloud', slug: 'soundcloud' },
    { match: ['vercel.app', 'vercel.com'], name: 'Vercel', slug: 'vercel' },
  ];

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function detectPlatformFromUrl(rawUrl: string): DetectedPlatform {
  try {
    const normalized = normalizeUrl(rawUrl);
    if (!normalized) return { name: 'Website', slug: null, domain: '' };
    const parsed = new URL(normalized);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();

    for (const platform of KNOWN_PLATFORMS) {
      if (platform.match.some((m) => host === m || host.endsWith(`.${m}`))) {
        return {
          name: platform.name,
          slug: platform.slug,
          domain: host,
        };
      }
    }

    const baseName = host.split('.')[0] || 'Website';
    const capitalized = baseName.charAt(0).toUpperCase() + baseName.slice(1);
    return {
      name: capitalized,
      slug: null,
      domain: host,
    };
  } catch {
    return { name: 'Website', slug: null, domain: '' };
  }
}

function buildInitialProfileLinks(
  socialLinks?: any,
  isFounder = false
): CustomSocialLinkItem[] {
  if (
    socialLinks &&
    Array.isArray(socialLinks.custom_links) &&
    socialLinks.custom_links.length > 0
  ) {
    return socialLinks.custom_links.filter((item: any) =>
      Boolean(item?.url?.trim())
    );
  }

  const extracted: CustomSocialLinkItem[] = [];
  if (socialLinks?.instagram) {
    extracted.push({ id: 'lnk-instagram', url: socialLinks.instagram, label: 'Instagram' });
  }
  if (socialLinks?.tiktok) {
    extracted.push({ id: 'lnk-tiktok', url: socialLinks.tiktok, label: 'TikTok' });
  }
  if (socialLinks?.spotify) {
    extracted.push({ id: 'lnk-spotify', url: socialLinks.spotify, label: 'Spotify' });
  }
  if (socialLinks?.steam) {
    extracted.push({ id: 'lnk-steam', url: socialLinks.steam, label: 'Steam' });
  }
  if (socialLinks?.github) {
    extracted.push({ id: 'lnk-github', url: socialLinks.github, label: 'GitHub' });
  }

  if (extracted.length > 0) return extracted;

  if (!isFounder) return [];

  return [
    {
      id: 'lnk-instagram',
      url: 'https://www.instagram.com/victorpoiani/',
      label: 'Instagram',
    },
    {
      id: 'lnk-tiktok',
      url: 'https://tiktok.com',
      label: 'TikTok',
    },
    {
      id: 'lnk-spotify',
      url: 'https://open.spotify.com',
      label: 'Spotify',
    },
    {
      id: 'lnk-steam',
      url: 'https://store.steampowered.com',
      label: 'Steam',
    },
  ];
}

function SmartPlatformIcon({
  url,
  className = 'w-4 h-4',
}: {
  url: string;
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);
  const meta = useMemo(() => detectPlatformFromUrl(url), [url]);

  if (!meta.domain || imgError) {
    return <Globe className={`${className} text-secondary`} />;
  }

  const iconSrc = meta.slug
    ? `https://cdn.simpleicons.org/${meta.slug}/8e8e93`
    : `https://www.google.com/s2/favicons?domain=${encodeURIComponent(
      meta.domain
    )}&sz=128`;

  return (
    <img
      src={iconSrc}
      alt={meta.name}
      onError={() => setImgError(true)}
      className={`${className} object-contain transition-all duration-200 ${meta.slug
          ? 'opacity-80 group-hover/slink:opacity-100 group-hover/slink:scale-105'
          : 'rounded-sm grayscale opacity-75 group-hover/slink:grayscale-0 group-hover/slink:opacity-100'
        }`}
    />
  );
}

interface StatusOptionConfig {
  id: string;
  label: string;
  color: string;
  pulse: boolean;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}

const USER_STATUS_OPTIONS: StatusOptionConfig[] = [
  { id: 'online', label: 'Online', color: '#10b981', pulse: true, icon: Wifi },
  { id: 'coding', label: 'Desenvolvendo', color: '#38bdf8', pulse: true, icon: Code2 },
  { id: 'gaming', label: 'Jogando', color: '#a855f7', pulse: true, icon: Gamepad2 },
  { id: 'studying', label: 'Estudando', color: '#f59e0b', pulse: false, icon: BookOpen },
  { id: 'guitar', label: 'Tocando', color: '#f43f5e', pulse: true, icon: Guitar },
  { id: 'music', label: 'Ouvindo música', color: '#1DB954', pulse: true, icon: Headphones },
  { id: 'creating', label: 'Criando', color: '#ec4899', pulse: true, icon: Sparkles },
  { id: 'busy', label: 'Ocupado', color: '#ef4444', pulse: false, icon: ShieldAlert },
  { id: 'away', label: 'Ausente', color: '#eab308', pulse: false, icon: Clock },
  { id: 'sleeping', label: 'Dormindo', color: '#6366f1', pulse: false, icon: Moon },
];

interface TagItemConfig {
  label: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
}

interface TagCategoryConfig {
  id: string;
  name: string;
  color: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  tags: TagItemConfig[];
}

function ZapIcon({
  className,
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
    >
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

const TAG_CATEGORIES: TagCategoryConfig[] = [
  {
    id: 'tech',
    name: 'Tecnologia & Dev',
    color: '#38bdf8',
    icon: Code2,
    tags: [
      { label: 'Full-Stack', icon: Layers },
      { label: 'Next.js', icon: Globe },
      { label: 'TypeScript', icon: Code2 },
      { label: 'Javascript', icon: Terminal },
      { label: 'Python', icon: Terminal },
      { label: 'C#/C++', icon: Cpu },
      { label: 'SQL & Dados', icon: Database },
      { label: 'Design UX', icon: Palette },
      { label: 'Game Developer', icon: Gamepad2 },
      { label: 'IA & Visão', icon: Eye },
      { label: 'Programação', icon: Code2 },
      { label: 'Open Source', icon: Globe },
    ],
  },
  {
    id: 'personalidade',
    name: 'Personalidade',
    color: '#a855f7',
    icon: Sparkles,
    tags: [
      { label: 'Lider', icon: Crown },
      { label: 'Reflexivo', icon: Brain },
      { label: 'Disciplinado', icon: Target },
      { label: 'Polímata', icon: Lightbulb },
      { label: 'Estudioso', icon: BookOpen },
      { label: 'Sonhador', icon: Compass },
      { label: 'Criativo', icon: Sparkles },
      { label: 'Engraçado', icon: Smile },
      { label: 'Romantico', icon: Heart },
      { label: 'Analítico', icon: Eye },
    ],
  },
  {
    id: 'musica_arte',
    name: 'Música & Arte',
    color: '#10b981',
    icon: Music,
    tags: [
      { label: 'Guitarrista', icon: Guitar },
      { label: 'Rock', icon: Flame },
      { label: 'Instrumentista', icon: Music },
      { label: 'Música', icon: Headphones },
      { label: 'Escrita & Paródia', icon: Feather },
      { label: 'Pixel Art', icon: Palette },
      { label: 'Roteirista', icon: Clapperboard },
      { label: 'Literatura', icon: BookOpen },
    ],
  },
  {
    id: 'geek',
    name: 'Geek & Entretenimento',
    color: '#f43f5e',
    icon: Flame,
    tags: [
      { label: 'Marvel', icon: Flame },
      { label: 'DC', icon: ZapIcon },
      { label: 'Fantasia', icon: Wand2 },
      { label: 'Animes', icon: Sparkles },
      { label: 'HQs & Mangás', icon: BookOpen },
      { label: 'Sci-Fi', icon: Rocket },
      { label: 'RPG & Estratégia', icon: Swords },
      { label: 'Jogos', icon: Gamepad2 },
      { label: 'Cinema & Séries', icon: Clapperboard },
    ],
  },
  {
    id: 'academia',
    name: 'Ciência & Academia',
    color: '#f59e0b',
    icon: GraduationCap,
    tags: [
      { label: 'Sistemas de Informação', icon: GraduationCap },
      { label: 'Data Science', icon: Database },
      { label: 'Matemática & Lógica', icon: Binary },
      { label: 'Física & Cosmos', icon: Atom },
      { label: 'Filosofia', icon: Brain },
      { label: 'Pesquisa', icon: Lightbulb },
    ],
  },
  {
    id: 'comunidade',
    name: 'Comunidade & Vida',
    color: '#f97316',
    icon: Users,
    tags: [
      { label: 'Futebol', icon: Trophy },
      { label: 'Empreendedor', icon: Briefcase },
      { label: 'Filantropia & Mentoria', icon: Users },
      { label: 'Cubo Mágico', icon: Boxes },
      { label: 'Política & Sociedade', icon: Globe },
      { label: 'Café & Código', icon: Coffee },
    ],
  },
];

function resolveTagMeta(tagLabel: string) {
  const normalized = tagLabel.trim().toLowerCase();

  for (const cat of TAG_CATEGORIES) {
    const found = cat.tags.find((t) => t.label.toLowerCase() === normalized);
    if (found) {
      return {
        label: tagLabel,
        color: cat.color,
        categoryName: cat.name,
        Icon: found.icon,
      };
    }
  }

  if (/(dev|code|js|react|sql|tech|tecnologia|dados)/.test(normalized)) {
    return {
      label: tagLabel,
      color: '#38bdf8',
      categoryName: 'Tecnologia & Dev',
      Icon: Code2,
    };
  }
  if (/(music|musica|rock|guitar|som|arte)/.test(normalized)) {
    return {
      label: tagLabel,
      color: '#10b981',
      categoryName: 'Música & Arte',
      Icon: Music,
    };
  }
  if (/(marvel|dc|game|jogo|anime|hq|geek)/.test(normalized)) {
    return {
      label: tagLabel,
      color: '#f43f5e',
      categoryName: 'Geek & Entretenimento',
      Icon: Flame,
    };
  }

  return {
    label: tagLabel,
    color: '#2563eb',
    categoryName: 'Personalizada',
    Icon: Tag,
  };
}

const SLEEK_SCROLLBAR_CLASS =
  '[scrollbar-width:thin] [scrollbar-color:rgba(113,113,122,0.2)_transparent] [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar]:h-1 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border/40 hover:[&::-webkit-scrollbar-thumb]:bg-accent/60';

const NICKNAME_COLORS = [
  '#E63946',
  '#38b6ff',
  '#1DB954',
  '#facc15',
  '#a855f7',
  '#fb923c',
];

export function ProfileHeader({
  profile,
  postsCount,
  isAdmin,
  onProfileUpdated,
}: ProfileHeaderProps) {
  const isFounderProfile = profile.id === FOUNDER_PROFILE_ID;

  const [expandEdit, setExpandEdit] = useState(false);
  const [expandSubscribe, setExpandSubscribe] = useState(false);
  const [expandTags, setExpandTags] = useState(false);
  const [expandStatusMenu, setExpandStatusMenu] = useState(false);
  const [showAllProfileTags, setShowAllProfileTags] = useState(false);
  const [showSpotifySearchModal, setShowSpotifySearchModal] = useState(false);

  const [activeCategoryTab, setActiveCategoryTab] = useState<string>('all');
  const [tagSearch, setTagSearch] = useState('');

  // Estados de Sessão e Follows
  const [loggedUserProfile, setLoggedUserProfile] = useState<Profile | null>(null);
  // a sessão ainda está carregando: "Seguir" espera (antes mandava a pessoa logada para /login)
  const [viewerResolved, setViewerResolved] = useState(false);
  const { hasAccess: hasNitroAccess, viewer: nitroViewer } = useNitro();
  const isOwnProfile = Boolean(nitroViewer && nitroViewer.id === profile.id);
  const [shareProfileOpen, setShareProfileOpen] = useState(false);
  const [isFollowingProfile, setIsFollowingProfile] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [followingCount, setFollowingCount] = useState(0);
  const [followList, setFollowList] = useState<FollowTab | null>(null);

  // Estados de Status do Utilizador
  const [statusId, setStatusId] = useState<string>(
    profile.social_links?.status_id || (isFounderProfile ? 'coding' : 'online')
  );
  const [statusDetail, setStatusDetail] = useState<string>(
    profile.social_links?.status_detail || ''
  );
  const [savingStatus, setSavingStatus] = useState(false);

  // Estados do Gestor Minimalista de Links
  const [profileLinks, setProfileLinks] = useState<CustomSocialLinkItem[]>(() =>
    buildInitialProfileLinks(profile.social_links, isFounderProfile)
  );
  const [expandLinksModal, setExpandLinksModal] = useState(false);
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [savingLinks, setSavingLinks] = useState(false);

  // banner animado do Nitro fica no lugar da capa
  const nitroBanner = useProfileBanner(profile);
  const [coverUrl, setCoverUrl] = useState(
    profile.cover_url || profile.banner_url || ''
  );
  const [avatarUrl, setAvatarUrl] = useState(
    profile.avatar_url || '/assets/net/default-perfil'
  );
  const [followersCount, setFollowersCount] = useState(
    profile.followers_count || 0
  );
  const coverInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState(
    profile.display_name || profile.full_name || profile.username
  );
  const [nickname, setNickname] = useState(
    profile.nickname ?? (isFounderProfile ? 'o criador' : '')
  );
  const [nicknameColor, setNicknameColor] = useState(
    profile.nickname_color || '#E63946'
  );
  const [location, setLocation] = useState(
    profile.location ?? (isFounderProfile ? 'Rio Paranaíba, MG' : '')
  );
  // data completa: só o dono lê (tabela privada); os outros veem dia/mês
  const myBirthday = useMyBirthday(isOwnProfile ? profile.id : null);
  const birthdayLocked = Boolean(myBirthday);
  const [birthday, setBirthday] = useState('');
  useEffect(() => {
    setBirthday(myBirthday || '');
  }, [myBirthday]);
  const [bio, setBio] = useState(profile.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [selectedTags, setSelectedTags] = useState<string[]>(
    Array.isArray(profile.tags) && profile.tags.length > 0
      ? profile.tags
      : isFounderProfile
        ? [
          'Full-Stack',
          'Guitarrista',
          'Rock',
          'Marvel',
          'Lider',
          'Sistemas de Informação',
        ]
        : []
  );
  const [savingTags, setSavingTags] = useState(false);
  const [spotifyTrackId, setSpotifyTrackId] = useState(
    profile.spotify_track_id ?? (isFounderProfile ? 'Hotel California Eagles' : '')
  );

  // Estados de Notificações (Web Push + E-mail)
  const [pushSupported, setPushSupported] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [loadingPush, setLoadingPush] = useState(false);
  const [testingPush, setTestingPush] = useState(false);

  const [subEmail, setSubEmail] = useState('');
  const [submittingSub, setSubmittingSub] = useState(false);
  const [subSuccess, setSubSuccess] = useState(false);

  const supabase = createClient();

  const { isOnline } = usePresence();
  const [presenceVisible, setPresenceVisible] = useState<boolean>(profile.presence_visible !== false);
  useEffect(() => setPresenceVisible(profile.presence_visible !== false), [profile.presence_visible]);
  const online = isOnline(profile.id, profile.last_seen_at) && (presenceVisible || !isAdmin);
  const chosenStatus =
    USER_STATUS_OPTIONS.find((s) => s.id === statusId) || USER_STATUS_OPTIONS[0];
  // o status escolhido só aparece quando a pessoa está online de verdade
  const currentStatus: StatusOptionConfig = online
    ? chosenStatus
    : {
        id: 'offline',
        label: isAdmin && !presenceVisible ? 'Invisível' : lastSeenLabel(profile.last_seen_at),
        color: '#71717a',
        pulse: false,
        icon: WifiOff,
      };
  const StatusIcon = currentStatus.icon;

  async function togglePresenceVisible() {
    const next = !presenceVisible;
    setPresenceVisible(next);
    const { error } = await supabase.rpc('set_presence_visible', { p_visible: next });
    if (error) setPresenceVisible(!next);
  }

  const detectedPreviewPlatform = useMemo(
    () => detectPlatformFromUrl(newLinkUrl),
    [newLinkUrl]
  );

  useEffect(() => {
    setCoverUrl(profile.cover_url || profile.banner_url || '');
    setAvatarUrl(profile.avatar_url || '/assets/net/default-perfil');
    setDisplayName(
      profile.display_name || profile.full_name || profile.username
    );
    setNickname(profile.nickname ?? (isFounderProfile ? 'o criador' : ''));
    setNicknameColor(profile.nickname_color || '#E63946');
    setLocation(
      profile.location ?? (isFounderProfile ? 'Rio Paranaíba, MG' : '')
    );
    setBirthday(myBirthday || '');
    setBio(profile.bio || '');

    if (profile.social_links?.status_id) {
      setStatusId(profile.social_links.status_id);
    } else {
      setStatusId(isFounderProfile ? 'coding' : 'online');
    }

    if (typeof profile.social_links?.status_detail === 'string') {
      setStatusDetail(profile.social_links.status_detail);
    } else {
      setStatusDetail('');
    }

    setProfileLinks(buildInitialProfileLinks(profile.social_links, isFounderProfile));

    if (Array.isArray(profile.tags) && profile.tags.length > 0) {
      setSelectedTags(profile.tags);
    } else if (isFounderProfile) {
      setSelectedTags([
        'Full-Stack',
        'Guitarrista',
        'Rock',
        'Marvel',
        'Lider',
        'Sistemas de Informação',
      ]);
    } else {
      setSelectedTags([]);
    }

    setSpotifyTrackId(
      profile.spotify_track_id ?? (isFounderProfile ? 'Hotel California Eagles' : '')
    );
  }, [profile, isFounderProfile]);

  // Verifica se o navegador suporta Web Push e se já está inscrito
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      'serviceWorker' in navigator &&
      'PushManager' in window
    ) {
      setPushSupported(true);
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => repairPushSubscription(reg))
        .then((sub) => {
          setPushSubscribed(Boolean(sub));
        })
        .catch(() => { });
    }
  }, []);

  const refreshTotalFollowersCount = useCallback(async () => {
    const [{ count: directFollows }, { count: directFollowing }] =
      await Promise.all([
        supabase
          .from('follows')
          .select('*', { count: 'exact', head: true })
          .eq('following_id', profile.id),
        supabase
          .from('follows')
          .select('*', { count: 'exact', head: true })
          .eq('follower_id', profile.id),
      ]);

    setFollowingCount(directFollowing || 0);

    if (!isFounderProfile) {
      const totalUserFollowers = directFollows || 0;
      setFollowersCount(totalUserFollowers);
      return totalUserFollowers;
    }

    // Perfil fundador: o banco soma follows + newsletter + push
    // (recompute_followers_count). As listas de inscritos são privadas.
    const { data: founderRow } = await supabase
      .from('profiles')
      .select('followers_count')
      .eq('id', profile.id)
      .maybeSingle();

    const total = Math.max(Number(founderRow?.followers_count) || 0, directFollows || 0);
    setFollowersCount(total);
    return total;
  }, [isFounderProfile, profile.id, supabase]);

  // Carrega utilizador autenticado e verifica se já segue este perfil
  useEffect(() => {
    async function loadSessionAndFollowState() {
      await refreshTotalFollowersCount();

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        setLoggedUserProfile(null);
        setIsFollowingProfile(false);
        return;
      }

      const { data: myProf } = await supabase
        .from('profiles')
        .select('*')
        .or(`user_id.eq.${session.user.id},id.eq.${session.user.id}`)
        .maybeSingle();

      if (!myProf) {
        setLoggedUserProfile(null);
        setIsFollowingProfile(false);
        return;
      }

      setLoggedUserProfile(myProf as Profile);

      const { data: followRow } = await supabase
        .from('follows')
        .select('follower_id')
        .eq('follower_id', myProf.id)
        .eq('following_id', profile.id)
        .maybeSingle();

      setIsFollowingProfile(Boolean(followRow));
    }

    loadSessionAndFollowState().finally(() => setViewerResolved(true));
  }, [profile.id, refreshTotalFollowersCount, supabase]);

  async function handleFollowOrSubscribeClick() {
    if (!viewerResolved) return;
    // 1. Visitante sem conta é enviado para /login
    if (!loggedUserProfile) {
      window.location.href = '/login';
      return;
    }

    // 2. No próprio perfil, abre o painel de notificações/push
    if (loggedUserProfile.id === profile.id) {
      setExpandSubscribe(!expandSubscribe);
      return;
    }

    if (followLoading) return;
    setFollowLoading(true);

    try {
      if (isFollowingProfile) {
        const { error } = await supabase
          .from('follows')
          .delete()
          .eq('follower_id', loggedUserProfile.id)
          .eq('following_id', profile.id);
        if (error) {
          notify('Não foi possível deixar de seguir agora. Tente de novo.', 'error');
          return;
        }

        setIsFollowingProfile(false);
      } else {
        const { error } = await supabase.from('follows').insert({
          follower_id: loggedUserProfile.id,
          following_id: profile.id,
        });
        if (error && !/23505|duplicate/i.test(`${(error as { code?: string }).code || ''} ${error.message}`)) {
          notify('Não foi possível seguir agora. Tente de novo.', 'error');
          return;
        }

        setIsFollowingProfile(true);

        // ao seguir alguém, oferece os alertas no aparelho (se ainda não estiverem ativos)
        if (isFounderProfile || (pushSupported && !pushSubscribed)) {
          setExpandSubscribe(true);
        }
      }

      // followers_count é recalculado pelo banco (trigger em follows)
      await refreshTotalFollowersCount();
    } finally {
      setFollowLoading(false);
    }
  }

  const filteredCategories = useMemo(() => {
    const query = tagSearch.trim().toLowerCase();
    return TAG_CATEGORIES.filter(
      (cat) => activeCategoryTab === 'all' || cat.id === activeCategoryTab
    )
      .map((cat) => ({
        ...cat,
        tags: query
          ? cat.tags.filter((t) => t.label.toLowerCase().includes(query))
          : cat.tags,
      }))
      .filter((cat) => cat.tags.length > 0);
  }, [activeCategoryTab, tagSearch]);

  async function handleToggleWebPush() {
    if (!loggedUserProfile) {
      window.location.href = '/login';
      return;
    }

    if (!pushSupported || loadingPush) return;
    setLoadingPush(true);

    try {
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      const existingSub = await reg.pushManager.getSubscription();

      if (existingSub) {
        await fetch('/api/push', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'unsubscribe',
            endpoint: existingSub.endpoint,
          }),
        });
        await existingSub.unsubscribe();
        setPushSubscribed(false);
        await refreshTotalFollowersCount();
      } else {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
          notify(
            'Permissão negada no navegador. Para receber alertas instantâneos, permita as notificações no cadeado da barra de endereços.'
          );
          setLoadingPush(false);
          return;
        }

        const newSub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(
            DEFAULT_VAPID_PUBLIC_KEY
          ) as unknown as BufferSource,
        });
        const res = await fetch('/api/push', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'subscribe',
            subscription: newSub.toJSON(),
            notifyMode: 'all',
            interestedTags: [],
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(
            errData.error || 'Erro ao guardar inscrição no Supabase.'
          );
        }

        setPushSubscribed(true);
        // followers_count é recalculado pelo banco (trigger em push_subscriptions)
        await refreshTotalFollowersCount();
      }
    } catch (err: any) {
      notify(err?.message || 'Não foi possível configurar o Web Push.');
    } finally {
      setLoadingPush(false);
    }
  }

  async function handleSendTestPush() {
    if (!isAdmin || testingPush) return;
    setTestingPush(true);
    try {
      const res = await fetch('/api/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'broadcast',
          title: 'Insight* — Alerta em Tempo Real ⚡',
          message:
            'O sistema de Web Push Nativo está 100% operacional para os seus seguidores!',
          url: '/',
          isOfficialUpdate: true,
        }),
      });
      const data = await res.json();
      if (data.sent === 0) {
        notify(
          'Nenhum dispositivo inscrito ainda. Clique em "Ativar com 1 Clique" ao lado para inscrever o seu dispositivo e testar!'
        );
      }
    } catch {
      notify('Erro ao disparar notificação de teste.');
    } finally {
      setTestingPush(false);
    }
  }

  async function handleSaveStatus(nextId: string, nextDetail: string) {
    if (!isAdmin) return;
    setSavingStatus(true);
    setStatusId(nextId);

    const updatedSocialLinks = {
      ...(profile.social_links || {}),
      custom_links: profileLinks,
      status_id: nextId,
      status_detail: nextDetail.trim(),
    };

    const { error } = await supabase
      .from('profiles')
      .update({ social_links: updatedSocialLinks })
      .eq('id', profile.id);

    setSavingStatus(false);

    if (!error) {
      setExpandStatusMenu(false);
      if (onProfileUpdated) onProfileUpdated();
    } else {
      notify('Erro ao salvar status: ' + error.message);
    }
  }

  async function persistProfileLinks(nextLinks: CustomSocialLinkItem[]) {
    setProfileLinks(nextLinks);
    if (!isAdmin) return;

    setSavingLinks(true);

    const findByDomain = (domainPart: string) =>
      nextLinks.find((l) => l.url.toLowerCase().includes(domainPart))?.url || '';

    const updatedSocialLinks = {
      ...(profile.social_links || {}),
      status_id: statusId,
      status_detail: statusDetail,
      instagram: findByDomain('instagram.com'),
      tiktok: findByDomain('tiktok.com'),
      spotify: findByDomain('spotify.com'),
      steam:
        findByDomain('steampowered.com') ||
        findByDomain('steamcommunity.com') ||
        findByDomain('s.team'),
      github: findByDomain('github.com'),
      custom_links: nextLinks,
    };

    const { error } = await supabase
      .from('profiles')
      .update({ social_links: updatedSocialLinks })
      .eq('id', profile.id);

    setSavingLinks(false);

    if (error) {
      notify('Erro ao guardar links: ' + error.message);
      return;
    }

    onProfileUpdated?.();
  }

  function handleAddNewLink(e: React.FormEvent) {
    e.preventDefault();
    const cleanUrl = normalizeUrl(newLinkUrl);
    if (!cleanUrl) return;

    const detected = detectPlatformFromUrl(newLinkUrl);
    const nextItem: CustomSocialLinkItem = {
      id: `lnk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      url: cleanUrl,
      label: newLinkLabel.trim() || detected.name,
    };

    const nextList = [...profileLinks, nextItem];
    setNewLinkUrl('');
    setNewLinkLabel('');
    persistProfileLinks(nextList);
  }

  function handleRemoveLink(id: string) {
    const nextList = profileLinks.filter((item) => item.id !== id);
    persistProfileLinks(nextList);
  }

  function handleMoveLink(index: number, direction: 'up' | 'down') {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= profileLinks.length) return;
    const copy = [...profileLinks];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    persistProfileLinks(copy);
  }

  async function handleImageUpload(
    e: React.ChangeEvent<HTMLInputElement>,
    bucket: 'cover' | 'avatar',
    column: 'cover_url' | 'avatar_url'
  ) {
    const file = e.target.files?.[0];
    if (!file) return;

    const preview = URL.createObjectURL(file);
    if (bucket === 'cover') setCoverUrl(preview);
    else setAvatarUrl(preview);

    // Sempre no Cloudflare R2 (imagem comprimida no navegador antes do envio)
    let finalPublicUrl = '';
    try {
      const res = await uploadMediaToInsight(file, { budgetBytes: 50 * 1024 * 1024, asImage: file.type !== 'image/gif' });
      finalPublicUrl = res.publicUrl;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Erro ao enviar imagem.');
      return;
    }

    const updatePayload =
      column === 'cover_url'
        ? { cover_url: finalPublicUrl, banner_url: finalPublicUrl }
        : { avatar_url: finalPublicUrl };

    await supabase.from('profiles').update(updatePayload).eq('id', profile.id);
    // foto de perfil/capa passa pela moderação (bloqueada volta ao padrão)
    await moderateNow('profile', profile.id);
    if (onProfileUpdated) onProfileUpdated();
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);

    if (isOwnProfile && !birthdayLocked && birthday) {
      const res = await setMyBirthday(profile.id, birthday);
      if (!res.ok) {
        setSavingProfile(false);
        notify(res.error || "Não foi possível salvar o aniversário.");
        return;
      }
    }

    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: displayName.trim(),
        display_name: displayName.trim(),
        nickname: nickname.trim(),
        nickname_color: nicknameColor,
        location: location.trim(),
        bio: bio.trim(),
      })
      .eq('id', profile.id);

    if (!error) await moderateNow('profile', profile.id);
    setSavingProfile(false);

    if (!error) {
      setExpandEdit(false);
      if (onProfileUpdated) onProfileUpdated();
    } else {
      notify('Erro ao atualizar perfil: ' + error.message);
    }
  }

  function toggleTagOption(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  function handleAddCustomTag(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const clean = tagSearch.trim();
    if (!clean) return;
    if (!selectedTags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setSelectedTags((prev) => [...prev, clean]);
    }
    setTagSearch('');
  }

  async function handleSaveTags() {
    setSavingTags(true);
    const { error } = await supabase
      .from('profiles')
      .update({ tags: selectedTags })
      .eq('id', profile.id);
    setSavingTags(false);

    if (!error) {
      setExpandTags(false);
      if (onProfileUpdated) onProfileUpdated();
    } else {
      notify('Erro ao salvar tags: ' + error.message);
    }
  }

  function handleEditSpotify() {
    setShowSpotifySearchModal(true);
  }

  async function handleQuickSubscribe(e: React.FormEvent) {
    e.preventDefault();
    if (!loggedUserProfile) {
      window.location.href = '/login';
      return;
    }

    const cleanEmail = subEmail.trim().toLowerCase();
    if (!cleanEmail || submittingSub) return;

    setSubmittingSub(true);

    const { error } = await supabase.rpc('subscribe_newsletter', {
      p_email: cleanEmail,
      p_notify_mode: 'all',
      p_interested_tags: [],
    });

    if (error) {
      setSubmittingSub(false);
      notify('Erro ao realizar inscrição: ' + error.message);
      return;
    }

    localStorage.setItem('insight-subscriber-email', cleanEmail);

    // followers_count é recalculado pelo banco (trigger em subscribers)
    await refreshTotalFollowersCount();

    await fetch('/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'welcome',
        email: cleanEmail,
        notifyMode: 'all',
        interestedTags: [],
      }),
    }).catch(() => { });

    setSubmittingSub(false);
    setSubSuccess(true);
    setSubEmail('');

    setTimeout(() => {
      setSubSuccess(false);
    }, 2500);
  }

  // para os outros, só dia e mês (a idade não fica pública)
  const formattedBirthday =
    isOwnProfile && myBirthday
      ? myBirthday.split('-').reverse().join('/')
      : profile.birthday_md
      ? profile.birthday_md.split('-').reverse().join('/')
      : null;

  const formattedJoinDate = useMemo(() => {
    if (isFounderProfile) return 'Desde julho de 2026';
    if (!profile.created_at) return 'Membro do Insight';
    try {
      const d = new Date(profile.created_at);
      return `Desde ${d.toLocaleDateString('pt-BR', {
        month: 'long',
        year: 'numeric',
      })}`;
    } catch {
      return 'Membro do Insight';
    }
  }, [isFounderProfile, profile.created_at]);

  const visibleProfileTags = showAllProfileTags
    ? selectedTags
    : selectedTags.slice(0, 8);
  const hiddenTagsCount = Math.max(0, selectedTags.length - 8);

  const isFollowingOrSubscribed = isFollowingProfile || (isFounderProfile && pushSubscribed);

  return (
    <section className="border-b border-border bg-background pb-6">
      {/* 1. Banner / Capa do Perfil */}
      <div
        onClick={() => isAdmin && coverInputRef.current?.click()}
        className={`relative w-full h-52 bg-surface border-b border-border overflow-hidden group ${isAdmin ? 'cursor-pointer' : ''
          }`}
      >
        {nitroBanner ? (
          <BannerArt item={nitroBanner} parallax />
        ) : coverUrl ? (
          <img
            src={coverUrl}
            alt="Capa do perfil"
            className="w-full h-full object-cover block"
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted bg-elevated/40">
            <ImagePlus className="w-7 h-7" />
            <span className="text-xs font-semibold">
              {isAdmin
                ? 'Clique para adicionar uma imagem de capa'
                : `Insight — ${displayName}`}
            </span>
          </div>
        )}

        {isAdmin && (
          <>
            <div className="absolute top-3.5 right-3.5 bg-black/60 text-white rounded-full px-3.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <SquarePen className="w-3.5 h-3.5" />
              <span>Editar capa</span>
            </div>
            <input
              ref={coverInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleImageUpload(e, 'cover', 'cover_url')}
              className="hidden"
            />
          </>
        )}
      </div>

      {/* Corpo do Perfil */}
      <div className="px-6 relative">
        {/* 2. Linha Única: Foto de Perfil + Patente + Status + Contadores + Botões */}
        <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5 pt-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <CosmeticAvatar profile={profile} size={128} live className="-mt-14 sm:-mt-16 group/frame">
            <div
              onClick={() => isAdmin && avatarInputRef.current?.click()}
              className={`w-28 h-28 sm:w-32 sm:h-32 rounded-full border-4 border-background bg-surface relative overflow-hidden shadow-lg group shrink-0 ${isAdmin ? 'cursor-pointer' : ''
                }`}
            >
              <img
                src={avatarUrl}
                alt={displayName}
                className="w-full h-full object-cover block"
              />
              {isAdmin && (
                <>
                  <div className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-background text-primary border border-border flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <SquarePen className="w-3 h-3" />
                  </div>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(e, 'avatar', 'avatar_url')}
                    className="hidden"
                  />
                </>
              )}
            </div>
            {isOwnProfile && (
              <Link
                href="/nitro?tab=frame"
                title="Editar moldura"
                aria-label="Editar moldura"
                className="absolute -bottom-1 -left-1 z-10 w-8 h-8 rounded-full bg-background border border-border text-accent flex items-center justify-center shadow-md opacity-0 group-hover/frame:opacity-100 focus:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity"
              >
                <Palette className="w-3.5 h-3.5" />
              </Link>
            )}
            </CosmeticAvatar>

            {/* Pills ao lado da foto: Nível de Contribuinte + Status */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 min-w-0">
              <ContributorLevelPill
                points={
                  (profile as Profile & { contributor_points?: number | null })
                    .contributor_points
                }
                totalDonated={
                  (profile as Profile & { total_donated?: number | null })
                    .total_donated
                }
                level={
                  (profile as Profile & { contributor_level?: number | null })
                    .contributor_level
                }
                size="sm"
              />

              {/* Pílula de Status Compacta */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => isAdmin && setExpandStatusMenu(!expandStatusMenu)}
                  style={{
                    backgroundColor: `${currentStatus.color}14`,
                    borderColor: `${currentStatus.color}40`,
                  }}
                  title={
                    isAdmin
                      ? 'Clique para alterar seu status atual'
                      : `Status: ${currentStatus.label}`
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold text-primary transition-all ${isAdmin
                      ? 'cursor-pointer hover:scale-[1.02] active:scale-95'
                      : 'cursor-default'
                    }`}
                >
                  <span className="relative flex h-1.5 w-1.5 shrink-0">
                    {currentStatus.pulse && (
                      <span
                        style={{ backgroundColor: currentStatus.color }}
                        className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75"
                      />
                    )}
                    <span
                      style={{ backgroundColor: currentStatus.color }}
                      className="relative inline-flex rounded-full h-1.5 w-1.5"
                    />
                  </span>

                  <StatusIcon
                    className="w-3 h-3 shrink-0"
                    style={{ color: currentStatus.color }}
                  />

                  <span className="truncate max-w-[110px] sm:max-w-[135px]">
                    {currentStatus.label}
                    {statusDetail && online ? (
                      <span className="font-normal text-secondary">
                        {' '}
                        · {statusDetail}
                      </span>
                    ) : null}
                  </span>

                  {isAdmin && (
                    <ChevronDown className="w-2.5 h-2.5 text-muted shrink-0" />
                  )}
                </button>

                {isAdmin && expandStatusMenu && (
                  <div className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-[60] max-h-[70vh] overflow-y-auto sm:overflow-visible sm:max-h-none sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-full sm:mt-2 sm:w-72 p-3 rounded-2xl bg-surface border border-border shadow-2xl space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold text-primary uppercase tracking-wider">
                        Definir Status
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandStatusMenu(false)}
                        className="text-muted hover:text-primary"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={togglePresenceVisible}
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-elevated/80 border border-border text-[11px] font-semibold text-primary"
                    >
                      <span className="flex items-center gap-1.5">
                        {presenceVisible ? <Wifi className="w-3.5 h-3.5 text-emerald-400" /> : <WifiOff className="w-3.5 h-3.5 text-muted" />}
                        Mostrar quando estou online
                      </span>
                      <span
                        className={`relative w-8 h-4.5 h-[18px] rounded-full transition-colors ${presenceVisible ? 'bg-emerald-500' : 'bg-zinc-600'}`}
                      >
                        <span
                          className={`absolute top-0.5 w-[14px] h-[14px] rounded-full bg-white transition-all ${presenceVisible ? 'left-[16px]' : 'left-0.5'}`}
                        />
                      </span>
                    </button>

                    <div className="grid grid-cols-2 gap-1">
                      {USER_STATUS_OPTIONS.map((opt) => {
                        const OptIcon = opt.icon;
                        const isSelected = statusId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSaveStatus(opt.id, statusDetail)}
                            style={
                              isSelected
                                ? {
                                  backgroundColor: `${opt.color}22`,
                                  borderColor: opt.color,
                                }
                                : undefined
                            }
                            className={`flex items-center gap-1.5 px-2 py-1.5 rounded-xl border text-left text-[11px] font-semibold transition-all ${isSelected
                                ? 'text-primary'
                                : 'bg-elevated/80 border-border text-secondary hover:text-primary'
                              }`}
                          >
                            <span
                              style={{ backgroundColor: opt.color }}
                              className="w-1.5 h-1.5 rounded-full shrink-0"
                            />
                            <OptIcon
                              className="w-3 h-3 shrink-0"
                              style={{ color: opt.color }}
                            />
                            <span className="truncate">{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-border space-y-2">
                      <input
                        type="text"
                        value={statusDetail}
                        onChange={(e) => setStatusDetail(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveStatus(statusId, statusDetail);
                          }
                        }}
                        maxLength={20}
                        placeholder="Detalhe curto (ex: VS Code)..."
                        className="w-full bg-elevated border border-border rounded-xl px-2.5 py-1 text-[11px] text-primary placeholder:text-muted focus:outline-none focus:border-accent"
                      />
                      <div className="flex items-center justify-between gap-2">
                        {statusDetail && (
                          <button
                            type="button"
                            onClick={() => {
                              setStatusDetail('');
                              handleSaveStatus(statusId, '');
                            }}
                            className="text-[10px] text-muted hover:text-danger"
                          >
                            Limpar
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={savingStatus}
                          onClick={() => handleSaveStatus(statusId, statusDetail)}
                          className="ml-auto px-2.5 py-1 rounded-lg bg-accent text-white text-[10px] font-bold hover:bg-accent-hover disabled:opacity-50"
                        >
                          {savingStatus ? 'Salvando...' : 'Salvar'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full lg:w-auto lg:ml-auto min-w-0">
            <div className="flex items-center gap-2.5 sm:gap-3 text-xs text-secondary whitespace-nowrap">
              <button type="button" onClick={() => setFollowList('following')} className="hover:underline underline-offset-2" title="Ver quem este perfil segue">
                <b className="text-primary font-bold">{followingCount}</b> Seguindo
              </button>
              <button type="button" onClick={() => setFollowList('followers')} className="hover:underline underline-offset-2" title="Ver seguidores">
                <b className="text-primary font-bold">{followersCount}</b>{' '}
                Seguidores
              </button>
              <span>
                <b className="text-primary font-bold">{postsCount}</b> Posts
              </span>
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setExpandEdit(!expandEdit)}
                title="Editar perfil"
                className="w-8 h-8 rounded-full bg-elevated border border-border text-primary flex items-center justify-center hover:border-accent transition-colors shrink-0"
              >
                {expandEdit ? (
                  <X className="w-3.5 h-3.5 text-accent" />
                ) : (
                  <Bolt className="w-3.5 h-3.5 text-accent" />
                )}
              </button>
            )}

            {/* Insight Nitro: personalizar o próprio perfil (beta fechada) */}
            <button
              type="button"
              onClick={() => setShareProfileOpen(true)}
              title="Compartilhar perfil"
              aria-label="Compartilhar perfil"
              className="w-8 h-8 rounded-full bg-elevated border border-border hover:border-accent text-primary flex items-center justify-center transition-colors shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
            <ShareProfileModal isOpen={shareProfileOpen} onClose={() => setShareProfileOpen(false)} profile={profile} />
            {followList && (
              <FollowListModal
                profileId={profile.id}
                profileName={profile.display_name || profile.full_name || profile.username}
                viewerId={loggedUserProfile?.id ?? null}
                initialTab={followList}
                onClose={() => setFollowList(null)}
                onViewerFollowChange={() => void refreshTotalFollowersCount()}
              />
            )}

            {isOwnProfile && (
              <Link
                href={hasNitroAccess ? '/nitro?tab=frame' : '/nitro'}
                title="Personalizar perfil · Insight Nitro"
                className="px-3.5 py-1.5 rounded-full font-bold text-xs bg-elevated border border-border hover:border-accent text-primary flex items-center gap-1.5 transition-colors shrink-0"
              >
                <Palette className="w-3.5 h-3.5 text-accent" />
                <span>Personalizar</span>
              </Link>
            )}

            {/* Botão Seguir / Acompanhar */}
            {loggedUserProfile?.id !== profile.id ? (
              <button
                type="button"
                disabled={followLoading || !viewerResolved}
                aria-busy={!viewerResolved || undefined}
                onClick={handleFollowOrSubscribeClick}
                className={`px-4 py-1.5 rounded-full font-bold text-xs transition-colors flex items-center gap-1.5 shadow-md whitespace-nowrap shrink-0 ${isFollowingOrSubscribed
                    ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/25'
                    : 'bg-accent text-white hover:bg-accent-hover'
                  }`}
              >
                {isFollowingOrSubscribed ? (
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
              loggedUserProfile && (
                <button
                  type="button"
                  onClick={() => setExpandSubscribe(!expandSubscribe)}
                  className="px-3.5 py-1.5 rounded-full font-bold text-xs bg-elevated border border-border hover:border-accent text-primary flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <BellRing className="w-3.5 h-3.5 text-accent" />
                  <span>Notificações</span>
                </button>
              )
            )}
          </div>
        </div>

        {/* 3. Nome, Alcunha Colorida e Metadados */}
        <div className="mt-4">
          <h1 className="text-xl sm:text-2xl font-extrabold text-primary">
            <span>
              <CosmeticName profile={profile}>{displayName}</CosmeticName>
            </span>
            {(profile as { email_verified_at?: string | null }).email_verified_at && <VerifiedBadge size={20} className="ml-1.5 align-[-3px]" />}
            {nickname && (
              <>
                , <span style={{ color: nicknameColor }}>{nickname}</span>
              </>
            )}
          </h1>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-secondary mt-1.5">
            <span className="inline-flex items-center gap-1.5">
              @{profile.username}
              <CosmeticTag profile={profile} />
            </span>
            {location && (
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-muted" />
                {location}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-muted" />
              {formattedJoinDate}
            </span>
            {formattedBirthday && (
              <span className="flex items-center gap-1">
                <Cake className="w-3.5 h-3.5 text-muted" />
                {formattedBirthday}
              </span>
            )}
          </div>
        </div>

        {/* 4. Bio */}
        {bio && (
          <p className="mt-4 text-sm text-primary/90 leading-relaxed max-w-xl whitespace-pre-line">
            {bio}
          </p>
        )}

        {/* selo da equipe: só fundador, administradores e moderadores (antes aparecia em todo perfil) */}
        {(isFounderProfile || profile.role === 'admin' || profile.role === 'moderator') && (
          <div className="mt-2.5 flex items-center gap-1.5 text-xs font-bold text-[#00ccff]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{isFounderProfile ? 'Conta Verificada · Fundador' : 'Conta Verificada · Equipe'}</span>
          </div>
        )}

        {/* Card Expansível: Edição de Perfil */}
        {isAdmin && expandEdit && (
          <form
            onSubmit={handleSaveProfile}
            className="mt-5 p-4 rounded-2xl bg-surface border border-border space-y-3"
          >
            <p className="text-xs font-bold text-accent">Editar Perfil</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-muted block mb-1">
                  Nome de exibição
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="text-[11px] text-muted block mb-1">
                  Alcunha (ex: Desenvolvedor Full-Stack)
                </label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-accent"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] text-muted block mb-1.5">
                Cor da alcunha
              </label>
              <div className="flex items-center gap-2">
                {NICKNAME_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setNicknameColor(color)}
                    style={{ backgroundColor: color }}
                    className={`w-6 h-6 rounded-full border-2 transition-transform ${nicknameColor.toLowerCase() === color.toLowerCase()
                        ? 'border-white scale-110'
                        : 'border-transparent opacity-75'
                      }`}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-muted block mb-1">
                  Localização
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Cidade, Estado"
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-accent"
                />
              </div>
              <div>
                <label className="text-[11px] text-muted block mb-1">
                  Aniversário
                </label>
                <input
                  type="date"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  disabled={birthdayLocked}
                  max={new Date().toISOString().slice(0, 10)}
                  title={birthdayLocked ? 'A data de nascimento só pode ser corrigida pelo suporte.' : undefined}
                  className="w-full bg-elevated border border-border rounded-lg px-3 py-2 text-xs text-primary focus:outline-none focus:border-accent disabled:opacity-60 disabled:cursor-not-allowed"
                />
                <p className="mt-1 text-[10px] text-muted">
                  {birthdayLocked ? 'Para corrigir, fale com o suporte.' : 'Depois de salva, só o suporte altera.'}
                </p>
              </div>
            </div>

            <div>
              <label className="text-[11px] text-muted block mb-1">Bio</label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                placeholder="Conte um pouco sobre você, seus projetos e interesses..."
                className="w-full bg-elevated border border-border rounded-lg px-3 py-2 text-xs text-primary resize-none focus:outline-none focus:border-accent"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setExpandEdit(false)}
                className="px-3 py-1.5 rounded-lg bg-elevated text-xs text-secondary hover:text-primary"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-4 py-1.5 rounded-lg bg-accent text-white text-xs font-bold hover:bg-accent-hover"
              >
                {savingProfile ? 'Salvando...' : 'Salvar alterações'}
              </button>
            </div>
          </form>
        )}

        {/* PAINEL HÍBRIDO DE NOTIFICAÇÕES: WEB PUSH NATIVO (1 CLIQUE) + E-MAIL */}
        {expandSubscribe && (isFounderProfile || isOwnProfile || isFollowingProfile) && (
          <div className="mt-4 p-4 rounded-2xl bg-surface border border-border space-y-4 shadow-lg">
            <div className="p-3.5 rounded-xl bg-elevated/70 border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-accent shrink-0" />
                  <span className="text-xs font-bold text-primary">
                    Alertas Instantâneos no Navegador (Web Push)
                  </span>
                  <span className="px-2 py-0.2 rounded bg-accent/15 text-accent font-mono text-[9px] font-bold uppercase">
                    Recomendado
                  </span>
                </div>
                <p className="text-[11px] text-secondary">
                  Receba notificações nativas no seu ecrã assim que um novo post ou atualização sair.
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isAdmin && (
                  <button
                    type="button"
                    disabled={testingPush}
                    onClick={handleSendTestPush}
                    title="Disparar uma notificação de teste para todos os dispositivos inscritos"
                    className="px-3 py-2 rounded-xl bg-surface border border-border hover:border-accent text-[11px] font-semibold text-secondary hover:text-primary flex items-center gap-1.5 transition-colors"
                  >
                    <Send className="w-3 h-3 text-accent" />
                    <span>{testingPush ? 'Enviando...' : 'Testar Push'}</span>
                  </button>
                )}

                {pushSupported ? (
                  <button
                    type="button"
                    disabled={loadingPush}
                    onClick={handleToggleWebPush}
                    className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${pushSubscribed
                        ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 hover:bg-danger/15 hover:border-danger/40 hover:text-danger'
                        : 'bg-accent text-white hover:bg-accent-hover shadow-sm'
                      }`}
                  >
                    {loadingPush ? (
                      <span>Configurando...</span>
                    ) : pushSubscribed ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Alertas Ativos (Desativar)</span>
                      </>
                    ) : (
                      <>
                        <BellPlus className="w-3.5 h-3.5" />
                        <span>Ativar com 1 Clique</span>
                      </>
                    )}
                  </button>
                ) : (
                  <span className="text-[11px] text-muted max-w-[220px] text-right leading-snug">
                    {typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent)
                      ? 'No iPhone: toque em Compartilhar → "Adicionar à Tela de Início" e abra o Insight por lá para ativar.'
                      : 'Este navegador não aceita notificações.'}
                  </span>
                )}
              </div>
            </div>

            {isFounderProfile && (
            <form onSubmit={handleQuickSubscribe} className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-secondary px-1">
                <Mail className="w-3.5 h-3.5 text-muted" />
                <span>Ou acompanhe as notas oficiais por e-mail:</span>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-2.5">
                <input
                  type="email"
                  required
                  value={subEmail}
                  onChange={(e) => setSubEmail(e.target.value)}
                  placeholder="Digite seu e-mail para receber changelogs e resumos..."
                  className="flex-1 w-full bg-elevated border border-border rounded-xl px-3.5 py-2 text-xs text-primary placeholder:text-muted focus:outline-none focus:border-accent"
                />
                <button
                  type="submit"
                  disabled={submittingSub}
                  className="w-full sm:w-auto px-4 py-2 rounded-xl bg-elevated border border-border hover:border-accent text-primary text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50 transition-colors"
                >
                  {subSuccess ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span>E-mail cadastrado!</span>
                    </>
                  ) : (
                    <span>
                      {submittingSub ? 'Salvando...' : 'Cadastrar E-mail'}
                    </span>
                  )}
                </button>
              </div>
            </form>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted px-1 pt-1 border-t border-border/60">
              <span>Zero spam. Cancele com 1 clique quando quiser.</span>
              <Link
                href="/config"
                className="inline-flex items-center gap-1 text-accent hover:underline font-medium"
              >
                <Settings className="w-3 h-3" />
                <span>Personalizar filtros nas Configurações</span>
              </Link>
            </div>
          </div>
        )}

        {/* 5. Secção de Tags Dinâmicas */}
        {(selectedTags.length > 0 || isAdmin) && (
          <>
            <div className="flex items-center gap-3 mt-6 text-xs font-semibold text-secondary">
              <span>Tags</span>
              <div className="flex-1 h-px bg-border" />
              {selectedTags.length > 0 && (
                <span className="text-[10px] text-muted font-normal">
                  {selectedTags.length} {selectedTags.length === 1 ? 'ativa' : 'ativas'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 mt-3">
              {visibleProfileTags.map((tag) => {
                const meta = resolveTagMeta(tag);
                const Icon = meta.Icon;
                return (
                  <span
                    key={tag}
                    title={meta.categoryName}
                    style={{
                      backgroundColor: `${meta.color}14`,
                      borderColor: `${meta.color}40`,
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold text-primary transition-transform hover:scale-[1.02]"
                  >
                    <Icon
                      className="w-3.5 h-3.5 shrink-0"
                      style={{ color: meta.color }}
                    />
                    <span>{tag}</span>
                  </span>
                );
              })}

              {hiddenTagsCount > 0 && !showAllProfileTags && (
                <button
                  type="button"
                  onClick={() => setShowAllProfileTags(true)}
                  className="px-2.5 py-1 rounded-full bg-elevated border border-border text-[11px] font-semibold text-secondary hover:text-primary transition-colors"
                >
                  +{hiddenTagsCount}
                </button>
              )}

              {showAllProfileTags && selectedTags.length > 8 && (
                <button
                  type="button"
                  onClick={() => setShowAllProfileTags(false)}
                  className="px-2.5 py-1 rounded-full bg-elevated border border-border text-[11px] font-semibold text-muted hover:text-primary transition-colors"
                >
                  Recolher
                </button>
              )}

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setExpandTags(!expandTags)}
                  title="Configurar Tags do Perfil"
                  className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors ${expandTags
                      ? 'bg-accent text-white border-accent'
                      : 'bg-elevated border-border text-secondary hover:text-accent hover:border-accent'
                    }`}
                >
                  {expandTags ? (
                    <X className="w-3.5 h-3.5" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
          </>
        )}

        {/* Painel de Seleção de Tags */}
        {isAdmin && expandTags && (
          <div className="mt-3.5 p-4 rounded-2xl bg-surface border border-border space-y-3.5 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={tagSearch}
                  onChange={(e) => setTagSearch(e.target.value)}
                  onKeyDown={handleAddCustomTag}
                  placeholder="Filtrar ou digitar nova tag + Enter..."
                  className="w-full bg-elevated border border-border rounded-xl pl-8 pr-3 py-1.5 text-xs text-primary placeholder:text-muted focus:outline-none focus:border-accent"
                />
              </div>

              {tagSearch.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const clean = tagSearch.trim();
                    if (
                      clean &&
                      !selectedTags.some(
                        (t) => t.toLowerCase() === clean.toLowerCase()
                      )
                    ) {
                      setSelectedTags((prev) => [...prev, clean]);
                    }
                    setTagSearch('');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-elevated border border-accent/40 text-accent text-xs font-bold hover:bg-accent hover:text-white transition-colors shrink-0"
                >
                  + Criar &ldquo;{tagSearch.trim()}&rdquo;
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveCategoryTab('all')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${activeCategoryTab === 'all'
                    ? 'bg-primary text-background border-primary'
                    : 'bg-elevated text-secondary border-border hover:text-primary'
                  }`}
              >
                Todas ({TAG_CATEGORIES.reduce((acc, c) => acc + c.tags.length, 0)})
              </button>

              {TAG_CATEGORIES.map((cat) => {
                const CatIcon = cat.icon;
                const isTabActive = activeCategoryTab === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategoryTab(cat.id)}
                    style={
                      isTabActive
                        ? {
                          backgroundColor: `${cat.color}22`,
                          borderColor: cat.color,
                          color: cat.color,
                        }
                        : undefined
                    }
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${isTabActive
                        ? ''
                        : 'bg-elevated text-secondary border-border hover:text-primary'
                      }`}
                  >
                    <CatIcon
                      className="w-3 h-3 shrink-0"
                      style={{ color: cat.color }}
                    />
                    <span>{cat.name}</span>
                  </button>
                );
              })}
            </div>

            <div
              className={`max-h-60 overflow-y-auto pr-1.5 space-y-3 ${SLEEK_SCROLLBAR_CLASS}`}
            >
              {filteredCategories.map((cat) => (
                <div key={cat.id} className="space-y-1.5">
                  {activeCategoryTab === 'all' && (
                    <div className="flex items-center gap-1.5">
                      <span
                        style={{ backgroundColor: cat.color }}
                        className="w-2 h-2 rounded-full"
                      />
                      <span
                        style={{ color: cat.color }}
                        className="text-[11px] font-extrabold uppercase tracking-wider"
                      >
                        {cat.name}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-1.5">
                    {cat.tags.map((item) => {
                      const active = selectedTags.includes(item.label);
                      const ItemIcon = item.icon;
                      return (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => toggleTagOption(item.label)}
                          style={
                            active
                              ? {
                                backgroundColor: `${cat.color}24`,
                                borderColor: cat.color,
                              }
                              : undefined
                          }
                          className={`px-2.5 py-1 rounded-full text-xs font-semibold border flex items-center gap-1.5 transition-all ${active
                              ? 'text-primary shadow-sm scale-[1.02]'
                              : 'bg-elevated/80 text-secondary border-border hover:text-primary hover:border-muted'
                            }`}
                        >
                          <ItemIcon
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ color: cat.color }}
                          />
                          <span>{item.label}</span>
                          {active && (
                            <Check
                              className="w-3 h-3 shrink-0"
                              style={{ color: cat.color }}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {selectedTags.length > 0 && (
              <div className="pt-2.5 border-t border-border flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] text-muted mr-1">Selecionadas:</span>
                {selectedTags.map((tag) => {
                  const meta = resolveTagMeta(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTagOption(tag)}
                      title="Clique para remover"
                      style={{
                        borderColor: `${meta.color}55`,
                        backgroundColor: `${meta.color}15`,
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold text-primary hover:opacity-75 transition-opacity"
                    >
                      <span
                        style={{ backgroundColor: meta.color }}
                        className="w-1.5 h-1.5 rounded-full"
                      />
                      <span>{tag}</span>
                      <X className="w-2.5 h-2.5 text-muted" />
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setSelectedTags([])}
                className="text-[11px] text-muted hover:text-danger transition-colors"
              >
                Limpar todas
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExpandTags(false)}
                  className="px-3 py-1.5 rounded-full bg-elevated text-xs text-secondary hover:text-primary"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={savingTags}
                  onClick={handleSaveTags}
                  className="px-4 py-1.5 rounded-full bg-accent text-white text-xs font-bold hover:bg-accent-hover disabled:opacity-50"
                >
                  {savingTags ? 'Salvando...' : 'Salvar Tags'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 6. Secção Minimalista de Links com Captura Automática de Logo */}
        {(profileLinks.length > 0 || isAdmin) && (
          <>
            <div className="flex items-center gap-3 mt-6 text-xs font-semibold text-secondary">
              <span>Links</span>
              <div className="flex-1 h-px bg-border" />
            </div>

            <div className="flex flex-wrap items-center gap-2 mt-3">
              {profileLinks.map((item) => {
                const meta = detectPlatformFromUrl(item.url);
                const tooltip = item.label || meta.name;

                return (
                  <a
                    key={item.id}
                    href={normalizeUrl(item.url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={tooltip}
                    className="group/slink w-8 h-8 rounded-lg bg-elevated/70 hover:bg-elevated border border-border hover:border-accent/60 flex items-center justify-center transition-all shadow-sm"
                  >
                    <SmartPlatformIcon url={item.url} className="w-4 h-4" />
                  </a>
                );
              })}

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setExpandLinksModal(true)}
                  title="Adicionar ou gerir links do perfil"
                  className="w-8 h-8 rounded-lg bg-surface hover:bg-elevated border border-dashed border-border hover:border-accent text-secondary hover:text-accent flex items-center justify-center transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </>
        )}

        {/* MODAL DE ADIÇÃO E GESTÃO DE LINKS POR URL */}
        {isAdmin && expandLinksModal && (
          <div
            onClick={() => setExpandLinksModal(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-surface border border-border text-primary shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                <div className="flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-accent" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-primary">
                    Links & Redes do Perfil
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setExpandLinksModal(false)}
                  className="p-1 rounded-lg text-secondary hover:text-primary hover:bg-elevated"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4 space-y-4 overflow-y-auto">
                <form
                  onSubmit={handleAddNewLink}
                  className="p-3.5 rounded-xl bg-elevated/60 border border-border space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold text-primary">
                      Adicionar link por URL
                    </span>
                    {newLinkUrl.trim() && (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-surface border border-border text-[10px] font-mono text-secondary">
                        <SmartPlatformIcon
                          url={newLinkUrl}
                          className="w-3 h-3"
                        />
                        <span>{detectedPreviewPlatform.name}</span>
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    <input
                      type="text"
                      required
                      value={newLinkUrl}
                      onChange={(e) => setNewLinkUrl(e.target.value)}
                      placeholder="Cole o link (ex: https://github.com/seu-usuario)"
                      className="w-full bg-surface border border-border rounded-lg px-3 py-2 text-xs text-primary placeholder:text-muted focus:outline-none focus:border-accent"
                    />

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={24}
                        value={newLinkLabel}
                        onChange={(e) => setNewLinkLabel(e.target.value)}
                        placeholder={`Título opcional (padrão: ${detectedPreviewPlatform.name})`}
                        className="flex-1 bg-surface border border-border rounded-lg px-3 py-1.5 text-xs text-primary placeholder:text-muted focus:outline-none focus:border-accent"
                      />

                      <button
                        type="submit"
                        disabled={savingLinks || !newLinkUrl.trim()}
                        className="px-3.5 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold flex items-center gap-1 hover:bg-accent-hover disabled:opacity-50 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Adicionar</span>
                      </button>
                    </div>
                  </div>
                </form>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-muted px-1">
                    <span>Ícones ativos ({profileLinks.length})</span>
                    {savingLinks && (
                      <span className="font-mono text-accent">
                        Sincronizando...
                      </span>
                    )}
                  </div>

                  {profileLinks.length === 0 ? (
                    <p className="text-xs text-muted text-center py-6 border border-dashed border-border rounded-xl">
                      Nenhum link configurado.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {profileLinks.map((item, idx) => {
                        const meta = detectPlatformFromUrl(item.url);
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-elevated/40 border border-border"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <div className="w-7 h-7 rounded-lg bg-surface border border-border flex items-center justify-center shrink-0">
                                <SmartPlatformIcon
                                  url={item.url}
                                  className="w-3.5 h-3.5"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-primary truncate">
                                  {item.label || meta.name}
                                </p>
                                <p className="text-[10px] font-mono text-muted truncate">
                                  {item.url}
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => handleMoveLink(idx, 'up')}
                                title="Mover para trás"
                                className="p-1 rounded text-muted hover:text-primary disabled:opacity-20"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === profileLinks.length - 1}
                                onClick={() => handleMoveLink(idx, 'down')}
                                title="Mover para a frente"
                                className="p-1 rounded text-muted hover:text-primary disabled:opacity-20"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <a
                                href={normalizeUrl(item.url)}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Abrir link"
                                className="p-1 rounded text-muted hover:text-accent"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                              <button
                                type="button"
                                onClick={() => handleRemoveLink(item.id)}
                                title="Remover"
                                className="p-1 rounded text-muted hover:text-danger"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="px-4 py-3 border-t border-border bg-elevated/30 flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setExpandLinksModal(false)}
                  className="px-4 py-1.5 rounded-lg bg-accent text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Concluir</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 7. Player Minimalista Customizado do Spotify */}
        {spotifyTrackId ? (
          <div className="mt-5">
            <CustomSpotifyPlayer
              trackId={spotifyTrackId}
              onEdit={isAdmin ? handleEditSpotify : undefined}
            />
          </div>
        ) : (
          isAdmin && (
            <div className="mt-5">
              <button
                type="button"
                onClick={handleEditSpotify}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface hover:bg-elevated border border-dashed border-border hover:border-[#1DB954] text-xs font-semibold text-secondary hover:text-[#1DB954] transition-colors"
              >
                <Music className="w-4 h-4 text-[#1DB954]" />
                <span>Adicionar faixa favorita do Spotify ao perfil</span>
              </button>
            </div>
          )
        )}

        {/* Modal de Pesquisa Direta de Músicas */}
        <SpotifySearchModal
          isOpen={showSpotifySearchModal}
          onClose={() => setShowSpotifySearchModal(false)}
          onSelectTrack={async (trackQuery) => {
            setSpotifyTrackId(trackQuery);
            await supabase
              .from('profiles')
              .update({ spotify_track_id: trackQuery })
              .eq('id', profile.id);
          }}
        />
      </div>
    </section>
  );
}