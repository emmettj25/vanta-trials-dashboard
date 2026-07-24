import { useState, useEffect, useCallback } from 'react';
import Head from 'next/head';

const VANTA_PURPLE = '#6B4FBB';
const VANTA_LIGHT = '#F4F2FB';

function passColor(pct) {
  if (pct === null || pct === undefined) return '#888';
  if (pct >= 80) return '#1D9E75';
  if (pct >= 60) return '#BA7517';
  return '#E24B4A';
}

function fmtDate(d) {
  if (!d) return null;
  const dt = new Date(d + 'T00:00:00');
  const today = new Date(); today.setHours(0,0,0,0);
  dt.setHours(0,0,0,0);
  const diff = Math.round((dt - today) / 86400000);
  const label = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: '2-digit' });
  return { label, diff };
}

function fmtConn(raw) {
  if (!raw) return null;
  return raw.split(';').map(s => s.trim()).filter(Boolean).map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(', ');
}

function StatCard({ label, value }) {
  return (
    <div style={{ background: VANTA_LIGHT, borderRadius: 10, padding: '14px 18px', minWidth: 0 }}>
      <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 26, fontWeight: 600, color: '#1a1a1a' }}>{value}</div>
    </div>
  );
}

function PassBar({ pct }) {
  if (pct === null || pct === undefined) return <span style={{ color: '#bbb', fontStyle: 'italic' }}>—</span>;
  const rounded = Math.round(pct);
  const color = passColor(pct);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
      <div style={{ flex: 1, height: 6, background: '#e8e8e8', borderRadius: 3, minWidth: 40 }}>
        <div style={{ width: `${rounded}%`, height: 6, borderRadius: 3, background: color }} />
      </div>
      <span style={{ fontSize: 12, fontWeight: 600, color, minWidth: 34 }}>{rounded}%</span>
    </div>
  );
}

function TrialDate({ dateStr }) {
  if (!dateStr) return <span style={{ color: '#bbb', fontStyle: 'italic' }}>—</span>;
  const info = fmtDate(dateStr);
  if (!info) return <span style={{ color: '#bbb' }}>—</span>;
  const color = info.diff < 0 ? '#E24B4A' : info.diff <= 7 ? '#BA7517' : '#444';
  const weight = info.diff <= 7 ? 600 : 400;
  return <span style={{ fontSize: 12, color, fontWeight: weight }}>{info.label}{info.diff >= 0 && info.diff <= 7 ? ` (${info.diff}d)` : ''}</span>;
}

function Null() { return <span style={{ color: '#ccc', fontStyle: 'italic' }}>—</span>; }

const COLS = [
  { key: 'company', label: 'Company', width: '15%' },
  { key: 'ae', label: 'AE', width: '12%' },
  { key: 'trial_end', label: 'Trial end', width: '9%' },
  { key: 'pass_pct', label: 'Pass rate', width: '14%' },
  { key: 'connections', label: 'Conn.', width: '6%' },
  { key: 'conn_list', label: 'Connections', width: '17%', noSort: true },
  { key: 'admins', label: 'Admins', width: '7%' },
  { key: 'vendors', label: 'Vendors', width: '7%' },
  { key: 'policies', label: 'Policies', width: '7%' },
  { key: 'users', label: 'Users', width: '6%' },
];

