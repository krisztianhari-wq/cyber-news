import { useEffect, useMemo, useState } from "react";
import MiniSearch from "minisearch";
import { Logo } from "./Logo";
import { BRAND, SITE_NAME } from "./brand";
import { ViewCounter } from "./ViewCounter";
import { useTheme } from "./theme";
import { CATEGORIES, categoryName } from "./categories";
import type { DayFile, IndexFile, NewsItem, Radar, RadarSignal } from "./types";

const BASE = import.meta.env.BASE_URL;
const fmtLong = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const fmtTime = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const isHttp = (u: string) => /^https?:\/\//i.test(u);

const SearchIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
  </svg>
);

export function App() {
  const [index, setIndex] = useState<IndexFile | null>(null);
  const [day, setDay] = useState<DayFile | null>(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const [error, setError] = useState<string | null>(null);
  const { toggle: toggleTheme } = useTheme();

  useEffect(() => {
    fetch(`${BASE}data/index.json`, { cache: "no-cache" })
      .then((r) => { if (!r.ok) throw new Error(`index ${r.status}`); return r.json() as Promise<IndexFile>; })
      .then((ix) => {
        setIndex(ix);
        // ?d=YYYY-MM-DD → az adott napi kiadás (megosztható link); egyébként a legfrissebb
        const want = new URLSearchParams(location.search).get("d");
        const d = ix.days.find((x) => x.date === want) ?? ix.days[0];
        if (d) setSelectedDate(d.date);
      })
      .catch((e) => setError(String(e)));
  }, []);

  useEffect(() => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate)) return;
    if (index && selectedDate !== index.days[0]?.date) history.replaceState(null, "", `?d=${selectedDate}`);
    else if (location.search.includes("d=")) history.replaceState(null, "", location.pathname);
    setDay(null);
    fetch(`${BASE}data/days/${selectedDate}.json`, { cache: "no-cache" })
      .then((r) => { if (!r.ok) throw new Error(`day ${r.status}`); return r.json() as Promise<DayFile>; })
      .then(setDay)
      .catch((e) => setError(String(e)));
  }, [selectedDate]);

  const search = useMemo(() => {
    if (!index) return null;
    const ms = new MiniSearch<NewsItem>({
      fields: ["title", "originalTitle", "summary", "source", "tags"],
      storeFields: ["id"],
      searchOptions: { boost: { title: 3, tags: 2 }, fuzzy: 0.15, prefix: true, combineWith: "AND" },
      extractField: (doc, f) => (f === "tags" ? doc.tags.join(" ") : ((doc as never as Record<string, string | undefined>)[f] ?? "")),
    });
    ms.addAll(index.items.map((it) => ({ ...it, id: `${it.date}/${it.id}` })));
    return ms;
  }, [index]);

  const searching = query.trim().length >= 2;
  const searchResults = useMemo<NewsItem[]>(() => {
    if (!searching || !search || !index) return [];
    const byKey = new Map(index.items.map((it) => [`${it.date}/${it.id}`, it]));
    return search.search(query.trim()).map((r) => byKey.get(String(r.id))!).filter(Boolean).slice(0, 200);
  }, [searching, search, query, index]);

  const shown: NewsItem[] = searching ? searchResults : day?.items ?? [];
  const filtered = cat === "all" ? shown : shown.filter((it) => it.category === cat);
  const counts = useMemo(() => Object.fromEntries(CATEGORIES.map((c) => [c.id, shown.filter((i) => i.category === c.id).length])), [shown]);
  const top = !searching && cat === "all" ? shown.filter((it) => it.relevance >= 5).slice(0, 3) : [];
  const sourcesOk = day ? day.feeds.filter((f) => f.ok).length : 0;

  return (
    <>
      <header className="topbar">
        <div className="wrap">
          <div className="brand">
            <Logo fill="currentColor" height={20} />
            <span className="brand-sep" />
            <span className="brand-name">{BRAND === "yettel" ? "Cyber Digest" : "Cyber"} <span>· daily security briefing</span></span>
          </div>
          {BRAND === "sadrobot" && (
            <nav className="topnav" aria-label="sadrobot">
              <a href="https://sadrobot.eu/">sadrobot.eu</a>
              <a href="https://sadrobot.eu/security/en/">Security</a>
              <a href="https://sadrobot.eu/#news">Daily news</a>
            </nav>
          )}
          <div className="topbar-right">
            <ViewCounter />
            <select className="select" value={selectedDate} onChange={(e) => { setSelectedDate(e.target.value); setQuery(""); }} aria-label="Choose edition" disabled={!index}>
              {index?.days.map((d) => <option key={d.date} value={d.date}>{fmtDate(d.date)}</option>)}
            </select>
            {BRAND === "yettel" && <span className="classification">Open</span>}
            {BRAND === "sadrobot" && (
              <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label="Light / dark mode" title="Light / dark mode">
                <span className="tt-sun" aria-hidden="true">☀</span><span className="tt-moon" aria-hidden="true">☾</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <section className="hero">
        <div className="wrap">
          <div className="hero-row">
            <div>
              <p className="kicker">{searching ? "Archive search" : "Daily edition"}</p>
              <h1>{searching ? `“${query.trim()}”` : day ? fmtLong(day.date) : "Loading…"}</h1>
            </div>
            <p className="lead">
              {searching
                ? `${searchResults.length} matching stor${searchResults.length === 1 ? "y" : "ies"} across ${index?.days.length ?? 0} editions.`
                : "AI security, global incidents, vulnerabilities, EU policy and the European threat landscape. Summarised every morning for security professionals."}
            </p>
          </div>
          <label className="search">
            <SearchIcon />
            <input type="search" placeholder="Search the archive: ransomware, NIS2, CVE…" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={120} aria-label="Search archive" />
            {query && <button type="button" className="clear" onClick={() => setQuery("")} aria-label="Clear search">×</button>}
          </label>
          {!searching && day && (
            <div className="hero-stats">
              <span><b>{day.itemCount}</b>stories</span>
              <span><b>{sourcesOk}</b>sources</span>
              <span><b>{index?.days.length ?? 1}</b>editions archived</span>
              <span><b>{fmtTime(day.generatedAt).split(", ")[1]}</b>generated</span>
            </div>
          )}
        </div>
      </section>

      <nav className="catnav" aria-label="Categories">
        <div className="wrap">
          <button className="chip" aria-pressed={cat === "all"} onClick={() => setCat("all")}>All<span className="n">{shown.length}</span></button>
          {CATEGORIES.map((c) => (
            <button key={c.id} className="chip" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.short}<span className="n">{counts[c.id]}</span></button>
          ))}
        </div>
      </nav>

      <main className="wrap">
        {error && <p className="status">Could not load data: {error}</p>}

        {top.length > 0 && (
          <section className="top" aria-label="Top stories">
            <h2>Top stories</h2>
            <div className="topgrid">
              {top.map((it) => (
                <a key={it.id} className="topcard" data-cat={it.category} href={isHttp(it.url) ? it.url : undefined} target="_blank" rel="noopener noreferrer nofollow">
                  <span className="src">{it.source} · {categoryName(it.category)}</span>
                  <h3>{it.title}</h3>
                  <p>{it.summary}</p>
                </a>
              ))}
            </div>
          </section>
        )}

        {!searching && cat === "all" && day?.radar && day.radar.items.length > 0 && <ExploitRadar radar={day.radar} />}

        {filtered.length === 0 && (index || error) && <p className="empty">{searching ? "No matches." : "No stories in this category today."}</p>}

        {(cat === "all" ? CATEGORIES : CATEGORIES.filter((c) => c.id === cat)).map((c) => {
          const items = filtered.filter((it) => it.category === c.id);
          if (!items.length) return null;
          return (
            <section className="section" key={c.id} id={c.id}>
              <div className="section-inner">
                <aside className="section-side">
                  <h2>{c.short}</h2>
                  <p className="title">{c.name}</p>
                  <span className="count">{items.length} {items.length === 1 ? "story" : "stories"}</span>
                </aside>
                <div className="list">
                  {items.map((it) => <Story key={`${it.date ?? ""}${it.id}`} item={it} showDate={searching} />)}
                </div>
              </div>
            </section>
          );
        })}
      </main>

      <footer>
        <div className="wrap">
          <span>Automated digest of public sources · summaries are AI-generated, always verify with the linked article.</span>
          <span>{SITE_NAME}</span>
          {BRAND === "sadrobot" && <span className="foot-links"><a href="https://sadrobot.eu/">sadrobot.eu</a><a href="https://sadrobot.eu/security/en/">Security log</a></span>}
          {!searching && day && (
            <details>
              <summary>Sources for this edition · {sourcesOk}/{day.feeds.length} reachable</summary>
              <ul className="feedlist">
                {day.feeds.map((f) => <li key={f.name} className={f.ok ? "" : "bad"}>{f.name}{f.ok ? ` · ${f.items}` : ` · ${f.error}`}</li>)}
              </ul>
            </details>
          )}
        </div>
        <div className="limebar" />
      </footer>
    </>
  );
}

