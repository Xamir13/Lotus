"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { deleteAsset, getAsset, saveAsset } from "@/lib/storage";

type Message = { role: "user" | "assistant"; content: string };
type PlanTab = "sleep" | "food" | "exercise";
type MemoryPhoto = { id: string; name: string; type: string; createdAt: number };
type PlanEntries = {
  sleep: { bedtime: string; wakeup: string };
  food: { note: string };
  exercise: { activity: string; minutes: string };
};
const emptyPlanEntries: PlanEntries = {
  sleep: { bedtime: "", wakeup: "" },
  food: { note: "" },
  exercise: { activity: "", minutes: "" },
};
const assistantIntro = "سلام من دستیار مخصوص تو زهراجون💖!\nمیخای درد و دل کنی یا چیز جدید میخای بدونی؟";
type Section = "home" | "memories" | "plans" | "assistant" | "finance" | "plants" | "library" | "podcast" | "english" | "nudge";
const sections: { id: Section; title: string; icon: string; description: string }[] = [
  { id: "home", title: "خانه", icon: "⌂", description: "نمای کلی روزت" },
  { id: "memories", title: "خاطرات", icon: "♡", description: "عکس‌ها و لحظه‌های دوست‌داشتنی" },
  { id: "plans", title: "برنامه‌ها", icon: "☼", description: "روتین‌های کوچک و روزانه" },
  { id: "assistant", title: "دستیار من", icon: "✧", description: "گفت‌وگو با همراه هوشمند Lotus" },
  { id: "finance", title: "امور مالی", icon: "◈", description: "ثبت درآمد و هزینه‌ها" },
  { id: "plants", title: "گل و گیاه", icon: "❀", description: "مراقبت از سبزی زندگی" },
  { id: "library", title: "کتابخانه", icon: "▤", description: "کتاب‌ها و نوشته‌های دلخواه" },
  { id: "podcast", title: "پادکست", icon: "♫", description: "شنیدن و آرام‌شدن" },
  { id: "english", title: "انگلیسی", icon: "A", description: "یادگیری قدم‌به‌قدم" },
  { id: "nudge", title: "تلنگرگاه", icon: "✧", description: "چند دقیقه برای خودت" },
];

const greeting = () => {
  const hour = new Date().getHours();
  return hour < 11 ? "صبح بخیر" : hour < 17 ? "روزت به‌خیر" : "عصر آرامی داشته باشی";
};