export default function Dashboard() {
  const [rows, setRows] = useState([]);
  const [aeList, setAeList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [aeFilter, setAeFilter] = useState('');
  const [sortKey, setSortKey] = useState('trial_end');
  const [sortAsc, setSortAsc] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/trials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aeFilter: '' })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load');
      setRows(data.rows || []);
      setAeList(data.ae_list || []);
      setLastUpdated(new Date());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const filtered = rows
    .filter(r => {
      if (aeFilter && r.ae !== aeFilter) return false;
      if (search && !r.company?.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    })
    .sort((a, b) => {
      let av = a[sortKey], bv = b[sortKey];
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === 'string') return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      return sortAsc ? av - bv : bv - av;
    });

  const avg = (key) => {
    const vals = filtered.filter(r => r[key] !== null && r[key] !== undefined).map(r => r[key]);
    return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };

  const handleSort = (key) => {
    if (sortKey === key) setSortAsc(a => !a);
    else { setSortKey(key); setSortAsc(true); }
  };

  return (
    <>
      <Head>
        <title>Vanta Trials Dashboard</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap" rel="stylesheet" />
      </Head>

      <div style={{ fontFamily: "'Inter', sans-serif", background: '#f9f9f9', minHeight: '100vh', padding: '28px 32px' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 36, height: 36, borderRadius: 9, background: VANTA_PURPLE, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M9 2L15 14H3L9 2Z" fill="white" fillOpacity="0.9"/></svg>
            </div>
            <div>
              <h1 style={{ fontSize: 20, fontWeight: 600, color: '#111', margin: 0 }}>Vanta Trials Dashboard</h1>
              <div style={{ fontSize: 12, color: '#888', marginTop: 2 }}>
                {loading ? 'Loading...' : error ? 'Error loading data' : lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · ${filtered.length} trial${filtered.length !== 1 ? 's' : ''}` : ''}
              </div>
            </div>
          </div>

          {/* Controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div style={{ position: 'relative' }}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', opacity: 0.4 }}>
                <circle cx="6" cy="6" r="4.5" stroke="#333" strokeWidth="1.5"/><path d="M10 10L13 13" stroke="#333" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
              <input
                type="text"
                placeholder="Search company..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                style={{ paddingLeft: 30, paddingRight: 10, height: 34, fontSize: 13, border: '1px solid #ddd', borderRadius: 8, background: '#fff', outline: 'none', width: 180 }}
              />
            </div>
            <select
              value={aeFilter}
              onChange={e => setAeFilter(e.target.value)}
              style={{ height: 34, fontSize: 13, border: '1px solid #ddd', borderRadius: 8, background: '#fff', padding: '0 10px', outline: 'none', color: aeFilter ? '#111' : '#888' }}
            >
              <option value="">All AEs</option>
              {aeList.map(ae => <option key={ae} value={ae}>{ae}</option>)}
            </select>
            <button
              onClick={loadData}
              disabled={loading}
              style={{ height: 34, padding: '0 14px', fontSize: 13, border: '1px solid #ddd', borderRadius: 8, background: '#fff', cursor: loading ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', gap: 6, color: '#444', opacity: loading ? 0.5 : 1 }}
            >
              <svg width="13" height="13" viewBox="0 0 13 13" fill="none" style={{ transform: loading ? 'rotate(45deg)' : 'none', transition: 'transform 0.3s' }}>
                <path d="M11.5 6.5A5 5 0 1 1 6.5 1.5" stroke="#555" strokeWidth="1.5" strokeLinecap="round"/>
                <path d="M9 1l2.5 2.5L9 6" stroke="#555" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
              Refresh
            </button>
          </div>
        </div>

        {/* Stats row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12, marginBottom: 24 }}>
          <StatCard label="Active trials" value={loading ? '—' : filtered.length} />
          <StatCard label="Avg pass rate" value={loading ? '—' : avg('pass_pct') !== null ? Math.round(avg('pass_pct')) + '%' : '—'} />
          <StatCard label="Avg connections" value={loading ? '—' : avg('connections') !== null ? avg('connections').toFixed(1) : '—'} />
          <StatCard label="Avg vendors" value={loading ? '—' : avg('vendors') !== null ? avg('vendors').toFixed(1) : '—'} />
          <StatCard label="Avg policies" value={loading ? '—' : avg('policies') !== null ? avg('policies').toFixed(1) : '—'} />
        </div>

        {/* Table */}
        <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #e8e8e8', overflow: 'hidden' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '60px 20px', color: '#888' }}>
              <div style={{ width: 28, height: 28, border: '2.5px solid #e0e0e0', borderTopColor: VANTA_PURPLE, borderRadius: '50%', margin: '0 auto 12px', animation: 'spin 0.8s linear infinite' }} />
              <div style={{ fontSize: 14 }}>Querying Salesforce...</div>
              <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            </div>
          ) : error ? (
            <div style={{ textAlign: 'center', padding: '48px 20px', color: '#E24B4A' }}>
              <div style={{ fontSize: 14, marginBottom: 12 }}>⚠ {error}</div>
              <button onClick={loadData} style={{ fontSize: 13, padding: '8px 18px', borderRadius: 8, border: '1px solid #ddd', background: '#fff', cursor: 'pointer' }}>Try again</button>
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '48px 20px', color: '#aaa', fontSize: 14 }}>No trial accounts found</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #f0f0f0' }}>
                    {COLS.map(col => (
                      <th
                        key={col.key}
                        onClick={() => !col.noSort && handleSort(col.key)}
                        style={{
                          padding: '11px 14px', textAlign: 'left', fontWeight: 500, fontSize: 12,
                          color: sortKey === col.key ? VANTA_PURPLE : '#888',
                          background: '#fafafa', cursor: col.noSort ? 'default' : 'pointer',
                          width: col.width, whiteSpace: 'nowrap', userSelect: 'none'
                        }}
                      >
                        {col.label}
                        {!col.noSort && sortKey === col.key && (
                          <span style={{ marginLeft: 4 }}>{sortAsc ? '↑' : '↓'}</span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid #f5f5f5' }}
                      onMouseEnter={e => e.currentTarget.style.background = '#fafbff'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    >
                      <td style={{ padding: '11px 14px', fontWeight: 500, color: '#111', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 0, width: '15%' }} title={r.company}>{r.company}</td>
                      <td style={{ padding: '11px 14px', width: '12%' }}>
                        <span style={{ background: VANTA_LIGHT, color: VANTA_PURPLE, fontSize: 11, padding: '3px 8px', borderRadius: 6, fontWeight: 500, whiteSpace: 'nowrap', display: 'inline-block', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.ae || '—'}</span>
                      </td>
                      <td style={{ padding: '11px 14px', width: '9%' }}><TrialDate dateStr={r.trial_end} /></td>
                      <td style={{ padding: '11px 14px', width: '14%' }}><PassBar pct={r.pass_pct} /></td>
                      <td style={{ padding: '11px 14px', textAlign: 'center', width: '6%', color: '#444' }}>{r.connections !== null && r.connections !== undefined ? r.connections : <Null />}</td>
                      <td style={{ padding: '11px 14px', width: '17%', color: '#666', fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 0 }} title={fmtConn(r.conn_list) || ''}>{fmtConn(r.conn_list) || <Null />}</td>
                      <td style={{ padding: '11px 14px', textAlign: 'center', width: '7%', color: '#444' }}>{r.admins !== null && r.admins !== undefined ? r.admins : <Null />}</td>
                      <td style={{ padding: '11px 14px', textAlign: 'center', width: '7%', color: '#444' }}>{r.vendors !== null && r.vendors !== undefined ? r.vendors : <Null />}</td>
                      <td style={{ padding: '11px 14px', textAlign: 'center', width: '7%', color: '#444' }}>{r.policies !== null && r.policies !== undefined ? r.policies : <Null />}</td>
                      <td style={{ padding: '11px 14px', textAlign: 'center', width: '6%', color: '#444' }}>{r.users !== null && r.users !== undefined ? r.users : <Null />}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div style={{ marginTop: 16, fontSize: 12, color: '#bbb', textAlign: 'right' }}>
          Vanta Early Stage SE · Live Salesforce data
        </div>
      </div>
    </>
  );
}