// sadrobot-arculatban a hírben említett CVE-k a Sebezhetőség-naplóra linkelnek (a Yettel-buildben nem)
const cvesOf = (item: NewsItem) =>
  BRAND === "sadrobot" ? [...new Set(`${item.title} ${item.originalTitle ?? ""} ${item.summary}`.toUpperCase().match(/CVE-\d{4}-\d{4,7}/g) ?? [])].slice(0, 4) : [];

function Story({ item, showDate }: { item: NewsItem; showDate: boolean }) {
  const safe = isHttp(item.url);
  return (
    <article className="story" data-cat={item.category}>
      <h3 title={item.originalTitle ? `Original: ${item.originalTitle}` : undefined}>{safe ? <a href={item.url} target="_blank" rel="noopener noreferrer nofollow">{item.title}</a> : item.title}</h3>
      <p>{item.summary}</p>
      <div className="meta">
        <span className="src">{item.source}</span>
        <span>{showDate && item.date ? fmtDate(item.date) : fmtTime(item.published)}</span>
        <span className="rel" title={`Relevance ${item.relevance}/5`} aria-label={`Relevance ${item.relevance} of 5`}>
          {[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= item.relevance ? "on" : ""} />)}
        </span>
        {item.originalTitle && <span className="tag" title={item.originalTitle}>translated</span>}
        {item.tags.map((t) => <span className="tag" key={t}>{t}</span>)}
        {showDate && <span className="tag">{categoryName(item.category)}</span>}
        {cvesOf(item).map((c) => <a className="tag cve" key={c} href={`https://sadrobot.eu/vuln/?q=${c}&all=1`} title="sadrobot Sebezhetőség-napló / Vulnerability Log">{c}</a>)}
      </div>
    </article>
  );
}

