import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, RefreshCw, Search, Ticket, XCircle } from 'lucide-react';
import Button from '../ui/Button';
import DataTable from '../ui/DataTable';
import Modal from '../ui/Modal';
import api from '../../lib/api';
import { apiErrorMessage } from '../../lib/errors';
import { formatMasterclassDate, unwrapList } from '../../lib/masterclass';
import { confirmDialog, toast } from '../../stores/ui-store';
import type { MasterclassSubscription, User } from '../../lib/types';

const PAGE_SIZE = 20;

const inputCls =
  'w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 border-gray-200 focus:ring-[var(--primary)]/20 focus:border-[var(--primary)]';

const userLabel = (u: User) =>
  [u.firstName, u.lastName].filter(Boolean).join(' ').trim() || u.email || u.phone || `#${u.id}`;

const SOURCE_LABEL: Record<string, { label: string; cls: string }> = {
  PAYMENT: { label: "To'lov", cls: 'bg-blue-50 text-blue-700' },
  ADMIN: { label: 'Admin', cls: 'bg-violet-50 text-violet-700' },
};

/** Masterklass obunalari: ro'yxat, qo'lda berish va bekor qilish. */
export default function SubscriptionsPanel() {
  const [items, setItems] = useState<MasterclassSubscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [onlyActive, setOnlyActive] = useState(false);
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<number | null>(null);
  const loadReq = useRef(0);

  // "Obuna berish" oynasi
  const [grantOpen, setGrantOpen] = useState(false);
  const [users, setUsers] = useState<User[] | null>(null);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [userQuery, setUserQuery] = useState('');
  const [userId, setUserId] = useState(0);
  const [days, setDays] = useState('30');
  const [grantError, setGrantError] = useState<string | null>(null);
  const [granting, setGranting] = useState(false);

  const load = useCallback(async () => {
    const id = ++loadReq.current;
    setLoading(true);
    setLoadError(null);
    try {
      const r = await api.get('/admin/masterclasses/subscriptions');
      if (id !== loadReq.current) return;
      setItems(unwrapList<MasterclassSubscription>(r.data));
    } catch (err) {
      if (id !== loadReq.current) return;
      setLoadError(apiErrorMessage(err, "Obunalarni yuklab bo'lmadi."));
    } finally {
      if (id === loadReq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- birinchi yuklash
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((s) => {
      if (onlyActive && !s.active) return false;
      if (!q) return true;
      return [s.userName, s.phone, s.email, String(s.userId)].some((v) => v?.toLowerCase().includes(q));
    });
  }, [items, search, onlyActive]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const activeCount = useMemo(() => items.filter((s) => s.active).length, [items]);

  const openGrant = () => {
    setUserQuery('');
    setUserId(0);
    setDays('30');
    setGrantError(null);
    setGrantOpen(true);
    if (users === null) {
      setUsersError(null);
      api.get('/admin/users', { params: { role: 'STUDENT' } })
        .then((r) => setUsers(unwrapList<User>(r.data)))
        .catch((err) => {
          setUsers([]);
          setUsersError(apiErrorMessage(err, "Foydalanuvchilarni yuklab bo'lmadi."));
        });
    }
  };

  const userMatches = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    const list = users ?? [];
    const res = q
      ? list.filter((u) =>
          [userLabel(u), u.email, u.phone, String(u.id)].some((v) => v?.toLowerCase().includes(q)),
        )
      : list;
    return res.slice(0, 50);
  }, [users, userQuery]);

  const selectedUser = users?.find((u) => u.id === userId) ?? null;

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    const d = Number(days);
    if (!userId) return setGrantError('Foydalanuvchini tanlang');
    if (!Number.isInteger(d) || d < 1 || d > 3650) return setGrantError("Kunlar soni 1 dan 3650 gacha bo'lsin");
    setGranting(true);
    setGrantError(null);
    try {
      await api.post('/admin/masterclasses/subscriptions', { userId, days: d });
      toast.success('Obuna berildi');
      setGrantOpen(false);
      void load();
    } catch (err) {
      setGrantError(apiErrorMessage(err, "Obuna berib bo'lmadi."));
    } finally {
      setGranting(false);
    }
  };

  const handleCancel = async (s: MasterclassSubscription) => {
    const ok = await confirmDialog({
      title: 'Obuna bekor qilinsinmi?',
      message: `${s.userName || `#${s.userId}`} obunasi hozirdan tugatiladi.`,
      confirmText: 'Bekor qilish',
      cancelText: 'Yopish',
      danger: true,
    });
    if (!ok) return;
    setBusyId(s.id);
    try {
      await api.delete(`/admin/masterclasses/subscriptions/${s.id}`);
      toast.success('Obuna bekor qilindi');
      void load();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Bekor qilib bo'lmadi."));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-gray-500">
          Faol obunalar: <span className="font-semibold text-gray-900">{activeCount}</span> · jami {items.length}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={14} /> Yangilash
          </Button>
          <Button onClick={openGrant}>
            <Plus size={16} /> Obuna berish
          </Button>
        </div>
      </div>

      <DataTable<MasterclassSubscription>
        columns={[
          { key: 'user', label: 'Foydalanuvchi', render: (s) => (
            <div className="min-w-0">
              <p className="truncate font-medium text-gray-900">{s.userName || `#${s.userId}`}</p>
              <p className="truncate text-xs text-gray-500">{s.phone || s.email || '—'}</p>
            </div>
          )},
          { key: 'source', label: 'Manba', render: (s) => {
            const st = SOURCE_LABEL[s.source] ?? { label: s.source, cls: 'bg-gray-100 text-gray-600' };
            return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}>{st.label}</span>;
          }},
          { key: 'period', label: 'Muddat', render: (s) => (
            <span className="whitespace-nowrap text-gray-600">
              {formatMasterclassDate(s.startsAt)} — {formatMasterclassDate(s.expiresAt)}
            </span>
          )},
          { key: 'active', label: 'Holat', render: (s) => (
            s.active ? (
              <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-green-700 ring-1 ring-green-200">Faol</span>
            ) : (
              <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold text-gray-500 ring-1 ring-gray-200">Tugagan</span>
            )
          )},
        ]}
        data={pageRows}
        actions={(s) =>
          s.active ? (
            <Button
              size="sm"
              variant="ghost"
              className="text-red-600 hover:bg-red-50"
              onClick={() => void handleCancel(s)}
              loading={busyId === s.id}
            >
              {busyId !== s.id && <XCircle size={13} />} Bekor qilish
            </Button>
          ) : null
        }
        searchValue={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        searchPlaceholder="Ism, telefon yoki email..."
        headerRight={
          <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-600">
            <input
              type="checkbox"
              checked={onlyActive}
              onChange={(e) => { setOnlyActive(e.target.checked); setPage(1); }}
              className="h-4 w-4 accent-[var(--primary)]"
            />
            Faqat faollar
          </label>
        }
        page={safePage}
        totalPages={totalPages}
        onPageChange={setPage}
        loading={loading}
        error={loadError}
        onRetry={() => void load()}
        emptyTitle="Hali obuna yo'q"
        emptyDescription="Saytdan to'langan yoki admin bergan obunalar shu yerda ko'rinadi."
      />

      <Modal
        open={grantOpen}
        onClose={() => { if (!granting) setGrantOpen(false); }}
        closeDisabled={granting}
        title="Obuna berish"
      >
        <form onSubmit={handleGrant} noValidate className="space-y-4">
          <div>
            <label htmlFor="sub-user-search" className="mb-1 block text-sm font-medium text-gray-700">
              Foydalanuvchi <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                id="sub-user-search"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                className={inputCls + ' pl-9'}
                placeholder="Ism, telefon, email yoki ID"
              />
            </div>
            <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-gray-100">
              {users === null ? (
                <p className="px-3 py-3 text-sm text-gray-400">Yuklanmoqda...</p>
              ) : usersError ? (
                <p className="px-3 py-3 text-sm text-red-600">{usersError}</p>
              ) : userMatches.length === 0 ? (
                <p className="px-3 py-3 text-sm text-gray-400">Topilmadi</p>
              ) : (
                <ul role="listbox" aria-label="Foydalanuvchilar">
                  {userMatches.map((u) => (
                    <li key={u.id}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={u.id === userId}
                        onClick={() => { setUserId(u.id); setGrantError(null); }}
                        className={`flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm transition-colors ${
                          u.id === userId ? 'bg-[var(--primary-light)] text-[var(--primary)]' : 'hover:bg-gray-50'
                        }`}
                      >
                        <span className="truncate font-medium">{userLabel(u)}</span>
                        <span className="shrink-0 text-xs text-gray-400">{u.phone || u.email || `#${u.id}`}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {selectedUser && (
              <p className="mt-2 text-xs text-gray-600">
                Tanlandi: <span className="font-semibold">{userLabel(selectedUser)}</span>
              </p>
            )}
          </div>

          <div>
            <label htmlFor="sub-days" className="mb-1 block text-sm font-medium text-gray-700">Kunlar soni</label>
            <input
              id="sub-days"
              type="number"
              min={1}
              max={3650}
              value={days}
              onChange={(e) => { setDays(e.target.value); setGrantError(null); }}
              className={inputCls}
            />
            <p className="mt-1 text-xs text-gray-500">Faol obuna bo'lsa, muddat uning oxiridan boshlab uzaytiriladi.</p>
          </div>

          {grantError && <p className="text-sm text-red-600">{grantError}</p>}

          <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
            <Button variant="secondary" onClick={() => setGrantOpen(false)} disabled={granting}>Bekor qilish</Button>
            <Button type="submit" loading={granting}>
              {!granting && <Ticket size={14} />} Obuna berish
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
