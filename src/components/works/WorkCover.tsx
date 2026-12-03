import { kindDef } from '@/lib/notebook/works';

/** Capa no formato padrão: a imagem do autor ou uma capa tipográfica. */
export function WorkCover({ title, kind, cover, color, size = 'md' }: { title: string; kind: string; cover: string | null; color: string | null; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <div className={`wk-cover is-${size}`} style={cover ? { backgroundImage: `url("${encodeURI(cover)}")` } : { background: `linear-gradient(155deg, ${color || '#b45309'}, #1c1917)` }} aria-hidden={!!cover || undefined}>
      {!cover && (
        <>
          <span className="wk-cover-kind">{kindDef(kind).label}</span>
          <span className="wk-cover-title">{title}</span>
          <span className="wk-cover-mark">Insight*</span>
        </>
      )}
    </div>
  );
}
