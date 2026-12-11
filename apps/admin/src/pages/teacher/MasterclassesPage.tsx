import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Link as LinkIcon, Presentation, RefreshCw } from 'lucide-react';
import Button from '../../components/ui/Button';
import PageHeader from '../../components/ui/PageHeader';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/States';
import { MasterclassCard } from '../../components/masterclass/MasterclassShared';
import {
  MASTERCLASS_FILTERS,
  MASTERCLASS_REFRESH_MS,
  joinMasterclass,
  recordingHref,
  unwrapList,
  type MasterclassFilter,
} from '../../lib/masterclass';
import api from '../../lib/api';
import { apiErrorMessage } from '../../lib/errors';
import type { Masterclass } from '../../lib/types';

export default function TeacherMasterclassesPage() {
  const [items, setItems] = useState<Masterclass[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<MasterclassFilter>('all');
  const [joiningId, setJoiningId] = useState<number | null>(null);
  const loadReq = useRef(0);

  const load = useCallback(async (silent = false) => {
    const id = ++loadReq.current;
    if (!silent) {
      setLoading(true);
      setLoadError(null);
    }
    try {
      const r = await api.get('/teacher/masterclasses');
      if (id !== loadReq.current) return;
      setItems(unwrapList<Masterclass>(r.data));
      setLoadError(null);
    } catch (err) {
      if (id !== loadReq.current) return;
      if (!silent) setLoadError(apiErrorMessage(err, "Masterklasslarni yuklab bo'lmadi."));
    } finally {
      if (id === loadReq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- birinchi yuklash
    void load();
    const t = window.setInterval(() => {
      if (!document.hidden) void load(true);
    }, MASTERCLASS_REFRESH_MS);
    return () => window.clearInterval(t);
  }, [load]);

  const counts = useMemo(() => {
    const c: Record<MasterclassFilter, number> = { all: items.length, LIVE: 0, SCHEDULED: 0, ENDED: 0 };
    for (const m of items) if (m.status in c) c[m.status as MasterclassFilter] += 1;
    return c;
  }, [items]);

  const visible = useMemo(
    () => (filter === 'all' ? items : items.filter((m) => m.status === filter)),
    [items, filter],
  );

  const handleJoin = async (mc: Masterclass) => {
    setJoiningId(mc.id);
    try {
      await joinMasterclass(mc.id);
    } finally {
      setJoiningId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Masterklasslarim"
        description="Sizga biriktirilgan masterklasslar. Efir boshlanganda «Kirish» tugmasi ochiladi."
        actions={
          <Button variant="secondary" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={14} /> Yangilash
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Holat bo'yicha">
        {MASTERCLASS_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            role="tab"
            aria-selected={filter === f.key}
            onClick={() => setFilter(f.key)}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
              filter === f.key
                ? 'bg-[var(--primary)] text-white'
                : 'border border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            {f.label}
            <span className={`rounded-full px-1.5 text-xs ${filter === f.key ? 'bg-white/20' : 'bg-gray-100 text-gray-500'}`}>
              {counts[f.key]}
            </span>
          </button>
        ))}
      </div>

      {loading && items.length === 0 ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-gray-200 bg-white p-5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-4 h-5 w-48" />
              <Skeleton className="mt-3 h-4 w-32" />
            </div>
          ))}
        </div>
      ) : loadError && items.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white">
          <ErrorState message={loadError} onRetry={() => void load()} />
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white">
          <EmptyState
            icon={Presentation}
            title={filter === 'all' ? "Sizga hali masterklass biriktirilmagan" : "Bu holatda masterklass yo'q"}
            description={filter === 'all' ? 'Administrator masterklass belgilaganda shu yerda ko\'rinadi.' : undefined}
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((mc) => {
            const actions =
              mc.status === 'LIVE' ? (
                <Button size="sm" onClick={() => void handleJoin(mc)} loading={joiningId === mc.id}>
                  {joiningId !== mc.id && <ExternalLink size={13} />} Kirish
                </Button>
              ) : mc.status === 'ENDED' && mc.recordingUrl ? (
                <a
                  href={recordingHref(mc.recordingUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--primary)] hover:bg-[var(--primary-light)]"
                >
                  <LinkIcon size={13} /> Yozuvni ochish
                </a>
              ) : null;
            return (
              <MasterclassCard key={mc.id} mc={mc} showCounts={false}>
                {actions}
              </MasterclassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