export default function HomePage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [section, setSection] = useState<Section>("home");
  const [moreOpen, setMoreOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [tasks, setTasks] = useState<string[]>(["چند دقیقه کشش و حرکت ملایم", "آب کافی در طول روز", "کمی مطالعه یا موسیقی"]);
  const [done, setDone] = useState<string[]>([]);
  const [taskDraft, setTaskDraft] = useState("");
  const [transactions, setTransactions] = useState<{ title: string; amount: number; kind: "in" | "out" }[]>([]);
  const [transactionTitle, setTransactionTitle] = useState("");
  const [transactionAmount, setTransactionAmount] = useState("");
  const [transactionKind, setTransactionKind] = useState<"in" | "out">("out");
  const [memoryCount, setMemoryCount] = useState(0);
  const [booting, setBooting] = useState(true);
  const [planTab, setPlanTab] = useState<PlanTab>("sleep");
  const [planEntries, setPlanEntries] = useState<PlanEntries>(emptyPlanEntries);
  const [planSaved, setPlanSaved] = useState(false);
  const [memoryPhotos, setMemoryPhotos] = useState<MemoryPhoto[]>([]);
  const [memoryPhotoUrls, setMemoryPhotoUrls] = useState<Record<string, string>>({});
  const [memoryLoading, setMemoryLoading] = useState(true);
  const [memoryError, setMemoryError] = useState("");

  useEffect(() => {
    let alive = true;
    const startedAt = Date.now();
    const authTask = fetch("/api/auth")
      .then(async (response) => {
        const data = await response.json();
        if (!alive) return;
        setConfigured(data.configured !== false);
        setAuthenticated(Boolean(data.authenticated));
      })
      .catch(() => {
        if (alive) setConfigured(false);
      });

    try {
      const saved = localStorage.getItem("lotus-chat-v1");
      if (saved) setMessages(JSON.parse(saved));
      const savedTasks = localStorage.getItem("lotus-tasks-v1");
      if (savedTasks) setTasks(JSON.parse(savedTasks));
      const savedDone = localStorage.getItem("lotus-done-v1");
      if (savedDone) setDone(JSON.parse(savedDone));
      const savedTransactions = localStorage.getItem("lotus-transactions-v1");
      if (savedTransactions) setTransactions(JSON.parse(savedTransactions));
      const savedPlanEntries = localStorage.getItem("lotus-plans-v1");
      if (savedPlanEntries) setPlanEntries({ ...emptyPlanEntries, ...JSON.parse(savedPlanEntries) });
      const savedPhotos = localStorage.getItem("lotus-memory-photos-v1");
      const parsedPhotos = savedPhotos ? JSON.parse(savedPhotos) : [];
      if (Array.isArray(parsedPhotos) && parsedPhotos.length) {
        void Promise.all(parsedPhotos.map(async (photo: MemoryPhoto) => {
          try {
            const blob = await getAsset(photo.id);
            return blob ? { photo, url: URL.createObjectURL(blob) } : null;
          } catch {
            return null;
          }
        })).then((entries) => {
          if (!alive) {
            entries.forEach((entry) => { if (entry?.url) URL.revokeObjectURL(entry.url); });
            return;
          }
          const validEntries = entries.filter((entry): entry is { photo: MemoryPhoto; url: string } => Boolean(entry));
          const nextPhotos = validEntries.map((entry) => entry.photo);
          const nextUrls = Object.fromEntries(validEntries.map((entry) => [entry.photo.id, entry.url]));
          setMemoryPhotos(nextPhotos);
          setMemoryPhotoUrls(nextUrls);
          setMemoryCount(nextPhotos.length);
          setMemoryLoading(false);
          try { localStorage.setItem("lotus-memory-photos-v1", JSON.stringify(nextPhotos)); } catch {}
        });
      } else {
        const legacyCount = localStorage.getItem("lotus-memory-count-v1");
        if (legacyCount) setMemoryCount(Number(legacyCount));
        setMemoryLoading(false);
      }
    } catch {
      setMemoryLoading(false);
    }

    authTask.finally(() => {
      const remaining = Math.max(0, 720 - (Date.now() - startedAt));
      window.setTimeout(() => { if (alive) setBooting(false); }, remaining);
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => { try { localStorage.setItem("lotus-chat-v1", JSON.stringify(messages)); } catch {} }, [messages]);
  useEffect(() => { try { localStorage.setItem("lotus-tasks-v1", JSON.stringify(tasks)); } catch {} }, [tasks]);
  useEffect(() => { try { localStorage.setItem("lotus-done-v1", JSON.stringify(done)); } catch {} }, [done]);
  useEffect(() => { try { localStorage.setItem("lotus-transactions-v1", JSON.stringify(transactions)); } catch {} }, [transactions]);
  useEffect(() => { try { localStorage.setItem("lotus-memory-count-v1", String(memoryCount)); } catch {} }, [memoryCount]);

  const balance = useMemo(() => transactions.reduce((sum, item) => sum + (item.kind === "in" ? item.amount : -item.amount), 0), [transactions]);
  const deckPhotos = Array.from({ length: 3 }, (_, index) => memoryPhotos[index] ?? null);

  function openSection(next: Section) {
    setSection(next);
    setMoreOpen(false);
    if (next === "assistant") {
      try {
        if (localStorage.getItem("lotus-assistant-intro-shown-v1") !== "1") {
          setMessages((current) => current.some((message) => message.content === assistantIntro)
            ? current
            : [...current, { role: "assistant", content: assistantIntro }]);
          localStorage.setItem("lotus-assistant-intro-shown-v1", "1");
        }
      } catch {}
    }
  }

  function savePlanEntries(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      localStorage.setItem("lotus-plans-v1", JSON.stringify(planEntries));
      setPlanSaved(true);
      window.setTimeout(() => setPlanSaved(false), 2200);
    } catch {
      setPlanSaved(false);
    }
  }

  const chatPanel = (
    <section className="panel chat-panel">
      <div className="panel-heading">
        <div><p className="eyebrow">گفت‌وگو با Lotus</p><h3>همراهت هستم</h3></div>
        <span className="online-dot" />
      </div>
      <div className="chat-messages">
        {messages.length === 0
          ? <div className="chat-empty"><span>✿</span><p>سلام زهرا جان. امروز چه چیزی ذهنت را مشغول کرده؟</p></div>
          : messages.slice(-12).map((message, index) => message.role === "assistant" && message.content === assistantIntro
            ? <div key={index} className="assistant-intro-card">
                <div className="fx-bml" aria-hidden="true" />
                <div><p className="eyebrow">اولین سلام از طرف Lotus</p><p>{message.content}</p></div>
              </div>
            : <div key={index} className={message.role === "user" ? "bubble user-bubble" : "bubble bot-bubble"}>{message.content}</div>)}
        {busy && <div className="bubble bot-bubble typing"><span className="typing-dots">دارم فکر می‌کنم</span></div>}
      </div>
      <form className="chat-form" onSubmit={sendMessage}>
        <input value={prompt} onChange={(event) => setPrompt(event.target.value)} placeholder="پیامت را اینجا بنویس..." />
        <button disabled={busy || !prompt.trim()} aria-label="ارسال پیام">↑</button>
      </form>
    </section>
  );

  async function login(event: FormEvent) {
    event.preventDefault();
    setLoginError("");
    try {
      const response = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "ورود انجام نشد.");
      setAuthenticated(true); setPassword("");
    } catch (error) { setLoginError(error instanceof Error ? error.message : "خطا در ورود."); }
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const text = prompt.trim();
    if (!text || busy) return;
    const next: Message[] = [...messages, { role: "user", content: text }];
    setMessages(next); setPrompt(""); setBusy(true);
    try {
      const response = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [
        { role: "system", content: "تو دستیار فارسی Lotus هستی؛ آرام، مهربان، شفاف و کاربردی پاسخ بده. پاسخ‌ها ساده و کوتاه باشند. توصیه پزشکی یا مالی قطعی نده و در موارد حساس محدودیت را روشن بیان کن." },
        ...next.map((m) => ({ role: m.role, content: m.content })),
      ] }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "دریافت پاسخ ناموفق بود.");
      setMessages((old) => [...old, { role: "assistant", content: data.answer }]);
    } catch (error) {
      setMessages((old) => [...old, { role: "assistant", content: error instanceof Error ? error.message : "ارتباط برقرار نشد." }]);
    } finally { setBusy(false); }
  }

  function addTask(event: FormEvent) {
    event.preventDefault();
    const value = taskDraft.trim();
    if (!value) return;
    setTasks((old) => [...old, value]); setTaskDraft("");
  }
  function addTransaction(event: FormEvent) {
    event.preventDefault();
    const amount = Number(transactionAmount);
    if (!transactionTitle.trim() || !Number.isFinite(amount) || amount <= 0) return;
    setTransactions((old) => [...old, { title: transactionTitle.trim(), amount, kind: transactionKind }]);
    setTransactionTitle(""); setTransactionAmount("");
  }
  async function addMemories(files: FileList | null) {
    if (!files) return;
    const valid = Array.from(files).filter((file) =>
      file.type.startsWith("image/") || /\.(jpe?g|png|gif|webp|bmp|svg|avif|heic|heif|tiff?)$/i.test(file.name)
    );
    if (!valid.length) return;
    setMemoryError("");
    const added: MemoryPhoto[] = [];
    const urls: Record<string, string> = {};
    try {
      for (const [index, file] of valid.entries()) {
        const id = typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : String(Date.now()) + "-" + String(index);
        await saveAsset(id, file);
        added.push({ id, name: file.name, type: file.type || "image/*", createdAt: Date.now() });
        urls[id] = URL.createObjectURL(file);
      }
      const merged = [...added, ...memoryPhotos];
      setMemoryPhotos(merged);
      setMemoryPhotoUrls((current) => ({ ...current, ...urls }));
      setMemoryCount(merged.length);
      localStorage.setItem("lotus-memory-photos-v1", JSON.stringify(merged));
    } catch (error) {
      setMemoryError(error instanceof Error ? error.message : "ذخیرهٔ عکس‌ها در این دستگاه انجام نشد.");
      Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
    }
  }

  async function removeMemory(photo: MemoryPhoto) {
    try {
      await deleteAsset(photo.id);
      const next = memoryPhotos.filter((item) => item.id !== photo.id);
      setMemoryPhotos(next);
      setMemoryCount(next.length);
      setMemoryPhotoUrls((current) => {
        const copy = { ...current };
        if (copy[photo.id]) URL.revokeObjectURL(copy[photo.id]);
        delete copy[photo.id];
        return copy;
      });
      localStorage.setItem("lotus-memory-photos-v1", JSON.stringify(next));
    } catch {
      setMemoryError("حذف عکس انجام نشد؛ دوباره امتحان کن.");
    }
  }

  if (booting) return (
    <main className="lotus-boot-screen" aria-label="در حال آماده‌سازی Lotus">
      <div className="fx-msc" aria-hidden="true" />
      <strong>Lotus</strong>
      <span>فضای آرام تو در حال آماده‌شدن است...</span>
    </main>
  );

  if (!authenticated) return (
    <main className="login-screen">
      <div className="login-flower">✿</div>
      <div className="login-card">
        <div className="brand-mark">L</div>
        <p className="eyebrow">فضایی برای آرامش و رشد</p>
        <h1>به لوتوس خوش آمدی</h1>
        <p className="muted">جایی برای خاطره‌ها، برنامه‌ها و لحظه‌های خوب خودت.</p>
        {!configured && <div className="notice">برای شروع، متغیر LOTUS_ACCESS_PASSWORD را در تنظیمات Vercel وارد کن.</div>}
        <form onSubmit={login} className="login-form">
          <label htmlFor="password">رمز ورود</label>
          <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="رمز اختصاصی Lotus" />
          <button disabled={!configured || !password} className="primary-button">ورود به فضای من <span>←</span></button>
          {loginError && <p className="error-text">{loginError}</p>}
        </form>
        <p className="tiny-note">این فضا خصوصی است؛ رمز را با دیگران به اشتراک نگذار.</p>
      </div>
    </main>
  );

  const active = sections.find((item) => item.id === section)!;
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-row"><span className="brand-mark small">L</span><div><b>Lotus</b><small>فضای آرام من</small></div></div>
        <div className="side-label">فضای شخصی</div>
        <nav>{sections.map((item) => <button key={item.id} className={section === item.id ? "nav-item active" : "nav-item"} onClick={() => openSection(item.id)}><span className="nav-icon">{item.icon}</span>{item.title}</button>)}</nav>
        <div className="sidebar-bottom"><span className="online-dot" /> فضای شخصی تو</div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="mobile-brand"><span className="brand-mark small">L</span><b>Lotus</b></div>
          <div className="top-greeting"><span>{greeting()}، زهرا جان</span><small>امروز را با مهربانی با خودت شروع کن.</small></div>
        </header>

        <div className="content-wrap">
          {section === "home" && <>
            <section className="welcome-panel">
              <div><p className="eyebrow">یک نفس عمیق...</p><h1>امروز، فرصت تازه‌ای برای خودت است.</h1><p>قرار نیست همه‌چیز کامل باشد؛ قدم‌های کوچک هم ارزشمندند.</p></div>
              <div className="welcome-art" aria-hidden="true"><span>✿</span><i>♡</i></div>
            </section>
            <div className="section-heading"><div><p className="eyebrow">روز تو</p><h2>آرام و به اندازهٔ خودت پیش برو</h2></div><span className="date-pill">{new Intl.DateTimeFormat("fa-IR", { dateStyle: "long" }).format(new Date())}</span></div>
            <div className="stats-grid">
              <article className="stat-card"><span className="stat-icon pink">♡</span><div><small>خاطرات ثبت‌شده</small><strong>{memoryCount}</strong></div></article>
              <article className="stat-card"><span className="stat-icon lilac">✓</span><div><small>کارهای انجام‌شده</small><strong>{done.length} از {tasks.length}</strong></div></article>
              <article className="stat-card"><span className="stat-icon peach">✧</span><div><small>ماندهٔ دفتر مالی</small><strong>{balance.toLocaleString("fa-IR")} <small>تومان</small></strong></div></article>
            </div>
            <div className="home-grid">
              <article className="panel task-panel"><div className="panel-heading"><div><p className="eyebrow">چک‌لیست مهربانانه</p><h3>امروز برای خودت</h3></div><span className="soft-icon">☼</span></div>
                {tasks.map((task, index) => <label className="task-row" key={task + index}><input type="checkbox" checked={done.includes(task)} onChange={(e) => setDone((old) => e.target.checked ? [...old, task] : old.filter((x) => x !== task))} /><span>{task}</span></label>)}
                <form className="inline-add" onSubmit={addTask}><input value={taskDraft} onChange={(e) => setTaskDraft(e.target.value)} placeholder="یک کار کوچک اضافه کن..." /><button aria-label="افزودن">+</button></form>
              </article>
              <article className="panel assistant-panel"><div className="panel-heading"><div><p className="eyebrow">همراه هوشمند تو</p><h3>دوست داری دربارهٔ چی حرف بزنیم؟</h3></div><span className="assistant-spark">✧</span></div><p className="muted">می‌توانی سؤال بپرسی، برنامه‌ات را مرور کنی یا فقط چند خط درد دل کنی.</p><button className="primary-button full" onClick={() => openSection("assistant")}>رفتن به دستیار من <span>←</span></button></article>
            </div>
            <section className="wellness-overview">
              <div className="wellness-overview-heading"><div><p className="eyebrow">نگاهی به مراقبت امروز</p><h2>سه گوشهٔ حال خوبت</h2></div><span>♡</span></div>
              <div className="wellness-grid">
                <button className="wellness-tile sleep-tile" onClick={() => { setPlanTab("sleep"); openSection("plans"); }}>
                  <span className="wellness-icon">☾</span><small>خواب</small><strong>{planEntries.sleep.bedtime || planEntries.sleep.wakeup ? "برنامه ثبت شده" : "هنوز ثبت نشده"}</strong><em>مشاهدهٔ برنامه ←</em>
                </button>
                <button className="wellness-tile food-tile" onClick={() => { setPlanTab("food"); openSection("plans"); }}>
                  <span className="wellness-icon">♧</span><small>خوراک</small><strong>{planEntries.food.note ? "یادداشت آماده است" : "هنوز ثبت نشده"}</strong><em>مشاهدهٔ برنامه ←</em>
                </button>
                <button className="wellness-tile movement-tile" onClick={() => { setPlanTab("exercise"); openSection("plans"); }}>
                  <span className="wellness-icon">✿</span><small>ورزش و حرکت</small><strong>{planEntries.exercise.activity || planEntries.exercise.minutes ? "فعالیت ثبت شده" : "هنوز ثبت نشده"}</strong><em>مشاهدهٔ برنامه ←</em>
                </button>
              </div>
            </section>

          </>}

          {section !== "home" && <section className="module-page">
            <div className="module-hero"><span className="module-icon">{active.icon}</span><div><p className="eyebrow">فضای شخصی Lotus</p><h1>{active.title}</h1><p>{active.description}</p></div></div>
            {section === "assistant" && <>{chatPanel}<div className="assistant-note">می‌توانی سؤال بپرسی یا از دستیار بخواهی برای برنامه‌ریزی و ایده‌های روزمره کمکت کند.</div></>}
            {section === "memories" && <div className="memory-experience">
              <section className="memory-review-card">
                <div className="memory-review-copy">
                  <p className="eyebrow">آلبوم لحظه‌های دوست‌داشتنی</p>
                  <h2>مرور خاطرات</h2>
                  <p>گاهی یک عکس کوچک، یک روز قشنگ را دوباره زنده می‌کند.</p>
                  <span className="memory-count-pill">{memoryCount.toLocaleString("fa-IR")} خاطرهٔ ذخیره‌شده</span>
                </div>
                <div className="fx-ipd photo-deck" aria-label="دستهٔ چرخان عکس‌های خاطرات">
                  {deckPhotos.map((photo, index) => <div key={photo ? photo.id : "placeholder-" + index} className={"photo-deck-card c" + (index + 1)} style={{ animationDelay: (index * 2.04) + "s" }}>
                    {photo && memoryPhotoUrls[photo.id]
                      ? <img src={memoryPhotoUrls[photo.id]} alt={photo.name} />
                      : <div className="photo-deck-placeholder"><span>♡</span><small>{index === 0 ? "لحظه‌های تو" : "خاطرهٔ تازه"}</small></div>}
                  </div>)}
                </div>
              </section>

              <section className="panel memories-library">
                <div className="panel-heading">
                  <div><p className="eyebrow">آلبوم شخصی</p><h3>همهٔ عکس‌ها</h3></div>
                  <span className="soft-icon">♡</span>
                </div>
                <label className="upload-box memory-upload">＋<span>افزودن عکس‌های تازه</span><small>تصاویر در همین دستگاه نگهداری می‌شوند</small><input type="file" accept="image/*,.heic,.heif,.avif,.tif,.tiff" multiple onChange={(event) => addMemories(event.target.files)} /></label>
                {memoryError && <p className="error-text">{memoryError}</p>}
                {memoryLoading
                  ? <div className="gallery-loading">
                      <div className="fx-skg" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
                      <p>داریم خاطره‌ها را آماده می‌کنیم...</p>
                    </div>
                  : memoryPhotos.length === 0
                    ? <div className="memory-empty"><span>✿</span><strong>هنوز عکسی اینجا نیست</strong><p>اولین عکس خاطره‌انگیزت را اضافه کن تا در مرور خاطرات نمایش داده شود.</p></div>
                    : <div className="memory-photo-grid">{memoryPhotos.map((photo) => <figure className="memory-photo" key={photo.id}>
                        {memoryPhotoUrls[photo.id] && <img src={memoryPhotoUrls[photo.id]} alt={photo.name} />}
                        <figcaption><span title={photo.name}>{photo.name}</span><button type="button" onClick={() => removeMemory(photo)} aria-label={"حذف " + photo.name}>×</button></figcaption>
                      </figure>)}</div>}
              </section>
            </div>}
            {section === "plans" && <div className="plans-experience">
              <div className="plans-header">
                <div><p className="eyebrow">مراقبت روزانهٔ زهرا</p><h2>برنامه‌های من</h2><p className="muted">سه بخش کوچک برای رسیدگی به حال خوبت.</p></div>
                <span className="date-pill">{new Intl.DateTimeFormat("fa-IR", { dateStyle: "long" }).format(new Date())}</span>
              </div>
              <div className="fx-rsl plan-tabs" role="radiogroup" aria-label="انتخاب نوع برنامه">
                <label className="opt"><input type="radio" name="lotus-plan-tab" value="sleep" checked={planTab === "sleep"} onChange={() => { setPlanTab("sleep"); setPlanSaved(false); }} /><span>خواب</span></label>
                <label className="opt"><input type="radio" name="lotus-plan-tab" value="food" checked={planTab === "food"} onChange={() => { setPlanTab("food"); setPlanSaved(false); }} /><span>خوراک</span></label>
                <label className="opt"><input type="radio" name="lotus-plan-tab" value="exercise" checked={planTab === "exercise"} onChange={() => { setPlanTab("exercise"); setPlanSaved(false); }} /><span>ورزش</span></label>
              </div>
              <section className={"plan-feature plan-feature-" + planTab}>
                <div className="plan-feature-heading">
                  <div className="plan-feature-symbol">{planTab === "sleep" ? "☾" : planTab === "food" ? "♧" : "✿"}</div>
                  <div><p className="eyebrow">برنامهٔ امروز</p><h3>{planTab === "sleep" ? "خواب آرام و منظم" : planTab === "food" ? "خوراک و وعده‌های روز" : "حرکت و ورزش دلخواه"}</h3>
                    <p>{planTab === "sleep" ? "ساعت خواب و بیداری دلخواهت را ثبت کن." : planTab === "food" ? "یادداشت وعده‌ها و خوراک امروزت را اینجا نگه دار." : "نوع حرکت و زمانی را که برایش گذاشتی یادداشت کن."}</p></div>
                </div>
                {planTab === "sleep" && <form className="plan-entry-form" onSubmit={savePlanEntries}>
                  <div className="plan-input-grid">
                    <label>ساعت خواب<input type="time" value={planEntries.sleep.bedtime} onChange={(event) => { setPlanEntries((old) => ({ ...old, sleep: { ...old.sleep, bedtime: event.target.value } })); setPlanSaved(false); }} /></label>
                    <label>ساعت بیداری<input type="time" value={planEntries.sleep.wakeup} onChange={(event) => { setPlanEntries((old) => ({ ...old, sleep: { ...old.sleep, wakeup: event.target.value } })); setPlanSaved(false); }} /></label>
                  </div>
                  <button className="primary-button" type="submit">{planSaved ? "ذخیره شد ✓" : "ذخیرهٔ برنامهٔ خواب"}</button>
                </form>}
                {planTab === "food" && <form className="plan-entry-form" onSubmit={savePlanEntries}>
                  <label className="plan-full-label">یادداشت خوراک امروز<textarea value={planEntries.food.note} onChange={(event) => { setPlanEntries((old) => ({ ...old, food: { note: event.target.value } })); setPlanSaved(false); }} placeholder="صبحانه، ناهار، شام یا میان‌وعده‌ها..." rows={3} /></label>
                  <button className="primary-button" type="submit">{planSaved ? "ذخیره شد ✓" : "ذخیرهٔ یادداشت خوراک"}</button>
                </form>}
                {planTab === "exercise" && <form className="plan-entry-form" onSubmit={savePlanEntries}>
                  <div className="plan-input-grid">
                    <label>نوع فعالیت<input value={planEntries.exercise.activity} onChange={(event) => { setPlanEntries((old) => ({ ...old, exercise: { ...old.exercise, activity: event.target.value } })); setPlanSaved(false); }} placeholder="مثلاً پیاده‌روی یا یوگا" /></label>
                    <label>مدت زمان (دقیقه)<input type="number" min="0" max="600" value={planEntries.exercise.minutes} onChange={(event) => { setPlanEntries((old) => ({ ...old, exercise: { ...old.exercise, minutes: event.target.value } })); setPlanSaved(false); }} placeholder="مثلاً ۲۰" /></label>
                  </div>
                  <button className="primary-button" type="submit">{planSaved ? "ذخیره شد ✓" : "ذخیرهٔ فعالیت"}</button>
                </form>}
              </section>
              <div className="plan-support-grid">
                <article className="plan-support-card"><span>☁</span><div><b>یادآوری خواب</b><p>برای پایان روز، یک زمان آرام و بدون عجله برای استراحت در نظر بگیر.</p></div></article>
                <article className="plan-support-card"><span>♡</span><div><b>یادآوری خوراک</b><p>وعده‌هایت را با حوصله ثبت کن تا بعداً مرورشان راحت باشد.</p></div></article>
                <article className="plan-support-card"><span>✧</span><div><b>یادآوری حرکت</b><p>حرکت ملایم و متناسب با حال همان روزت هم می‌تواند یک قدم خوب باشد.</p></div></article>
              </div>
            </div>}
            {section === "finance" && <div className="panel"><h3>دفتر مالی شخصی</h3><div className="finance-total"><small>ماندهٔ ثبت‌شده</small><strong>{balance.toLocaleString("fa-IR")} تومان</strong></div><form className="finance-form" onSubmit={addTransaction}><input value={transactionTitle} onChange={(e) => setTransactionTitle(e.target.value)} placeholder="عنوان تراکنش" /><input value={transactionAmount} onChange={(e) => setTransactionAmount(e.target.value)} type="number" min="1" placeholder="مبلغ به تومان" /><select value={transactionKind} onChange={(e) => setTransactionKind(e.target.value as "in" | "out")}><option value="out">هزینه</option><option value="in">درآمد</option></select><button className="primary-button">ثبت</button></form>{transactions.map((t, i) => <div className="simple-row" key={i}><span>{t.title}</span><b className={t.kind === "in" ? "income" : "expense"}>{t.kind === "in" ? "+" : "−"}{t.amount.toLocaleString("fa-IR")} تومان</b></div>)}</div>}
            {section === "plants" && <div className="panel"><h3>دفتر گل و گیاه</h3><p className="muted">نام گیاه و وضعیتش را یادداشت کن. دستیار می‌تواند راهنمای متنی عمومی بدهد؛ شناسایی تصویری هنوز فعال نیست.</p><button className="secondary-button" onClick={() => { setPrompt("برای نگهداری از گیاهان آپارتمانی، یک برنامهٔ سادهٔ آبیاری و نوردهی پیشنهاد بده."); openSection("home"); }}>گرفتن راهنمای نگهداری از دستیار</button></div>}
            {section === "library" && <div className="panel"><h3>کتابخانهٔ کوچک</h3><p className="muted">نسخهٔ اول آمادهٔ گسترش برای نگهداری فایل‌های کتاب و نشانک‌گذاری است. فعلاً فضای فایل ابری راه‌اندازی نشده است.</p><label className="upload-box">＋<span>انتخاب فایل متنی یا PDF</span><input type="file" accept=".pdf,.txt,.md" /></label></div>}
            {section === "podcast" && <div className="panel"><h3>پادکست‌های دلخواه</h3><p className="muted">پخش‌کننده و کتابخانهٔ صوتی در مرحلهٔ تکمیل قرار دارند. در حال حاضر فایل‌ها در سرور ذخیره نمی‌شوند.</p></div>}
            {section === "english" && <div className="panel"><h3>یادگیری آرام انگلیسی</h3><p className="muted">هر روز چند کلمهٔ تازه کافی است.</p><div className="word-card"><strong>Hello</strong><span>سلام</span><button onClick={() => { if ("speechSynthesis" in window) { const u = new SpeechSynthesisUtterance("Hello"); u.lang = "en-US"; speechSynthesis.speak(u); } }}>🔊 شنیدن تلفظ</button></div><div className="word-card"><strong>Thank you</strong><span>متشکرم</span><button onClick={() => { if ("speechSynthesis" in window) { const u = new SpeechSynthesisUtterance("Thank you"); u.lang = "en-US"; speechSynthesis.speak(u); } }}>🔊 شنیدن تلفظ</button></div></div>}
            {section === "nudge" && <div className="panel"><h3>یک مکث برای خودت</h3><p className="quote">«لازم نیست همهٔ مسیر را امروز طی کنی؛ کافی است قدم بعدی را با آرامش برداری.»</p><p className="muted">امروز بابت چه چیزی از خودت قدردانی می‌کنی؟</p><textarea className="reflection" placeholder="چند خط برای خودت بنویس..." /></div>}
          </section>}
          <footer className="footer-note">ساخته‌شده با مهر برای لحظه‌های آرام تو <span>♡</span></footer>
        </div>
      </section>
      <nav className="mobile-nav" aria-label="ناوبری اصلی موبایل">
        <div className="nav-group nav-group-right">
          <button className={section === "home" ? "mobile-nav-item selected" : "mobile-nav-item"} aria-label="خانه" title="خانه" onClick={() => openSection("home")}><img className="nav-asset" src="/icons/home.webp" alt="" /></button>
          <button className={section === "memories" ? "mobile-nav-item selected" : "mobile-nav-item"} aria-label="خاطرات" title="خاطرات" onClick={() => openSection("memories")}><img className="nav-asset" src="/icons/memories.webp" alt="" /></button>
        </div>
        <button className={section === "assistant" ? "mobile-nav-item mobile-ai-button selected" : "mobile-nav-item mobile-ai-button"} aria-label="دستیار من" title="دستیار من" onClick={() => openSection("assistant")}><img className="nav-asset ai-asset" src="/icons/ai.webp" alt="" /></button>
        <div className="nav-group nav-group-left">
          <button className={section === "plans" ? "mobile-nav-item selected" : "mobile-nav-item"} aria-label="برنامه‌ها" title="برنامه‌ها" onClick={() => openSection("plans")}><img className="nav-asset" src="/icons/sun.webp" alt="" /></button>
          <button className={section === "plants" ? "mobile-nav-item selected" : "mobile-nav-item"} aria-label="گل و گیاه" title="گل و گیاه" onClick={() => openSection("plants")}><svg className="plant-asset" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 27V11m0 8c-5 0-8-3-8-8 5 0 8 3 8 8Zm0-5c0-5 3-8 9-8 0 5-4 8-9 8Zm-1 13h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><path d="M16 11c0-4 2-6 5-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/></svg></button>
          <button className={moreOpen || ["finance", "library", "podcast", "english", "nudge"].includes(section) ? "mobile-nav-item selected" : "mobile-nav-item"} aria-label="بیشتر" title="بیشتر" aria-expanded={moreOpen} onClick={() => setMoreOpen((open) => !open)}><img className="nav-asset more-asset" src="/icons/more.webp" alt="" /></button>
        </div>
      </nav>
      {moreOpen && <div className="more-menu" role="menu" aria-label="بخش‌های بیشتر">
        {sections.filter((item) => ["finance", "library", "podcast", "english", "nudge"].includes(item.id)).map((item) => <button role="menuitem" key={item.id} onClick={() => openSection(item.id)}><span>{item.icon}</span>{item.title}</button>)}
      </div>}
    </main>
  );
}