const SIGNAL_LABEL: Record<RadarSignal, { label: string; title: string }> = {
  kev: { label: "CISA KEV", title: "Added to the CISA Known Exploited Vulnerabilities catalog" },
  euvd: { label: "EUVD exploited", title: "Listed as exploited by ENISA (EU Vulnerability Database)" },
  itw: { label: "KEV", title: "Listed in a known-exploited catalog (CISA, EUVD or VulnCheck KEV), per Ethiack Zero" },
  zero: { label: "Proven exploit", title: "Ethiack Zero produced a working proof of exploit" },
};

function ExploitRadar({ radar }: { radar: Radar }) {
  const credit = radar.sources.filter((s) => s.ok);
  return (
    <section className="radar" aria-label="Exploit radar">
      <h2>Exploit radar</h2>
      <p className="radar-lead">Newly exploited in the wild or with a proven working exploit since {fmtDate(radar.since)}. EPSS = probability of exploitation in the next 30 days.</p>
      <ul className="radar-list">
        {radar.items.map((it) => (
          <li key={it.cve} className={it.signals.some((s) => s !== "zero") ? "itw" : ""}>
            <div className="radar-head">
              <a className="cve" href={it.links.cve} target="_blank" rel="noopener noreferrer nofollow">{it.cve}</a>
              {it.signals.map((s) => <span key={s} className={`sig sig-${s}`} title={SIGNAL_LABEL[s].title}>{SIGNAL_LABEL[s].label}</span>)}
              {it.ransomware && <span className="sig sig-kev" title="CISA: known use in ransomware campaigns">Ransomware</span>}
              {typeof it.cvss === "number" && <span className="num" title="CVSS base score">CVSS {it.cvss.toFixed(1)}</span>}
              {typeof it.epss === "number" && <span className="num" title={`EPSS percentile ${Math.round((it.epssPct ?? 0) * 100)}`}>EPSS {(it.epss * 100).toFixed(it.epss < 0.1 ? 1 : 0)}%</span>}
            </div>
            <h3>{it.title}</h3>
            {it.summary && <p>{it.summary}</p>}
            {it.mitigation && <p className="fix"><b>Mitigation:</b> {it.mitigation}</p>}
            <div className="meta">
              {it.links.euvd && <a href={it.links.euvd} target="_blank" rel="noopener noreferrer nofollow">EUVD</a>}
              {it.links.zero && <a href={it.links.zero} target="_blank" rel="noopener noreferrer nofollow">Ethiack Zero</a>}
            </div>
          </li>
        ))}
      </ul>
      {radar.total > radar.items.length && <p className="radar-more">+{radar.total - radar.items.length} more signals not shown.</p>}
      <p className="radar-credit">
        Data: {credit.map((s, i) => <span key={s.key}>{i > 0 && " · "}<a href={s.url} target="_blank" rel="noopener noreferrer nofollow">{s.name}</a> ({s.license})</span>)}
      </p>
    </section>
  );
}
