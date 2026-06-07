const { useState, useRef, useEffect, useCallback } = React;

/* ─── 定数 ───────────────────────────────────── */
const DIFFICULTY_HEIGHT = { easy: 60, medium: 90, hard: 120 };
const GAP = 0;
const ADD_BTN_AREA_H = 172;   // フッター領域の高さ (px)
const TASK_BOTTOM_OFFSET = ADD_BTN_AREA_H - 30; // スクロール下端

// 💡 全体で使い回すフォントファミリーの定義
const APP_FONT = "'Yomogi', sans-serif";

/* ─── localStorage ヘルパー ──────────────────── */
function loadTasks() {
  try { return JSON.parse(localStorage.getItem('tasks') || '[]'); }
  catch { return []; }
}
function saveTasks(tasks) {
  localStorage.setItem('tasks', JSON.stringify(tasks));
}
function makeId() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/* ─── 日付・期限画像名ユーティリティ ─────────────────── */
function getTaskColorName(deadline) {
  const diffDays = (new Date(deadline) - new Date()) / 86400000;
  if (diffDays > 7)  return 'blue';
  if (diffDays > 3)  return 'green';
  if (diffDays > 1)  return 'yellow';
  return              'red';
}
function getDays(deadline) {
  return Math.max(0, Math.ceil((new Date(deadline) - new Date()) / 86400000));
}
function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}/${String(d.getMonth()+1).padStart(2,'0')}/${String(d.getDate()).padStart(2,'0')}`;
}
function todayISO() {
  return new Date().toISOString().split('T')[0];
}

/* ─── TaskCard コンポーネント ────────────────── */
function TaskCard({ task, onComplete, isRemoving, removeDir, isFalling, fallingOffset, isBottom }) {
  const cardRef = useRef(null);
  const drag = useRef({ startX: 0, active: false, fired: false });
  const h = DIFFICULTY_HEIGHT[task.difficulty] ?? 90;

  const colorName = getTaskColorName(task.deadline);
  const imageUrl = `${task.difficulty}_${colorName}.png`;

  useEffect(() => {
    if (isRemoving && cardRef.current) {
      cardRef.current.style.transition = 'transform .35s ease, opacity .35s ease';
      cardRef.current.style.transform = `translateX(${removeDir * 120}%)`;
      cardRef.current.style.opacity = '0';
    }
  }, [isRemoving]);

  function onDown(e) {
    if (isRemoving) return;
    drag.current = { startX: e.clientX, active: true, fired: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (cardRef.current) cardRef.current.style.transition = '';
  }
  function onMove(e) {
    if (!drag.current.active || drag.current.fired) return;
    const dx = e.clientX - drag.current.startX;
    if (cardRef.current) {
      cardRef.current.style.transform = `translateX(${dx}px)`;
      cardRef.current.style.opacity = Math.max(0.3, 1 - Math.abs(dx) / 250);
    }
  }
  function onUp(e) {
    if (!drag.current.active || drag.current.fired) return;
    drag.current.active = false;
    const dx = e.clientX - drag.current.startX;
    if (Math.abs(dx) > 80) {
      drag.current.fired = true;
      onComplete(task.id, dx > 0 ? 1 : -1);
    } else {
      if (cardRef.current) {
        cardRef.current.style.transition = 'transform .2s ease, opacity .2s ease';
        cardRef.current.style.transform = 'translateX(0)';
        cardRef.current.style.opacity = '1';
        setTimeout(() => { if (cardRef.current) cardRef.current.style.transition = ''; }, 200);
      }
    }
  }

  return (
    <div style={{
      transform: isFalling ? `translateY(${fallingOffset}px)` : 'translateY(0)',
      transition: isFalling ? 'transform .35s ease' : 'none',
      position: 'relative',
    }}>
      {isBottom && (
        <div style={{
          position: 'absolute', bottom: '-3px', left: '-0.5px',
          width: '100.5%', height: '16px',
          background: 'rgba(0, 0, 0, 0.55)', borderRadius: '7px',
          filter: 'blur(3px)', zIndex: 0, pointerEvents: 'none',
        }} />
      )}
      <article
        ref={cardRef}
        style={{ filter: 'drop-shadow(0px 5px 6px rgba(122,122,122,0.5))', userSelect: 'none', touchAction: 'none', cursor: 'grab' }}
        onPointerDown={onDown} onPointerMove={onMove}
        onPointerUp={onUp} onPointerCancel={onUp}
      >
        {/* メイン面 */}
        <div style={{ 
          position: 'relative', 
          zIndex: 1, 
          width: '100%', 
          height: `${h}px`, 
          backgroundImage: `url(${imageUrl})`,
          backgroundSize: '100% 100%', 
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between', 
          padding: '0 33px' 
        }}>
          {/* 📝 タスク名 */}
          <h2 style={{ 
            fontFamily: APP_FONT, 
            fontSize: '25px', 
            fontWeight: 'normal', 
            color: '#000', 
            margin: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            maxWidth: '65%' 
          }}>
            {task.title}
          </h2>
          
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '4px'
          }}>
            {/* 🔢 残り日数数字 */}
            <span style={{ fontFamily: APP_FONT, fontSize: '28px', lineHeight: 1, fontWeight: 'bold' }}>
              {String(getDays(task.deadline)).padStart(2, '0')}
            </span>
            {/* 🔤 day */}
            <span style={{ fontFamily: APP_FONT, fontSize: '18px', paddingTop: '4px' }}>day</span>
          </div>
        </div>
      </article>
    </div>
  );
}

/* ─── AddTaskModal コンポーネント ────────────── */
function AddTaskModal({ onClose, onAdd }) {
  const today = todayISO();
  const [title, setTitle] = useState('');
  const [difficulty, setDifficulty] = useState('medium');
  const [deadline, setDeadline] = useState(today);

  function submit(e) {
    e.preventDefault();
    if (!title.trim() || !deadline) return;
    onAdd({ id: makeId(), title: title.trim(), difficulty, deadline, completed: false });
    onClose();
  }

  const opts = [
    { value: 'easy',   label: 'かんたん', h: 50 },
    { value: 'medium', label: 'ふつう',   h: 70 },
    { value: 'hard',   label: 'たいへん', h: 90 },
  ];

  return (
    <div
      style={{ position: 'absolute', inset: 0, zIndex: 50, display: 'flex', alignItems: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{ width: '100%', borderRadius: '20px 20px 0 0', background: '#fff', padding: '24px 24px 40px' }}>
        <h3 style={{ textAlign: 'center', fontFamily: APP_FONT, fontSize: '28px', marginBottom: '16px' }}>新しいタスク</h3>
        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontFamily: APP_FONT, fontSize: '20px', fontWeight: 'bold', color: '#333', marginBottom: '6px' }}>タスク名</label>
            <input
              style={{ width: '100%', border: '1px solid #ccc', borderRadius: '8px', padding: '8px 12px', fontSize: '16px', fontFamily: APP_FONT, outline: 'none' }}
              value={title} onChange={e => setTitle(e.target.value)}
              placeholder="タスク名を入力" autoFocus required
            />
          </div>
          <div>
            <label style={{ display: 'block', fontFamily: APP_FONT, fontSize: '20px', fontWeight: 'bold', color: '#333', marginBottom: '6px' }}>難易度</label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end' }}>
              {opts.map(o => (
                <button key={o.value} type="button" onClick={() => setDifficulty(o.value)}
                  style={{
                    flex: 1, 
                    borderRadius: '8px', 
                    fontSize: '16px', 
                    cursor: 'pointer',
                    fontFamily: APP_FONT, 
                    border: `1px solid ${difficulty === o.value ? '#81A0BA' : '#d1d5db'}`,
                    backgroundColor: difficulty === o.value ? '#B4CBDD' : '#f3f4f6',
                    color: difficulty === o.value ? '#111' : '#6b7280',
                    height: `${o.h}px`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 4px',
                    transition: 'all 0.2s ease',
                  }}>
                  {o.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label style={{ display: 'block', fontFamily: APP_FONT, fontSize: '20px', fontWeight: 'bold', color: '#333', marginBottom: '6px' }}>期限</label>
            <input type="date" min={today} value={deadline} onChange={e => setDeadline(e.target.value)} required
              style={{ width: '100%', border: '1px solid #ccc', borderRadius: '8px', padding: '8px 12px', fontSize: '16px', fontFamily: APP_FONT, outline: 'none' }} />
          </div>
          <div style={{ display: 'flex', gap: '12px', paddingTop: '4px' }}>
            <button type="button" onClick={onClose}
              style={{ flex: 1, borderRadius: '10px', padding: '12px', fontSize: '18px', fontFamily: APP_FONT, background: '#f3f4f6', border: 'none', color: '#777', cursor: 'pointer' }}>
              キャンセル
            </button>
            <button type="submit" disabled={!title.trim()}
              style={{ flex: 1, borderRadius: '10px', padding: '12px', fontSize: '18px', fontFamily: APP_FONT, background: '#B4CBDD', border: 'none', color: '#111', cursor: 'pointer', opacity: title.trim() ? 1 : 0.5 }}>
              追加
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ─── App (メイン画面) ───────────────────────── */
function App() {
  const [tasks, setTasks] = useState(loadTasks);
  const [showAdd, setShowAdd] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [removeDir, setRemoveDir] = useState(1);
  const [fallingIds, setFallingIds] = useState(new Set());
  const [fallingOffset, setFallingOffset] = useState(0);
  const scrollRef = useRef(null);

  // 💡 ①日付をリアルタイムに管理する状態（State）を追加
  const [currentDate, setCurrentDate] = useState(todayStr());

  const displayTasks = [...tasks].reverse();

  // 💡 ②日付を自動監視して更新する useEffect を追加
  useEffect(() => {
    // 1分ごとに現在の日付をチェックするタイマーをセット
    const intervalId = setInterval(() => {
      const latestDate = todayStr();
      // 保持している日付と最新の日付が変わっていたら状態を更新
      if (latestDate !== currentDate) {
        setCurrentDate(latestDate);
      }
    }, 60000);

    // クリーンアップ処理（タイマーの重複・メモリリーク防止）
    return () => clearInterval(intervalId);
  }, [currentDate]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight - el.clientHeight;
  }, [tasks.length]);

  function addTask(task) {
    const next = [...tasks, task];
    setTasks(next);
    saveTasks(next);
  }

  const completeTask = useCallback((id, dir) => {
    const idx = displayTasks.findIndex(t => t.id === id);
    if (idx === -1) return;
    const h = DIFFICULTY_HEIGHT[displayTasks[idx].difficulty] ?? 90;

    setRemovingId(id);
    setRemoveDir(dir);
    const above = new Set(displayTasks.slice(0, idx).map(t => t.id));
    setFallingIds(above);
    setFallingOffset(h + GAP);

    setTimeout(() => {
      const next = tasks.filter(t => t.id !== id);
      setTasks(next);
      saveTasks(next);
      setRemovingId(null);
      setFallingIds(new Set());
      setFallingOffset(0);
    }, 420);
  }, [tasks, displayTasks]);

  return (
    <main style={{ position: 'fixed', inset: 0, display: 'flex', justifyContent: 'center', background: '#e3e8ee', overflow: 'hidden' }}>
      <section style={{ position: 'relative', width: '100%', maxWidth: '402px', height: '100%' }}>

        {/* ── スクロール可能タスクエリア ── */}
        <div ref={scrollRef} className="no-scrollbar" style={{
          position: 'absolute', 
          top: 0, 
          bottom: 0, 
          left: 0, 
          right: 0,
          overflowY: 'auto', 
          overflowX: 'hidden', 
          display: 'flex', 
          flexDirection: 'column', 
          zIndex: 5,
          background: 'rgba(249, 246, 237, 1)',
        }}>

          <div style={{ flex: 1, minHeight: '165px' }} />

          {/* ── タスクリストのコンテナ ── */}
          <div style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            gap: `${GAP}px`, 
            padding: '0 35px 0', 
            position: 'relative', 
            zIndex: 1,
            ...(displayTasks.length === 0 && {
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: '250px'
            })
          }}>
            {displayTasks.length === 0 && (
              <div style={{ 
                textAlign: 'center', 
                fontFamily: APP_FONT, 
                fontSize: '28px', 
                fontWeight: 500,
                color: 'rgba(0, 0, 0, 0.6)', 
                paddingBottom: '0' 
              }}>
                片付け完了！
              </div>
            )}
            
            {displayTasks.map((task, i) => (
              <TaskCard
                key={task.id}
                task={task}
                onComplete={completeTask}
                isRemoving={removingId === task.id}
                removeDir={removeDir}
                isFalling={fallingIds.has(task.id)}
                fallingOffset={fallingOffset}
                isBottom={i === displayTasks.length - 1}
              />
            ))}
          </div>

          {/* 床 */}
          <div style={{
            width: '100%',
            height: '140px', 
            background: '#5e6a78',
            flexShrink: 0,
            marginTop: '-50px', 
            boxShadow: '0px -2px 4px rgba(0, 0, 0, 0.05)',
            paddingBottom: `${ADD_BTN_AREA_H + 16}px`, 
            position: 'relative',
            zIndex: 0, 
          }} />
        </div>

        {/* ── ヘッダー ── */}
        <header style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 20, pointerEvents: 'none' }}>
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '165px', background: 'linear-gradient(to bottom, #aab4bf 0%, #aab4bf 50%, transparent 50%, transparent 100%)' }} />
          <div style={{ position: 'relative', paddingTop: '50px' }}>
            <div style={{ position: 'relative', height: '115px' }}>
              <div style={{ position: 'absolute', left: 0, right: 0, top: '27px', height: '62px', background: '#5e6a78' }} />

              {/* 残数サークル */}
              <div style={{
                position: 'absolute', left: '50%', top: 0, transform: 'translateX(-50%)',
                width: '115px', height: '115px', borderRadius: '57.5px',
                background: '#5e6a78', boxShadow: '0px 0px 10px 4px rgba(111,111,111,0.25)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                pointerEvents: 'auto', zIndex: 1,
              }}>
                <div style={{ textAlign: 'center', lineHeight: 1 }}>
                  <div style={{ fontFamily: APP_FONT, fontSize: '48px', lineHeight: 0.9, color: '#ffffff', fontWeight: 'bold' }}>{displayTasks.length}</div>
                  <div style={{ fontFamily: APP_FONT, fontSize: '20px', color: '#ffffff', lineHeight: 0.9 }}>rest</div>
                </div>
              </div>

              {/* TO DO (円の左) */}
              <div style={{ position: 'absolute', left: '8px', right: 'calc(50% + 62px)', top: '27px', height: '62px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', pointerEvents: 'auto' }}>
                <h1 style={{ fontFamily: APP_FONT, fontSize: '26px', fontWeight: 'bold', color: '#ffffff', whiteSpace: 'nowrap', margin: 0, letterSpacing: '2px' }}>TO DO</h1>
              </div>

              {/* 日付 (円の右) */}
              <div style={{ position: 'absolute', left: 'calc(50% + 62px)', right: '8px', top: '27px', height: '62px', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', pointerEvents: 'auto' }}>
                {/* 💡 修正ポイント：変数 today ではなく、状態の currentDate を参照するように変更 */}
                <p style={{ fontFamily: APP_FONT, fontSize: '18px', color: '#ffffff', whiteSpace: 'nowrap', margin: 0 }}>{currentDate}</p>
              </div>
            </div>
          </div>
        </header>

        {/* ── 追加ボタン ── */}
        <div style={{
          position: 'absolute', 
          bottom: 0, 
          left: 0, 
          right: 0, 
          zIndex: 20, 
          height: `${ADD_BTN_AREA_H}px`,
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center',
          background: 'transparent',
          pointerEvents: 'none' 
        }}>
          <button onClick={() => setShowAdd(true)} style={{
            width: '56px', height: '56px', borderRadius: '50%',
            backgroundColor: 'rgba(80,90,110,0.55)', 
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: 'none', cursor: 'pointer', fontSize: '36px', color: '#fff',
            lineHeight: 1, boxShadow: '0px 4px 10px rgba(0,0,0,0.25)',
            pointerEvents: 'auto' 
          }}>＋</button>
        </div>

        {/* モーダル */}
        {showAdd && <AddTaskModal onClose={() => setShowAdd(false)} onAdd={addTask} />}
      </section>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);