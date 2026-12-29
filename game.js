// ============================================================
// game.js - 진행: 타이틀 → 이야기 → 스테이지 1~20(달리기 + 단어 문제) → 엔딩 → 성적표
//  1초에 60번 똑같은 간격으로 계산하고, 화면은 작은 캔버스 하나(Display)에만 그린다.
// ============================================================
'use strict';

(() => {
    const { clamp, lerp, hash } = GFX;
    const FLOOR = Scenes.FLOOR, FEET = Scenes.FEET, LAST = 20, MAGIC = 10, SLIPS = 3;        // 10문제를 잇달아 맞히면 변신, 변신 중에 모두 3번 틀리면 원래 모습
    const words = new WordManager(), UNITS = words.getAllUnits();
    const store = {
        get(k, d) { try { const v = JSON.parse(localStorage.getItem('jjajja.' + k)); return v === null ? d : v; } catch (e) { return d; } },
        set(k, v) { try { localStorage.setItem('jjajja.' + k, JSON.stringify(v)); } catch (e) { /* 저장 불가 */ } },
        del(k) { try { localStorage.removeItem('jjajja.' + k); } catch (e) { /* 저장 불가 */ } }
    };

    let W = 480, H = 270, T = 0;
    let mode = 'load';                                                     // load | title | scene | card | play | magic | result
    let menu = null;                                                       // 겹쳐 뜨는 창: help | records | null
    let paused = false, stage = null, card = null, P = null, R = null;     // 이야기 무대, 이동 지도, 플레이, 성적표
    let magic = null;                                                      // 변신 장면
    let G = null;                                                          // 한 판의 기록
    let fadeA = 1, fadeTo = 0, fadeThen = null, page = 0;

    const newRun = () => ({ id: Date.now(), stage: 1, score: 0, snacks: 0, hp: 100, total: 0, right: 0, combo: 0, maxCombo: 0, wrong: [], missed: [], frames: 0, ride: '', met: {}, chosen: false, tips: 0, dodged: 0, dodgeTip: 0, shark: false, slips: 0, abc: '', grads: 0, gradW: [], falls: 0 });      // abc: 물리친 도둑 글자, grads: 오답 노트에서 졸업한 단어, falls: 다시 일어난 횟수. 엔딩을 고를 때 쓴다
    const fy = () => H - FLOOR;
    // 스테이지 1~8은 Unit 1~8, 9부터는 배운 단어를 모두 섞는다
    const unitsFor = n => n <= UNITS.length ? [UNITS[n - 1]] : UNITS;
    const unitLabel = n => n <= UNITS.length ? UNITS[n - 1].replace(/(\D)(\d)/, '$1 $2') : n === LAST ? '총정리' : '복습';
    const reviewRate = n => n === LAST ? 0.7 : n > UNITS.length ? 0.5 : 0.3;
    const speedUp = n => n > UNITS.length ? Math.min(1.6, 1 + (n - UNITS.length) * 0.06) : 1;
    const friendsAt = n => n >= 6 ? ['kiwi', 'house'] : n >= 3 ? ['kiwi'] : [];                    // 그때까지 만난 친구
    const heroId = ride => (G && G.shark ? 'shark' : 'cream') + (ride ? '+' + ride : '');
    const ACTS = [['run', 8], ['jump', 3], ['idle', 6], ['attack', 7], ['hurt', 3], ['cheer', 6]];
    const accuracy = () => G.total ? Math.round(G.right / G.total * 100) : 0;

    // ---------- 화면 전환 ----------
    function go(f) { if (fadeThen) return; fadeTo = 1; fadeThen = f; }
    function toTitle() { keeping = false; mode = 'title'; menu = null; paused = false; P = stage = card = R = magic = null; fadeTo = 0; saved = store.get('save'); }
    function playScene(script, then, arg, shark = !!(G && G.shark)) { mode = 'scene'; paused = false; stage = new Scenes.Stage(W, H); stage.then = then; stage.shark = shark; stage.run(script, arg); fadeA = 0; fadeTo = 0; }
    function endScene() { if (!stage.view && stage.skipOn()) { fadeA = 1; fadeTo = 0; return; } const f = stage.then; stage = null; f(); }
    function startNew() { keeping = false; G = newRun(); playScene(Scenes.opening, () => toCard(1)); }
    // ---------- 저장 ----------
    // 언제 꺼도 그 자리에서 이어지도록 점수와 하트, 변신은 물론 달리던 길까지 적어 둔다. 1초마다, 답을 낼 때마다, 화면을 떠날 때마다 저장한다
    let saved = null, keeping = false;                                                   // 모험 중이라 저장해도 되는 때
    const hurtBy = (p, f) => f.bonus ? 5 : p.ride === 'house' ? 10 : 15;
    function save() { if (keeping) store.set('save', snapshot()); }
    function snapshot() {
        const p = P || (magic && magic.keep), s = { ...G, v: 2, at: card ? card.at : null, shark: G.shark || G.combo >= MAGIC };      // 변신 장면을 보다가 껐어도 변신은 받는다
        if (!p) return s;
        if (p.state === 'clear') return { ...s, stage: p.n + 1, checkpoint: null };
        // 문제를 풀던 중이면: 맞혔는데 화면에서 아직 안 준 상과, 틀렸는데 아직 안 깎은 하트까지 셈해 둔다
        const q = p.state === 'quiz' ? p.q : null, f = q ? q.f : p.state === 'gag' ? p.g.f : null, boss = !!f && f.t === 'boss', won = !!q && q.state === 'right', due = won && q.t < 28;
        if (due) { s.score += boss ? 20 : G.shark ? 100 : 50; if (!boss) s.snacks += f.bonus ? 8 : 4; }
        if (q && q.state === 'wrong' && q.t < 14) { s.hp = Math.max(0, s.hp - hurtBy(p, f)); if (s.shark && ++s.slips >= SLIPS) { s.shark = false; s.slips = 0; } }
        if (boss && won && f.hp - due <= 0) return { ...s, score: s.score + (q.t < 78 ? 100 : 0), done: true };                              // 대마왕을 이겼으면 엔딩부터
        s.ride = p.want !== null ? p.want : p.sw ? p.sw.to : p.ride;
        const left = o => !o.got && o.st !== 'dead' && o.st !== 'passed' && !(o === f && won && !boss) && o.x > p.x - 300, R = Math.round;
        const slim = o => o.t === 'mob' ? { t: 'mob', ch: o.ch, x: R(o.x), y: 0, hp: 1, max: 1, dist: 0, st: 'walk' } : o.t === 'boss' ? { t: 'boss', x: R(o.x), y: 0, hp: o.hp - (o === f && due ? 1 : 0), max: o.max, dist: 0, st: 'wait', mood: 'angry', met: o.met, mid: o.mid } : { ...o, x: R(o.x), y: R(o.y || 0) };
        s.at = { x: R(p.x), dist: R(p.dist), end: R(p.end), met: p.met - (f && !boss && !won ? 1 : 0), tries: p.tries, gags: p.gags, objs: p.objs.filter(left).map(slim) };
        return s;
    }
    // 이어하기: 저장해 둔 하트, 점수, 변신 모습 그대로 멈춘 곳에서 다시 시작한다
    function resume() {
        const s = store.get('save'); if (!s || !(s.stage >= 1 && s.stage <= LAST)) return startNew();
        const { at, done, ...run } = s; G = { ...newRun(), ...run }; if (!run.v) G.hp = 100; if (G.combo >= MAGIC) G.shark = true;
        if (run.abc === undefined) G.abc = Endings.AZ.slice(0, (G.stage - 1) * 2);                 // 글자를 모으기 전에 저장한 모험은 지나온 스테이지의 글자를 모은 것으로 친다
        if (done) return finale();
        if (G.hp <= 0) { G = again(); return toCard(G.stage); }
        toCard(G.stage, at && Array.isArray(at.objs) && at.objs.some(o => o.t === 'boss') === (G.stage === LAST) && isFinite(at.x + at.end) ? at : null);
    }
    // 하트를 다 잃었을 때: 배운 것과 변신은 두고 이 스테이지의 처음으로
    const again = () => ({ ...G, ...G.checkpoint, hp: 100, checkpoint: null, falls: G.falls + 1 });
    // 저장해 둔 길을 되살린다. 숨 고를 틈이 있게 도둑은 조금 떨어뜨려 놓는다
    function pickUp(at) {
        Object.assign(P, { x: at.x, dist: at.dist, end: at.end, met: at.met, tries: at.tries, gags: at.gags, objs: at.objs, back: true, hint: 0 });
        const obs = P.objs.filter(o => o.t === 'ob').sort((a, b) => b.x - a.x), foes = P.objs.filter(o => o.t === 'mob' || o.t === 'boss').sort((a, b) => a.x - b.x);
        for (const o of obs) if (Math.abs(o.x - P.x) < o.w / 2 + half() + 14) P.x = o.x - o.w / 2 - half() - 14;
        let min = P.x + 340; for (const f of foes) { if (f.x < min) f.x = min; for (const o of obs.slice().reverse()) if (f.x > o.x - 40 && f.x < o.x + 150) f.x = o.x + 150; min = f.x + 170; }
        if (foes.length) P.end = Math.max(P.end, foes[foes.length - 1].x + 200);
        P.comps.forEach(c => { c.x = P.x + c.off; for (const o of obs) if (Math.abs(o.x - c.x) < o.w / 2 + 24) c.y = Math.min(c.y, -o.h); });
    }

    // 이동 지도: 다음 배경과 캐릭터 그림을 미리 준비하는 시간이기도 하다. at: 이어하기로 돌아갈 자리
    function toCard(n, at = null) {
        mode = 'card'; G.stage = n; card = { n, at, age: 0, jobs: null, ready: false }; fadeA = 1; fadeTo = 0; P = null; keeping = true;
        if (!at || !G.checkpoint) G.checkpoint = { score: G.score, snacks: G.snacks }; save();
        const jobs = [], add = (id, acts) => { for (const [a, k] of acts) for (let i = 0; i < Math.min(k, Heroes.frames(id, a)); i++) jobs.push(() => Heroes.frame(id, a, i)); };
        for (const r of ['', ...friendsAt(n)]) { add('cream' + (r ? '+' + r : ''), ACTS); if (G.shark) add(heroId(r), ACTS); if (r) add(r, [['run', 8], ['jump', 3], ['idle', 6], ['cheer', 6]]); }
        for (const ch of lettersFor(n)) for (let i = 0; i < 8; i++) jobs.push(() => Mobs.letter(ch, i)); for (const k of World.obstacles(n)) jobs.push(() => Mobs.obstacle(k)); for (let i = 0; i < 8; i++) jobs.push(() => Mobs.snack(i)); for (let i = 0; i < 10; i++) jobs.push(() => Mobs.FX.boom(i));
        if (n === LAST) for (let i = 0; i < Mobs.BOSS_N; i++) for (const m of ['angry', 'hurt', 'wind']) jobs.push(() => Mobs.boss(i, m, bossK()));
        card.jobs = jobs;
    }
    function cardDone() {
        const { n, at } = card; card = null; if (at) return begin(n, at);
        if (n === 3 && !G.met.kiwi) return playScene(Scenes.meetKiwi, () => { G.ride = 'kiwi'; begin(n); });
        if (n === 6 && !G.met.house) return playScene(Scenes.meetHouse, () => { G.ride = 'house'; begin(n); }, G.ride);
        begin(n);
    }

    // ============================================================
    // 스테이지 만들기
    // ============================================================
    // 스테이지마다 새 알파벳 도둑이 두 글자씩 나온다. 놓친 글자는 다섯 번째 자리와 14스테이지부터 다시 나온다
    function lettersFor(n) {
        const AZ = Endings.AZ, a = (n - 1) * 2, miss = [...AZ.slice(0, n > 13 ? 26 : a)].filter(c => !G.abc.includes(c)), L = [];
        for (let i = 0; i < 5; i++) L.push(n > 13 ? miss[i] || AZ[Math.floor(hash(n, i) * 26)] : i < 4 ? AZ[a + (i & 1)] : miss[0] || AZ[Math.floor(hash(n, 9) * (a + 2))]); return L;
    }
    function begin(n, at) {
        // 직접 고른 적이 없으면 이야기대로 번갈아 타고, 한 번 고르면 그 선택을 계속 따른다
        const F = friendsAt(n), plan = World.ride(n), had = F.includes(G.ride) || G.chosen ? G.ride : plan, swap = !G.chosen && n > 6 && had !== plan;
        P = { n, theme: World.theme(n), x: 0, v: 0, ride: had, friends: F, want: null, auto: swap ? plan : null, sw: null, comps: [], hx: 0, y: 0, vy: 0, jumps: 0, buf: 0, act: 'run', at: 0, dist: 0, objs: [], lift: 0, met: 0, tries: 0, gags: [], g: null, q: null, qs: 0, pops: [], bits: new Bits(), shake: 0, state: 'run', intro: 0, stun: 0, clear: 0, hint: n === 1 ? 260 : 0, blocked: 0, speed: 2.15 + Math.min(n, 12) * 0.045 };
        G.ride = had; G.met = { kiwi: n >= 3, house: n >= 6 };
        P.comps = follow(P.ride).map(([id, off]) => ({ id, off, x: off, y: 0, vy: 0, dist: 0, v: 0 })); P.hx = heroX();
        mode = 'play'; paused = false; fadeA = 1; fadeTo = 0; if (at) return pickUp(at);
        const L = lettersFor(n), obs = World.obstacles(n), rnd = Math.random; let x = swap ? 640 : 380, sn = Math.floor(rnd() * 8);
        const arc = (cx, base, k) => { for (let i = 0; i < k; i++) { const u = k > 1 ? i / (k - 1) * 2 - 1 : 0; P.objs.push({ t: 'snack', k: (sn++) % 8, x: cx + u * (k - 1) * 11, y: -base + u * u * 20, ph: i }); } };
        const mobs = n === LAST ? 2 : 5;
        for (let m = 0; m < mobs; m++) {
            const c = 1 + (rnd() < 0.55 ? 1 : 0) + (n > 10 && rnd() < 0.4 ? 1 : 0);
            for (let i = 0; i < c; i++) { const k = obs[Math.floor(rnd() * obs.length)], [w, h] = Mobs.OB[k]; P.objs.push({ t: 'ob', k, x, w, h }); arc(x, 74, 5); x += 178 + rnd() * 60; }
            if (rnd() < 0.7) { arc(x, 22, 1); arc(x + 24, 22, 1); arc(x + 48, 22, 1); x += 90; }
            x += 130; P.objs.push({ t: 'mob', ch: L[m], x, y: 0, hp: 1, max: 1, dist: rnd() * 17, st: 'walk' }); x += 330;
        }
        if (n === LAST) { x += 60; P.objs.push({ t: 'boss', x, y: 0, hp: 5, max: 5, dist: 0, st: 'wait', mood: 'angry', met: false }); x += 200; }
        P.end = x; save();
    }
    // 문제창 위 공간에 대마왕의 왕관까지 다 들어가는 크기
    const bossK = () => clamp(Math.floor((UI.quizFeet(W, H) - UI.BAR - 3) / 138 * 20) / 20, 0.6, 1);
    // 뒤따르는 친구 자리: 방금 내린 친구가 바로 뒤에 선다
    const follow = (ride, prev) => { let x = 0; return P.friends.filter(k => k !== ride).sort((a, b) => (b === prev) - (a === prev)).map((id, i) => [id, x = i ? x - 72 : ride ? -82 : id === 'house' ? -56 : -64]); };
    const heroX = () => P.comps.length > 1 ? 172 : P.comps.length ? clamp(Math.round(W * 0.27), 132, 170) : clamp(Math.round(W * 0.25), 104, 150);
    const half = () => P.ride === 'house' ? 21 : P.ride ? 18 : 10;
    const pop = (text, x, y, o = {}) => P.pops.push({ text, x, y, age: 0, life: 56, ...o });
    const foe = () => { let b = null; for (const o of P.objs) if ((o.t === 'mob' || o.t === 'boss') && o.st !== 'dead' && o.st !== 'passed' && (!b || o.x < b.x)) b = o; return b; };
    // 도둑과 몸이 닿는 거리. 발이 LEAP보다 높으면 머리 위로 지나간다
    const LEAP = 30, reach = () => (P.ride === 'house' ? 24 : P.ride ? 40 : 14) + 14;

    function jump() {
        if (P && P.state === 'gag' && P.g.end && P.g.s > P.g.end + 24) P.g.s = Math.max(P.g.s, P.g.end + 70);     // 웃음은 눌러서 넘길 수 있다
        if (!P || P.state !== 'run' || P.stun > 0 || P.clear) return;
        if (P.sw) { P.buf = 12; return; }
        const b = foe(); if (b && b.t === 'boss' && b.x - P.x < 290) return;                    // 대마왕은 뛰어넘을 수 없다
        const ground = P.y >= P.floor0 - 0.01 && P.vy >= 0;
        if (ground) { P.vy = P.ride === 'house' ? -5.7 : -6.4; P.jumps = 1; Snd.play('jump'); P.bits.dust(P.x, P.y, 4); P.hint = Math.min(P.hint, 60); P.buf = 0; }
        else if (P.ride === 'kiwi' && P.jumps < 2) { P.vy = -5.8; P.jumps = 2; Snd.play('jump2'); P.bits.sparks(P.x, P.y - 4, 7, '#8AF0C8', 1.6); P.buf = 0; if (!P.told2) { P.told2 = 1; pop('2단 점프!', 0, P.y - 92, { dx: 0, c: Txt.POISON }); } }
        else P.buf = 8;
    }

    // ============================================================
    // 플레이 계산
    // ============================================================
    function hero() {
        // 땅 높이: 장애물 위에 올라설 수 있다
        const hw = half(); let floor0 = 0;
        for (const o of P.objs) if (o.t === 'ob' && Math.abs(o.x - P.x) < o.w / 2 + hw - 5 && P.y <= -o.h + 5) floor0 = Math.min(floor0, -o.h);
        P.floor0 = floor0;
        if (P.y < floor0 || P.vy < 0) {
            P.vy += P.vy < -1.2 ? 0.3 : P.vy < 1.2 ? 0.17 : 0.46;
            // 도둑 머리 위에서는 살짝 더 떠 있어서 여유 있게 넘어간다
            if (P.vy > 0 && P.y > -48 && P.y <= -LEAP && P.objs.some(o => o.t === 'mob' && (o.st === 'walk' || o.st === 'passed' || o.st === 'gag') && o.x - P.x < reach() && o.x - P.x > -half() - 10)) P.vy = P.y > -38 ? 0 : Math.min(P.vy, 0.4);
            P.y += P.vy;
            if (P.vy > 0 && P.y >= floor0) { P.y = floor0; P.vy = 0; P.jumps = 0; Snd.play('land'); P.bits.dust(P.x, P.y, 5, 0.2); if (P.buf > 0) jump(); }
        } else { P.y = floor0; P.vy = 0; P.jumps = 0; }
        if (P.buf > 0) P.buf--;
    }
    function companion(c) {
        const to = P.x + c.off, want = clamp(to - c.x, 0, P.speed * 1.6), hw = c.id === 'house' ? 21 : 18; let v = want, fl = 0;
        for (const o of P.objs) if (o.t === 'ob') {
            const near = o.x - o.w / 2 - hw - c.x; if (near > -7 && near < 16 && c.y >= 0 && want > 0.4) c.vy = -5.9;
            if (c.x + v + hw > o.x - o.w / 2 && c.x < o.x && c.y > -o.h + 4) v = 0;
            if (Math.abs(o.x - c.x) < o.w / 2 + hw - 5 && c.y <= -o.h + 5) fl = Math.min(fl, -o.h);
        } else if (o.t === 'mob' && (o.st === 'passed' || (o.st === 'gag' && P.g && P.g.s < 0 && o.x < P.x))) { const near = o.x - 14 - hw - c.x; if (near > 0 && near < 14 && c.y >= 0 && want > 0.4) c.vy = -6.4; }
        c.x += v; c.dist += v; c.v = v;
        if (c.y < fl || c.vy < 0) { c.vy += 0.32; c.y += c.vy; if (c.vy > 0 && c.y >= fl) { c.y = fl; c.vy = 0; } } else { c.y = fl; c.vy = 0; }
        // 화면 밖으로 처지면 바로 뒤에서 다시 달려온다
        if (P.x - c.x > P.hx + 60) { c.x = P.x - P.hx - 50; c.y = Math.min(c.y, 0); }
    }
    // ---------- 만난 친구 골라 타기 ----------
    function choose(id) {
        if (!P || P.state !== 'run' || paused || fadeThen || !(id === '' || P.friends.includes(id))) return;
        P.auto = null; P.want = id === (P.sw ? P.sw.to : P.ride) ? null : id; if (P.want === null) return;
        G.chosen = true; Snd.play('select'); save();
    }
    // 가까이에 장애물이 있으면 멈춰서 서로 뛰어넘고, 길이 비어 있으면 달리면서 갈아탄다
    function startSwap(to) {
        const from = P.ride, near = P.objs.some(o => (o.t === 'ob' || (o.t === 'mob' && o.st === 'walk')) && o.x > P.x - 190 && o.x < P.x + P.speed * 40 + 70), slot = Object.fromEntries(follow(to, from));
        const land = (id, b) => { const hw = id === 'house' ? 21 : 18; let y = 0; if (b) for (const o of P.objs) if (o.t === 'ob' && Math.abs(o.x - P.x - b) < o.w / 2 + hw - 5) y = Math.min(y, -o.h); return y; };
        P.sw = { from, to, t: 0, near, items: P.friends.map(id => { const c = P.comps.find(q => q.id === id), b = id === to ? 0 : slot[id]; return { id, a: c ? c.x - P.x : 0, ya: c ? c.y : 0, b, yb: near ? land(id, b) : 0 }; }) };
        P.want = null; P.at = 0; Snd.play('jump'); pop({ '': '내려서 달리기!', kiwi: '키위 타기!', house: '화이트하우스 타기!' }[to], 0, -132, { dx: 0, c: Txt.ICE });
    }
    function endSwap() {
        const S = P.sw; P.sw = null; P.ride = G.ride = S.to; P.act = 'run';
        P.comps = S.items.filter(q => q.id !== S.to).sort((p, q) => q.b - p.b).map(q => ({ id: q.id, off: q.b, x: P.x + q.b, y: q.yb, vy: 0, dist: P.dist + q.b, v: 0 }));
        // 몸이 커지면서 앞 장애물에 끼지 않게 살짝 물러선다
        for (const o of P.objs) if (o.t === 'ob' && o.x > P.x) { const lim = o.x - o.w / 2 - half(); if (P.x > lim) { P.hx -= P.x - lim; P.x = lim; } }
        Snd.play('land'); P.bits.dust(P.x, 0, 8, 0.2); if (P.buf > 0) jump();
    }
    function updatePlay() {
        G.frames++; P.at++; P.intro++; if (T % 60 === 0) save();
        P.bits.update(); P.pops.forEach(p => { p.age++; }); P.pops = P.pops.filter(p => p.age < p.life);
        if (P.shake > 0) P.shake--; if (P.stun > 0) P.stun--; if (P.hint > 0) P.hint--;
        const inQ = P.state === 'quiz'; P.qs = clamp(P.qs + (inQ ? 0.07 : -0.09), 0, 1);
        const e = P.qs * P.qs * (3 - 2 * P.qs); P.lift = Math.round(e * ((H - FLOOR + FEET) - UI.quizFeet(W, H)));
        hero();
        const f = foe(); let v = P.speed;
        // 도둑은 이쪽으로 걸어온다. 장애물 바로 뒤에는 오지 않아서 넘고 나서 다시 뛸 자리가 있다
        for (const o of P.objs) if (o.t === 'mob' && o.st === 'walk' && o.x - P.x < W && !inQ && !P.sw && P.state !== 'gag') { const gate = P.objs.some(b => b.t === 'ob' && b.x < o.x && o.x - b.x < 170); if (!gate) { const s = 0.62 * speedUp(P.n); o.x -= s; o.dist += s; } }
        if (P.auto && P.intro > 60) { P.want = P.auto; P.auto = null; }
        if (P.sw) { if (++P.sw.t >= 40) endSwap(); } else if (P.want !== null && P.state === 'run' && P.y >= 0 && P.vy === 0) startSwap(P.want);
        P.hx += clamp(heroX() - P.hx, -1.2, 1.2);
        if (inQ) { v = 0; quizTick(); }
        else if (P.state === 'gag') v = gagTick();
        else if (P.state === 'clear') { P.clear++; v = P.clear < 24 ? P.speed * (1 - P.clear / 24) : 0; if (P.clear === 24) { P.at = 0; P.act = 'cheer'; } if (P.clear % 6 === 0 && P.clear < 120) P.bits.confetti(W, 3); if (P.clear === 150) nextStage(); }
        else if (P.stun > 0) v = 0;
        else if (f) {
            const d = f.x - P.x;
            if (f.t === 'boss') { if (d <= 150) { if (P.y >= 0 && P.vy === 0) { v = 0; if (!P.sw) meet(f); } else f.x = P.x + v + 150; } }
            else if (d < -4) { if (comesBack(f)) startGag(f); else { f.st = 'passed'; f.age = 0; G.dodged++; } Snd.play('pick'); pop('피했다!', 0, P.y - (P.ride === 'house' ? 126 : P.ride ? 100 : 78), { dx: 0, c: Txt.ICE }); }
            else if (d <= reach() && P.y > -LEAP) { v = 0; if (!P.sw) meet(f); }
        } else if (P.x >= P.end && !P.sw) stageClear();
        if (P.sw && P.sw.near) v = 0;
        // 장애물은 막아설 뿐 다치지 않는다. 뛰어넘으면 +10
        P.blocked = 0;
        if (v > 0) {
            const hw = half();
            for (const o of P.objs) if (o.t === 'ob') { const lim = o.x - o.w / 2 - hw; if (P.x <= lim + 1 && P.x + v > lim && P.y > -o.h + 3) { v = Math.max(0, lim - P.x); P.blocked = 1; if (!o.bump) { o.bump = 1; P.bits.dust(P.x + hw, -4, 4, -1); Snd.play('hit'); if (P.n < 4) P.hint = Math.max(P.hint, 80); } } if (!o.done && P.x - hw > o.x + o.w / 2) { o.done = 1; G.score += 10; pop('+10', o.x, -o.h - 14, { c: Txt.ICE }); } }
            P.x += v; P.dist += v; if (P.y === 0 && P.at % 9 === 0 && v > 1.5) P.bits.dust(P.x - 14, 0, 1);
        }
        P.v = v; if (!P.sw) P.comps.forEach(companion);
        const top = P.y - (P.ride === 'house' ? 112 : P.ride ? 80 : 60);
        for (const o of P.objs) if (o.t === 'snack' && !o.got && Math.abs(o.x - P.x) < half() + 9 && o.y > top && o.y - 16 < P.y) { o.got = 1; G.snacks++; G.score += 5; Snd.play('pick'); P.bits.sparks(o.x, o.y - 8, 5, '#FFF0A8', 1.4); }
        if (P.objs.length > 60 || P.at % 60 === 0) P.objs = P.objs.filter(o => o.x > P.x - W || o.t === 'boss');
        for (const o of P.objs) if (o.st === 'passed') o.age++; else if (o.st === 'dead') { o.vy += 0.3; o.y += o.vy; o.x += 3.2; o.spin++; }
    }

    // ---------- 못 피했네! 장난꾸러기 도둑 ----------
    // 스테이지마다 적어도 세 문제는 풀게 한다. 피하는 건 늘 성공하지만, 문제가 모자라면 도둑이 웃기게 되돌아온다
    const NEED = 3;
    function comesBack(f) {
        const left = P.objs.filter(o => o.t === 'mob' && o.st === 'walk' && o !== f).length, need = NEED - P.met; P.tries++;
        if (P.n === LAST || need <= 0) return false;
        return left < need || (P.tries > 1 && Math.random() < need / (left + 1));
    }
    const LAUGH = { rocket: '방귀 로켓이라니! 이건 못 피하지!', cake: '케이크 앞에서는 발이 안 떨어져!', bell: '택배인 줄 알고 문을 열어 버렸네!', tickle: '간지러워서 한 발짝도 못 뛰겠어!', banana: '바나나 껍질은 아무도 못 피해!' };
    function startGag(f) {
        const all = [{ kiwi: 'tickle', house: 'bell' }[P.ride] || 'banana', 'rocket', 'cake'], fresh = all.filter(k => !P.gags.includes(k)), L = fresh.length ? fresh : all.filter(k => k !== P.gags[P.gags.length - 1]);
        const k = L[Math.floor(Math.random() * L.length)]; P.gags.push(k); P.met++; P.state = 'gag'; f.st = 'gag'; f.bonus = 1; f.flip = false; f.age = 0; P.g = { k, f, go: 0, s: -1, end: 0, says: [] };
    }
    const baseY = x => { let y = 0; for (const o of P.objs) if (o.t === 'ob' && Math.abs(o.x - x) < o.w / 2 + 12) y = Math.min(y, -o.h); return y; };
    const say = (who, text, life) => { P.g.says = P.g.says.filter(q => q.who !== who); P.g.says.push({ who, text, life, age: 0 }); };
    // 돌려주는 값은 이번 프레임에 달릴 거리
    function gagTick() {
        const g = P.g, f = g.f, front = P.x + (P.ride ? 112 : 92), RUN = 20; let v = 0;
        f.age++; f.flip = f.age > 10; g.says.forEach(q => { q.age++; }); g.says = g.says.filter(q => q.age < q.life);
        // 1) 피한 척: 땅에 내려와서 조금 더 달린다. 바나나는 이때 머리 위로 날아온다
        if (g.s < 0) {
            if (P.y < 0 || P.vy < 0) return P.speed;
            if (g.go === 0 && g.k === 'banana') { g.peel = { a: f.x, x: f.x, b: P.x + P.speed * RUN + 8, y: -20 }; Snd.play('pop'); }
            if (++g.go <= RUN && !(P.blocked && g.go > 2)) { if (g.peel) { const u = g.go / RUN, p = g.peel; p.x = lerp(p.a, p.b, u); p.y = -24 * (1 - u) - Math.sin(u * Math.PI) * 92; } return P.speed; }
            if (g.peel) g.peel.y = 0; g.s = 0; g.x0 = f.x; P.act = 'idle'; P.at = 0;
        }
        // 2) 도둑의 장난
        const s = ++g.s, at = n => s === n, act = (a, k = 0) => { P.act = a; P.at = k; };
        const dash = (a, b) => { if (s < a || s > b) return; const u = (s - a) / (b - a), x = lerp(g.x0, front, u); f.dist += Math.abs(x - f.x); f.run = s < b; f.x = x; f.y = lerp(0, baseY(front), clamp(u * 4 - 3, 0, 1)); if (s % 6 === 0) P.bits.dust(f.x - 12, 0, 1); if (s === b) { f.home = 1; } };
        if (g.k === 'rocket') {
            if (at(1)) say(f, '어딜 그냥 가~!', 34); f.jit = s > 8 && s < 38;
            if (at(38)) { Snd.play('fart'); pop('뿌웅~!', f.x, -52, { big: UI.logo('뿌웅~!', { up: 1, hex: '#FFC83A', side: '#8A4A12' }), life: 58 }); P.shake = 8; act('hurt'); }
            if (s >= 38 && s <= 78) {
                const u = (s - 38) / 40; f.x = lerp(g.x0, front, u); f.y = lerp(0, baseY(front), u) - Math.sin(u * Math.PI) * (P.ride === 'house' ? 116 : P.ride ? 92 : 80); f.mood = 'happy';
                if (s % 2 === 0) P.bits.add({ k: 'dust', x: f.x - 16, y: f.y - 14, vx: -0.9 - Math.random() * 0.8, vy: 0.2 + Math.random() * 0.5, life: 30, r: 2.4 + Math.random() * 2, hex: s % 4 ? '#C8F06A' : '#F2E88A' });
                if (at(78)) { f.home = 1; P.shake = 10; Snd.play('land'); P.bits.dust(f.x, f.y, 9, 0.3); say(f, '짠! 방귀 로켓이지롱~', 54); }
            }
            g.end = 126;
        } else if (g.k === 'cake') {
            if (at(1)) say(f, '잠깐! 이거 먹을래?', 44);
            if (at(30)) { Snd.play('pop'); P.treat = { x: f.x, y: -30 }; }
            if (s >= 30 && s <= 60) { const u = (s - 30) / 30; P.treat.x = lerp(g.x0, front - 36, u); P.treat.y = lerp(-20, baseY(front - 36), u) - Math.sin(u * Math.PI) * (P.ride === 'house' ? 110 : 84); if (at(60)) { Snd.play('pick'); P.bits.sparks(P.treat.x, P.treat.y - 14, 9, '#FFF0A8', 1.8); } }
            if (at(64)) { act('cheer'); say('cream', '앗, 케이크다!', 46); }
            dash(70, 106); if (at(108)) { act('idle'); say(f, '문제 풀면 네 거야!', 48); } g.end = 154;
        } else if (g.k === 'bell') {
            if (s < 14) { f.x = lerp(g.x0, P.x - 54, s / 14); f.dist += 2; f.run = 1; } else if (at(14)) { f.run = 0; g.x0 = f.x; }
            if (at(16)) { Snd.play('bell'); say(f, '띵동~ 택배 왔어요!', 46); P.bits.sparks(P.x - 22, -34, 5, '#FFF0A8', 1.2); }
            if (at(48)) { act('hurt'); say('mount', '네~ 나가요!', 44); } if (s > 48 && s < 104) P.at = 0;                      // 문을 활짝 연 채로
            dash(66, 104); if (at(106)) { act('idle'); Snd.play('pop'); say(f, '단어 문제 배달이요!', 48); } g.end = 152;
        } else if (g.k === 'tickle') {
            if (s < 14) { f.x = lerp(g.x0, P.x - 46, s / 14); f.dist += 2; f.run = 1; } else if (at(14)) { f.run = 0; g.x0 = f.x; }
            if (at(14)) say(f, '간질간질~', 56); f.jit = s > 14 && s < 72;
            if (at(20)) act('cheer'); if (at(26)) say('mount', '라룩룩룩! 간지러워!', 46); if (s > 16 && s < 72 && s % 13 === 0) { Snd.play('giggle'); P.bits.sparks(P.x - 34, -20, 2, '#FFB0D0', 1); }
            dash(76, 112); if (at(114)) { act('idle'); say(f, '간지럼 작전 성공!', 46); } g.end = 158;
        } else {
            if (at(1)) { Snd.play('slip'); act('hurt'); say('cream', '어어어~ 미끌미끌!', 50); }
            if (s < 50) { v = 3 * (1 - s / 50); if (s % 5 === 0) P.bits.dust(P.x - 8, 0, 1); g.peel.x += v; if (P.act === 'hurt') P.at = 9 + (s >> 3 & 1) * 5; }
            dash(18, 66); if (at(68)) { act('idle'); say(f, '잡았다! 아니… 잡아 줬다!', 54); } g.end = 120;
        }
        if (f.home) { f.x = front + v; f.flip = false; f.run = 0; }
        // 3) 다 같이 웃고 보너스 문제로
        if (s === g.end) { act('cheer'); f.mood = 'happy'; g.line = LAUGH[g.k]; g.says = []; Snd.play('laugh'); pop('하하하!', 0, -(P.ride === 'house' ? 118 : P.ride ? 88 : 66), { dx: 0, c: Txt.GOLD, life: 62 }); }
        if (s === g.end + 18) pop('헤헤헤!', f.x, f.y - 62, { c: Txt.ICE, life: 46 });
        if (s >= g.end + 70) { P.state = 'quiz'; P.g = null; f.mood = null; ask(f); return 0; }
        return v;
    }
    // ---------- 단어 문제 ----------
    function meet(f) {
        P.act = 'idle'; P.at = 0;
        if (f.t === 'boss' && !f.met) { f.met = true; return go(() => { const keep = P; playScene(Scenes.bossIntro, () => { P = keep; mode = 'play'; fadeA = 1; fadeTo = 0; P.state = 'quiz'; ask(f); }, P.ride); }); }
        // 부딪히면 도둑이 폴짝 물러나 마주 선다
        if (f.t === 'mob') { P.met++; f.back = { a: f.x, b: P.x + (P.ride ? 112 : 92), t: 0 }; Snd.play('hit'); P.shake = 8; P.bits.sparks((P.x + f.x) / 2 + 6, -24, 9, '#FFF0A8', 2); }
        P.state = 'quiz'; ask(f);
    }
    function ask(f) {
        const units = unitsFor(P.n), pool = G.wrong.filter(w => !P.q || w.english !== P.q.word); let w = null, review = false;
        if (pool.length && Math.random() < reviewRate(P.n)) { w = pool[Math.floor(Math.random() * pool.length)]; review = true; }
        for (let i = 0; !w || (!review && P.q && w.english === P.q.word && i < 8); i++) w = words.getRandomWord(units);
        const m = words.generateMultipleChoiceFor(w, review ? UNITS : units);
        P.q = { f, word: m.question, pos: w.pos, info: w, choices: m.choices.map(UI.plain), correct: m.correctIndex, picked: -1, state: 'ask', t: 0, review, name: f.t === 'boss' ? '알파벳 대마왕' : f.ch + ' 도둑', hp: f.hp, maxHp: f.max, bonus: f.bonus }; P.act = 'idle'; bakeMagic();
    }
    const brief = s => UI.plain(s).replace(/^1\. /, '').split(/, | 2\. /)[0];                       // 여러 뜻 가운데 첫 번째만
    const onQuiz = {
        pick(i) { const q = P && P.q; if (q && q.state === 'ask' && i < q.choices.length) { q.picked = i; Snd.play('select'); } },
        submit() {
            const q = P && P.q; if (!q || q.state !== 'ask' || P.qs < 1) return; if (q.picked < 0) { P.pops = P.pops.filter(p => p.id !== 'need'); pop('답을 먼저 골라요', 0, -100, { lx: 36, c: Txt.GOLD, id: 'need' }); return; }
            G.total++; q.t = 0; P.at = 0;
            if (q.picked === q.correct) {
                q.state = 'right'; G.right++; G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo); const gain = (20 + Math.min(G.combo - 1, 5) * 5) * (G.shark ? 2 : 1); G.score += gain; P.act = 'attack'; Snd.play('right');
                const i = G.wrong.findIndex(w => w.english === q.word); if (q.f.t === 'mob' && !G.abc.includes(q.f.ch)) { G.abc += q.f.ch; q.got = 1; }
                if (i >= 0) { const [w] = G.wrong.splice(i, 1); G.grads++; G.gradW = [...G.gradW.filter(e => e[0] !== w.english), [w.english, brief(w.korean)]].slice(-6); pop('오답 노트에서 졸업!', 0, -100, { lx: 36, c: Txt.POISON, life: 74 }); }
                pop('+' + gain, 0, -100, { lx: 36, c: Txt.GOLD }); if (G.combo > 1) pop(G.combo + ' 콤보!', 0, -84, { lx: 36, c: Txt.FIRE });
            } else {
                q.state = 'wrong'; G.combo = 0; P.act = 'idle'; Snd.play('wrong'); if (!G.wrong.some(w => w.english === q.word)) G.wrong.push(q.info); if (!G.missed.some(w => w.english === q.word)) G.missed.push(q.info);
            }
            save();
        },
        next() { const q = P && P.q; if (!q) return; if (q.state === 'wrong' && q.t > 46 && G.hp > 0) { Snd.play('tap'); ask(q.f); } }
    };
    function quizTick() {
        const q = P.q, f = q.f; if (fadeThen) return; q.t++; if (q.state === 'ask') bakeSome(3);
        if (f.back) { const b = f.back, u = Math.min(1, ++b.t / 18); f.x = lerp(b.a, b.b, u * (2 - u)); f.y = -Math.sin(u * Math.PI) * 16; if (u >= 1) { f.y = 0; f.back = null; } }
        if (q.state === 'right') {
            if (q.t === 14) Snd.play('hit');
            q.ball = q.t >= 14 && q.t < 28 ? (q.t - 14) / 14 : -1; if (q.ball >= 0 && q.t % 2 === 0) P.bits.sparks(lerp(P.x + 24, f.x, q.ball), ballY(f, q.ball), 1, '#FF9AC8', 0.5);
            if (q.t === 28) {
                f.hp--; q.hp = f.hp; P.shake = 12; Snd.play('boom'); P.bits.boom(f.x, f.t === 'boss' ? -60 : -24, 'fire', f.t === 'boss' ? 1.5 : 1.1); P.bits.sparks(f.x, -30, 12);
                if (f.t === 'mob') { f.st = 'dead'; f.vy = -6; f.spin = 0; const reward = G.shark ? 100 : 50; G.score += reward; pop('+' + reward, f.x, -60, { c: Txt.GOLD }); if (q.got) pop(`알파벳 ${f.ch} 모았다! ${G.abc.length}/26`, 0, -132, { lx: 36, c: Txt.ICE, life: 66 }); const k = f.bonus ? 8 : 4; for (let i = 0; i < k; i++) P.bits.snack(f.x, -20, Math.floor(Math.random() * 8), -1.4 - i * 0.7 * 4 / k, -3.4 - (i % 4) * 0.5); G.snacks += k; if (f.bonus) pop('보너스 간식 두 배!', 0, -116, { lx: 36, c: Txt.POISON, life: 70 }); if (P.treat) { P.bits.sparks(P.treat.x, P.treat.y - 14, 12, '#FFB0D0', 2.4); P.treat = null; } }
                else { f.mood = 'hurt'; G.score += 20; }
            }
            if (q.t === 34) { P.act = 'cheer'; P.at = 0; }
            if (f.t === 'boss' && q.t === 74) f.mood = 'angry';
            if (q.t === 78) {
                if (G.combo >= MAGIC && !G.shark) { q.t = 77; return go(startMagic); }
                if (f.t === 'mob') { P.state = 'run'; P.act = 'run'; }
                else if (f.hp <= 0) { G.score += 100; go(finale); }
                else if (f.hp === 3 && !f.mid) { f.mid = true; go(() => { const keep = P; playScene(Scenes.bossMid, () => { P = keep; mode = 'play'; fadeA = 1; fadeTo = 0; ask(f); }, P.ride); }); }
                else ask(f);
            }
        } else if (q.state === 'wrong') {
            f.lunge = q.t < 40 ? Math.sin(Math.min(1, q.t / 26) * Math.PI) * (f.t === 'boss' ? 26 : f.x - P.x - half() - 26) : 0; if (f.t === 'boss') f.mood = q.t < 30 ? 'wind' : 'angry';
            if (q.t === 14) {
                const house = P.ride === 'house', d = hurtBy(P, f); G.hp = Math.max(0, G.hp - d); P.act = 'hurt'; P.at = 0; P.shake = 14; Snd.play('hit'); P.bits.sparks(P.x + 14, -34, 8, '#FF7A7A'); pop('-' + d, 0, -100, { lx: 36, c: Txt.FIRE }); if (G.shark) slip(); save(); if (f.bonus) { if (!P.toldB) { P.toldB = 1; pop('괜찮아, 조금만 아파!', 0, -84, { lx: 36, c: Txt.ICE, life: 90 }); } } else if (house && !P.toldH) { P.toldH = 1; pop('화이트하우스가 막아 줬어!', 0, -84, { lx: 36, c: Txt.ICE, life: 90 }); }
            }
            if (q.t === 44) { P.act = 'idle'; P.at = 0; }
            if (G.hp <= 0 && q.t === 100) go(gameOver);
        }
    }
    const ballY = (f, u) => lerp(-40, f.t === 'boss' ? -60 : -26, u) - Math.sin(u * Math.PI) * 16;

    function stageClear() { if (P.want !== null) { G.ride = P.want; P.want = null; } P.state = 'clear'; P.clear = 1; P.healed = G.hp < 100; G.hp = Math.min(100, G.hp + 20); Snd.play('clear'); save(); }
    function nextStage() { go(() => toCard(P.n + 1)); }
    const seenEnds = () => store.get('endings', []);
    function finale() {
        const perfect = G.total > 0 && G.right === G.total && !G.dodged; keeping = false; store.set('save', { ...G, v: 2, at: null, done: true }); record(true);         // 엔딩을 보다가 꺼도 엔딩부터 이어진다
        const id = Endings.pick(G, seenEnds());
        const kept = { snacks: G.snacks, ride: G.ride, shark: G.shark, falls: G.falls, grads: G.grads, words: G.gradW.slice(0, 12), missing: Endings.missing(G, seenEnds()) };      // 앨범에서 그때 모습 그대로 다시 보려고 남긴다
        playScene(Endings.play, () => { store.del('save'); store.set('endings', [...new Set([...seenEnds(), id, ...(perfect ? ['cake'] : [])])]); store.set('album', { ...store.get('album', {}), [id]: kept, ...(perfect ? { cake: kept } : {}) }); R = { kind: 'win', perfect, age: 0 }; mode = 'result'; page = 0; fadeA = 1; fadeTo = 0; }, { ...kept, id, perfect, words: G.gradW });
    }
    function gameOver() { record(false); keeping = false; store.set('save', { ...again(), v: 2, at: null }); R = { kind: 'over', age: 0 }; mode = 'result'; page = 0; P = null; fadeA = 1; fadeTo = 0; Snd.play('over'); }
    function retry() { G = again(); R = null; toCard(G.stage); }
    function record(win) { const L = store.get('records', []).filter(r => r.id !== G.id); L.push({ id: G.id, score: G.score, stage: G.stage, acc: accuracy(), snacks: G.snacks, win, shark: G.shark, at: Date.now() }); L.sort((a, b) => b.score - a.score); store.set('records', L.slice(0, 5)); }
    function quit() { save(); if (P && G && G.total) record(false); go(toTitle); }

    // ============================================================
    // 그리기
    // ============================================================
    const g_ = () => Display.g;
    function drawPlay(g) {
        const hx = Math.round(P.hx), scroll = P.x - P.hx, sh = P.shake > 0 ? Math.round(Math.sin(T * 2.3) * Math.min(4, P.shake * 0.4)) : 0, oy = fy() + FEET, sx = x => Math.round(x - scroll);
        g.save(); g.translate(sh, -P.lift); World.render(g, P.theme, scroll, T, W, H, fy());
        const vis = P.objs.filter(o => o.x > scroll - 90 && o.x < scroll + W + 100);
        // 도착 깃발
        const ex = sx(P.end); if (P.n < LAST && ex < W + 60) goalFlag(g, ex + 40, oy - 8);
        for (const o of vis) { const x = sx(o.x); if (o.t === 'ob') GFX.shadow(g, x, oy, o.w / 2 + 3, 0.3); else if (o.t === 'snack') { if (!o.got) GFX.shadow(g, x, oy, 5, 0.18); } else GFX.shadow(g, x - (o.lunge || 0), oy, o.t === 'boss' ? 44 : 15, 0.34); }
        for (const o of vis) if (o.t === 'ob') GFX.spr(g, Mobs.obstacle(o.k), sx(o.x), oy);
        // 뒤따르는 친구
        if (P.sw) drawSwap(g, hx, oy);
        else {
            for (const c of P.comps.slice().reverse()) { const air = c.y < 0 && c.vy !== 0, act = air ? 'jump' : c.v > 0.4 ? 'run' : P.act === 'cheer' ? 'cheer' : 'idle'; GFX.shadow(g, sx(c.x), oy, 26, 0.3); GFX.spr(g, Heroes.frame(c.id, act, air ? (c.vy < -1.4 ? 0 : c.vy < 1.4 ? 1 : 2) : act === 'run' ? Heroes.stride(c.id, c.dist, 'run') : Math.floor(P.at / (act === 'cheer' ? 5 : 9))), sx(c.x), oy + Math.round(c.y)); }
            drawHero(g, hx, oy);
        }
        for (const o of vis) {
            const x = sx(o.x);
            if (o.t === 'snack') { if (!o.got) GFX.spr(g, Mobs.snack(o.k), x, oy + Math.round(o.y + Math.sin(T * 0.07 + o.ph) * 2)); }
            else if (o.t === 'mob') { const wk = (o.st === 'walk' && P.state !== 'quiz') || o.run; GFX.spr(g, Mobs.letter(o.ch, wk ? o.dist / (4 * Mobs.MOB_S) * 8 : o.st === 'dead' ? 2 : Math.floor(T / 9) % 8, o.st === 'dead' ? 'dead' : P.q && P.q.f === o && P.q.state === 'wrong' && P.q.t > 30 ? 'happy' : o.mood || 'angry'), x - Math.round(o.lunge || 0) + (o.jit ? (T & 2 ? 1 : -1) : 0), oy + Math.round(o.y), o.st === 'passed' ? o.age > 10 : o.st === 'gag' && o.flip); if (o.st === 'passed' && o.age > 10 && o.age < 90) UI.emote(g, '?', x, oy - 54, o.age - 10); }
            else if (o.t === 'boss') GFX.spr(g, Mobs.boss(T / 7, o.mood, bossK()), x - Math.round(o.lunge || 0) + (o.mood === 'hurt' ? (T & 2 ? 1 : -1) : 0), oy);
        }
        if (P.g && P.g.peel) GFX.spr(g, Mobs.banana(), sx(P.g.peel.x), oy + Math.round(P.g.peel.y)); if (P.treat) GFX.spr(g, Mobs.treat(), sx(P.treat.x), oy + Math.round(P.treat.y));
        if (P.q && P.q.ball >= 0 && P.state === 'quiz') { const u = P.q.ball; GFX.light(g, sx(lerp(P.x + 24, P.q.f.x, u)), oy + ballY(P.q.f, u), 14, '#FFB05A', 0.8); GFX.spr(g, G.shark ? Shark.star(T >> 2) : Mobs.pingball(), sx(lerp(P.x + 24, P.q.f.x, u)), oy + ballY(P.q.f, u)); }
        P.bits.draw(g, -scroll, oy);
        g.restore();
        World.overlay(g, P.theme, scroll, T, W, H, H + 8 + Math.round(P.qs * 40));
        const put = []; for (const p of P.pops) {
            const up = Math.round(Math.min(p.age, 14) * 1.1), a = p.life - p.age < 10 ? (p.life - p.age) / 10 : 1, tw = p.big ? p.big.width / 2 + 2 : Txt.width(p.text, 'L') / 2 + 6, x = clamp(p.lx !== undefined ? hx + p.lx + tw : p.dx === undefined ? sx(p.x) : hx + p.dx, tw, W - tw);
            let y = Math.max(UI.BAR + 5, oy - P.lift + p.y - up); for (let k = 0; k < 6; k++) { const q = put.find(q => Math.abs(q.x - x) < q.w + tw - 6 && Math.abs(q.y - y) < 21); if (!q) break; y = q.y + 21; }
            put.push({ x, y, w: tw }); if (p.big) { g.globalAlpha = a; GFX.spr(g, p.big, x, y + 8); g.globalAlpha = 1; continue; } if (p.text.length > 6) { g.globalAlpha = a * 0.72; g.fillStyle = '#160E30'; g.fillRect(Math.round(x - tw), y - 2, Math.round(tw * 2), 18); g.fillRect(Math.round(x - tw) - 1, y - 1, Math.round(tw * 2) + 2, 16); g.globalAlpha = 1; } Txt.draw(g, p.text, x, y, { font: 'L', align: 'center', color: p.c || '#FFFFFF', line: UI.INK, alpha: a });
        }
        const run = P.state === 'run';
        if (P.g) {
            const top = P.ride === 'house' ? 116 : P.ride ? 86 : 66; for (const q of P.g.says) { const m = q.who === P.g.f; UI.speech(g, q.text, m ? sx(q.who.x) : hx + (q.who === 'mount' && P.ride === 'kiwi' ? 16 : 0), oy + (m ? Math.round(q.who.y) - 54 : Math.round(P.y) - top), W, q.age); }
            if (P.g.line) UI.caption(g, P.g.line, W, UI.BAR + 7, { color: '#FFFFFF' });
        }
        if (P.hint > 0 && run && !P.q) { if (Math.floor(T / 20) % 4) UI.caption(g, '화면을 누르면 점프!', W, Math.round(H * 0.3) + 27, { color: '#FFFFFF' }); }
        else if (P.blocked && run && Math.floor(T / 16) % 3) UI.caption(g, '점프!', W, Math.round(H * 0.36), { color: '#FFFFFF' });
        if (P.intro < 130 && !P.sw && run) { const a = clamp(Math.min(P.intro / 10, (130 - P.intro) / 14), 0, 1), L = UI.logo(P.back ? '이어서 출발!' : World.name(P.n), { up: 1 }); g.globalAlpha = a; GFX.spr(g, L, W / 2, Math.round(H * 0.3 - (1 - a) * 12)); g.globalAlpha = 1; }
        if (run && P.friends.length && P.qs === 0) {
            const tip = !G.chosen && G.tips < 3 && P.intro > 150 && P.intro < 420; if (tip && P.intro === 151) G.tips++;
            UI.chips(g, ['', ...P.friends], P.sw ? P.sw.to : P.ride, P.want, T, tip, paused || fadeThen ? null : choose, G.shark);
        }
        // 처음 두 번은 첫 도둑이 다가올 때 알려 준다
        if (run && !P.q && !P.sw && (P.tipD || G.dodgeTip < 2) && !(P.friends.length && !G.chosen && P.intro < 420)) {
            const m = P.objs.find(o => o.t === 'mob' && o.st === 'walk');
            if (m && m === P.objs.find(o => o.t === 'mob') && m.x - P.x < 270 && !P.objs.some(o => o.t === 'ob' && o.x > P.x && o.x < m.x)) { if (!P.tipD) { P.tipD = 1; G.dodgeTip++; } g.save(); if (P.friends.length) g.translate(clamp(Math.round(240 - W / 2), 0, 62), 0); UI.caption(g, '부딪히면 단어 문제, 점프하면 피하기!', W, UI.BAR + 23, { color: '#FFFFFF', font: 'r' }); g.restore(); }
        }
        if (P.clear > 10) { const p = clamp((P.clear - 10) / 12, 0, 1), L = UI.logo('STAGE ' + P.n + ' CLEAR!', { up: 1, hex: '#7AE04A', side: '#1E6A3A' }); GFX.spr(g, L, W / 2, Math.round(H * 0.32 - (1 - p) * 70)); if (P.clear > 40) UI.caption(g, P.healed ? '하트가 회복됐어요!' : '하트가 가득! 최고예요', W, Math.round(H * 0.32) + 24, { color: '#FFFFFF' }); }
        if (P.q && P.qs > 0) { const e = P.qs * P.qs * (3 - 2 * P.qs), off = Math.round((1 - e) * (UI.quizBox(W, H).h + 4)); g.save(); g.translate(0, off); UI.quiz(g, P.q, G, W, H, T, P.qs >= 1 && !paused && !fadeThen ? onQuiz : null); g.restore(); }
        const last = P.n === LAST && P.q && P.q.f.t === 'boss';
        if (!(P.g && P.g.line)) UI.streak(g, G, W, T, last);
        UI.hud(g, { hp: G.hp, stage: P.n, unit: unitLabel(P.n), score: G.score, snacks: G.snacks, prog: P.x / P.end, boss: last }, W, T, paused || fadeThen ? null : pause);
    }
    function drawHero(g, hx, oy) {
        const id = heroId(P.ride), live = P.state === 'run' || P.state === 'gag', air = live && (P.y < P.floor0 || P.vy < 0), act = P.stun ? 'hurt' : air ? 'jump' : P.state === 'gag' && P.g.s < 0 ? 'run' : P.state === 'run' ? (P.v > 0.2 ? 'run' : 'idle') : P.state === 'clear' && P.clear < 24 ? 'run' : P.act;
        const i = act === 'jump' ? (P.vy < -1.4 ? 0 : P.vy < 1.4 ? 1 : 2) : act === 'run' ? Heroes.stride(id, P.dist, 'run') : act === 'attack' ? Math.min(6, Math.floor(P.at / 4.4)) : act === 'hurt' ? Math.min(2, Math.floor(P.at / 9)) : Math.floor(P.at / (act === 'cheer' ? 5 : 9));
        GFX.shadow(g, hx, oy, (P.ride === 'house' ? 30 : P.ride ? 26 : 13) * clamp(1 + P.y / 170, 0.45, 1), 0.36); GFX.spr(g, Heroes.frame(id, act, i), hx, oy + Math.round(P.y));
        if (P.ride === 'house' && T % 24 === 0) P.bits.puff(P.x - 16, P.y - 66, 1);
    }
    // 갈아타기: 새 탈것이 앞으로 나오고 크림이가 폴짝 뛰어 옮겨 탄다
    function drawSwap(g, hx, oy) {
        const S = P.sw, u = clamp(S.t / 40, 0, 1), e = u * u * (3 - 2 * u), seat = r => r === 'house' ? -46 : r ? -10 : 0, arc = Math.sin(u * Math.PI);
        for (const q of S.items.slice().sort((p, r) => (p.id === S.to) - (r.id === S.to))) {
            const off = lerp(q.a, q.b, e), moved = Math.abs(q.a - q.b) > 4, y = lerp(q.ya, q.yb, e) - (S.near && moved ? arc * 34 : 0), act = S.near ? (moved && u > 0.08 && u < 0.92 ? 'jump' : 'idle') : 'run';
            GFX.shadow(g, hx + off, oy, 28, 0.34); GFX.spr(g, Heroes.frame(q.id, act, act === 'run' ? Heroes.stride(q.id, P.dist + off, 'run') : act === 'jump' ? (u < 0.4 ? 0 : u < 0.6 ? 1 : 2) : 0), Math.round(hx + off), oy + Math.round(y));
        }
        GFX.spr(g, Heroes.frame(heroId(''), 'jump', u < 0.35 ? 0 : u < 0.65 ? 1 : 2), hx - 2, oy + Math.round(lerp(seat(S.from), seat(S.to), u) - arc * 44));
    }
    function goalFlag(g, x, y) { const c = '#C8CCE0'; g.fillStyle = UI.INK; g.fillRect(x - 2, y - 74, 5, 76); g.fillStyle = c; g.fillRect(x - 1, y - 73, 3, 74); for (let i = 0; i < 40; i++) { const w = Math.round(Math.sin(i * 0.2 - T * 0.12) * 2); for (let j = 0; j < 4; j++) { g.fillStyle = ((i >> 3) + j) & 1 ? '#FFFFFF' : '#2A2450'; g.fillRect(x + 2 + i, y - 72 + j * 6 + w, 1, 6); } } g.fillStyle = '#FFC83A'; g.fillRect(x - 2, y - 78, 5, 5); }

    // 이동 지도
    function drawCard(g) {
        const n = card.n, right = (n - 1) % 20 < 5 || n > 15, er = Math.round(clamp(H * 0.135, 32, 42)), ex = right ? W - Math.max(er + 8, W * 0.12) : Math.max(er + 8, W * 0.12); g.fillStyle = '#120D2A'; g.fillRect(0, 0, W, H); for (let i = 0; i < 60; i++) { g.fillStyle = hash(i, 3) > 0.7 ? '#FFE9B0' : '#8A7AC8'; if (Math.sin(T * 0.04 + i * 2) > -0.4) g.fillRect(Math.floor(hash(i, 1) * W), Math.floor(hash(i, 2) * H), 1, 1); }
        Earth.spin(g, ex, Math.max(er + 8, H * 0.2), er, T);                                                        // 크림이가 서 있는 쪽을 피해 반대편에 뜬 지구
        const L = UI.logo('STAGE ' + n, { up: 1 }); const ty = Math.round(H * 0.1) + 2; GFX.spr(g, L, W / 2, ty); Txt.draw(g, World.name(n), W / 2, ty + 20, { font: 'L', align: 'center', color: '#FFFFFF', line: UI.INK });
        const sub = n === LAST ? '배운 단어 총정리! 알파벳 대마왕이 기다린다' : n > UNITS.length ? '배운 단어가 모두 섞여 나와요' : unitLabel(n) + ' 단어를 배워요'; Txt.draw(g, card.at ? '멈춘 곳부터 이어서 달려요!' : sub, W / 2, ty + 39, { font: 'b', align: 'center', color: Txt.ICE, line: UI.INK });
        Txt.draw(g, n === LAST ? '지금대로면: ' + Endings.label(Endings.pick(G, seenEnds())) : `모은 알파벳 ${G.abc.length}/26`, W / 2, ty + 56, { font: 'b', align: 'center', color: Txt.GOLD, line: UI.INK });
        const pw = Math.min(W - 60, 460), x0 = (W - pw) / 2, y0 = Math.max(Math.round(H * 0.61), ty + 127), gap = Math.min(70, H - y0 - 34), at = i => { const r = Math.floor((i - 1) / 10), c = (i - 1) % 10; return [Math.round(x0 + (r ? 9 - c : c) / 9 * pw), Math.round(y0 + r * gap + Math.sin(i * 1.3) * 4)]; };
        for (let i = 1; i < LAST; i++) { const [a, b] = at(i), [c, d] = at(i + 1), k = Math.max(Math.abs(c - a), Math.abs(d - b)) / 6; for (let q = 0; q <= k; q++) { g.fillStyle = i < n ? '#FFC83A' : '#4A4080'; g.fillRect(Math.round(lerp(a, c, q / k)) - 1, Math.round(lerp(b, d, q / k)), 3, 2); } }
        for (let i = 1; i <= LAST; i++) { const [x, y] = at(i), r = i === LAST ? 15 : i === n ? 14 : 12; if (i === n) { const c = UI.disc(r + 2, Math.floor(T / 14) % 2 ? '#FFE27A' : '#FFB62A'); g.drawImage(c, x - (c.width >> 1), y - (c.height >> 1)); }
            Earth.draw(g, x, y, r, { lon: Earth.KOREA - (i - 1) * 36, tone: i === LAST ? 'fire' : i <= n ? 'day' : 'night' }); Txt.draw(g, String(i), x, y + r + 1, { font: 'b', align: 'center', color: i === n ? '#FFE27A' : i < n ? '#FFFFFF' : '#A89CE0', line: '#120D2A' }); }
        const [px, py] = n > 1 && !card.at ? [0, 1].map(k => lerp(at(n - 1)[k], at(n)[k], clamp((card.age - 16) / 40, 0, 1))) : at(n), walk = n > 1 && !card.at && card.age > 16 && card.age < 56; GFX.spr(g, Heroes.frame(heroId(''), walk ? 'walk' : 'cheer', Math.floor(card.age / 5)), Math.round(px), Math.round(py) - 13, n > 11 || (n > 10 && walk));
    }

    // 성적표와 게임 오버
    const grade = a => a >= 95 ? ['S', '영어 슈퍼 천재', '#FFC72E'] : a >= 85 ? ['A', '영어 마법사', '#FF7AB0'] : a >= 70 ? ['B', '영어 용사', '#4BA3F0'] : a >= 50 ? ['C', '영어 탐험가', '#5AC24E'] : ['D', '영어 새싹', '#8AC85A'];
    const clock = f => { const s = Math.floor(f / 60); return Math.floor(s / 60) + '분 ' + String(s % 60).padStart(2, '0') + '초'; };
    function drawResult(g) {
        const win = R.kind === 'win'; World.render(g, win ? 'cloud' : 'village', 330 + (win ? T * 0.2 : 0), T, W, H, fy()); UI.dim(g, W, H, win ? 0.3 : 0.55);
        const L = UI.logo(win ? '성적표' : '아쉬워요!', { up: 1, hex: win ? undefined : '#FF7A6A' }); GFX.spr(g, L, W / 2, 27);
        const y = 50, h = H - y - 44, lw = Math.min(196, Math.floor((W - 18) * 0.44)), x = Math.round((W - Math.min(W - 12, 580)) / 2), rw = Math.min(W - 12, 580) - lw - 6;
        UI.panel(g, x, y, lw, h, 'navy'); UI.panel(g, x + lw + 6, y, rw, h, 'paper');
        const acc = accuracy(), gr = grade(acc), rows = [['점수', String(G.score)], ['정답률', acc + '% (' + G.right + '/' + G.total + ')'], ['최고 콤보', G.maxCombo + ' 콤보'], ['되찾은 간식', G.snacks + '개'], win ? ['플레이 시간', clock(G.frames)] : ['도착한 곳', 'STAGE ' + G.stage]];
        let yy = y + 10; if (win) { const c = UI.disc(17, gr[2]); g.drawImage(c, x + 12, yy); Txt.draw(g, gr[0], x + 30, yy + 11, { font: 'L', align: 'center', scale: 1, color: '#FFFFFF', line: '#3A1A2A' }); Txt.draw(g, '오늘의 등급', x + 56, yy + 2, { font: 'r', color: '#B8B0E8' }); Txt.draw(g, gr[1], x + 56, yy + 17, { font: 'L', color: Txt.GOLD, line: UI.INK }); yy += 44; } else { GFX.spr(g, Heroes.frame(heroId(''), 'sad', Math.floor(T / 16)), x + (G.shark ? 29 : 26), yy + 66); const tx = x + (G.shark ? 60 : 52); Txt.draw(g, '괜찮아,', tx, yy + 14, { font: 'L', color: '#FFFFFF', line: UI.INK }); Txt.draw(g, '다시 하면 돼!', tx, yy + 33, { font: 'L', color: '#FFFFFF', line: UI.INK }); yy += 74; }
        const step = clamp(Math.floor((y + h - 8 - yy) / rows.length), 13, 20); rows.forEach(([a, b], i) => { Txt.draw(g, a, x + 12, yy + i * step, { font: 'b', color: '#B8B0E8', line: UI.INK }); Txt.draw(g, b, x + lw - 12, yy + i * step, { font: 'b', align: 'right', color: '#FFFFFF', line: UI.INK }); });
        // 다시 볼 단어
        const wx = x + lw + 18, ww = rw - 24, list = G.missed, items = list.map(w => { const e = Txt.width(w.english, 'b') + 8; return { w, L: Txt.wrap(UI.plain(w.korean), ww - Math.max(e, 78), 'r').slice(0, 2), e: Math.max(e, 78) }; });
        Txt.draw(g, list.length ? '다시 볼 단어' : win ? '모든 문제를 맞혔어요' : '다시 볼 단어', wx, y + 9, { font: 'b', color: '#8A3A1A' }); g.fillStyle = '#C99A5A'; g.fillRect(wx, y + 24, ww, 1);
        const pages = [[]]; let used = 0; for (const it of items) { const q = it.L.length * 13 + 4; if (used + q > h - 38 && pages[pages.length - 1].length) { pages.push([]); used = 0; } pages[pages.length - 1].push(it); used += q; }
        page = page % pages.length; let qy = y + 29; for (const it of pages[page]) { Txt.draw(g, it.w.english, wx, qy, { font: 'b', color: '#2456B8' }); it.L.forEach((l, i) => Txt.draw(g, l, wx + it.e, qy + i * 13, { font: 'r', color: '#3A2A1A' })); qy += it.L.length * 13 + 4; }
        if (!list.length && win) { const cx = x + lw + 6 + rw / 2, more = G.dodged > 0, cy = y + h / 2 - (more ? 14 : 0); GFX.spr(g, Mobs.trophy(), cx, cy + 38); Txt.draw(g, '완벽해요!', cx, cy + 44, { font: 'L', align: 'center', color: '#C8502A' });
            if (more) { Txt.draw(g, '다음에는 도둑도 안 피하면', cx, cy + 65, { font: 'r', align: 'center', color: '#6A4A3A' }); Txt.draw(g, '만점 케이크가 나와요!', cx, cy + 79, { font: 'b', align: 'center', color: '#B02848' }); } }
        if (pages.length > 1) UI.button(g, 'page', `다음 장 ${page + 1}/${pages.length}`, x + lw + rw - 84, y + 4, 82, 19, 'gold', () => { page++; Snd.play('tap'); }, { color: '#6A2A08', line: '#FFF0B0' });
        const by = H - 38, live = !fadeThen && R.age > 30;
        if (win) { const on = live && !menu; UI.button(g, 'ends', endsLabel(), W / 2 - 146, by, 132, 32, 'violet', on && (() => openAlbum('result')), { font: 'b' }); UI.button(g, 'home', '처음 화면으로', W / 2 - 4, by, 150, 32, 'green', on && (() => go(toTitle)), { font: 'L' }); }
        else { UI.button(g, 'retry', '이 스테이지 다시 도전', W / 2 - 138, by, 190, 32, 'green', live && (() => go(retry)), { font: 'L' }); UI.button(g, 'home', '처음 화면', W / 2 + 64, by + 4, 74, 24, 'steel', live && (() => go(toTitle))); }
    }

    // ---------- 10문제 연속 정답 변신 ----------
    // 문제를 읽는 동안과 이동 지도에서 조금씩 미리 구워 두어 장면이 끊기지 않게 한다
    let bake = [], baked = '';
    function bakeMagic() {
        const key = [W, H, friendsAt(G.stage).join()].join(); if (baked === key) return; baked = key; bake = Transform.jobs(W, H);
        for (const r of ['', ...friendsAt(G.stage)]) for (const [a, k] of ACTS) for (let i = 0; i < Math.min(k, Heroes.frames('shark' + (r ? '+' + r : ''), a)); i++) bake.push(() => Heroes.frame('shark' + (r ? '+' + r : ''), a, i));
    }
    function bakeSome(ms) { const t0 = performance.now(); while (bake.length && performance.now() - t0 < ms) bake.shift()(); }
    const CUES = [[0, 'magic'], [Transform.T.wrap, 'swish'], [Transform.T.close, 'swish'], [Transform.T.cuts, 'pick'], [Transform.T.cuts + 42, 'pick'], [Transform.T.cuts + 84, 'pick'], [Transform.T.bloom, 'bloom'], [Transform.T.pose, 'clear']];
    function startMagic() { bakeMagic(); magic = { t: 0, keep: P }; P = null; mode = 'magic'; fadeA = 1; fadeTo = 0; }
    function updateMagic() {
        if (bake.length) { fadeA = 1; bakeSome(12); return; }
        for (const [t, s] of CUES) if (t === magic.t) Snd.play(s); if (++magic.t >= Transform.LEN) go(endMagic);
    }
    function endMagic() { P = magic.keep; magic = null; mode = 'play'; G.shark = true; G.slips = 0; save(); P.act = 'cheer'; P.at = 0; pop('귀요미 크림이 변신!', 0, -120, { lx: 36, c: Txt.ICE, life: 90 }); }
    // 변신 중에 틀린 횟수를 세고, 세 번째에는 별가루가 흩어지며 평소 모습으로 돌아온다
    function slip() { if (++G.slips >= SLIPS) revert(); else pop(`변신 기회 ${SLIPS - G.slips}번 남았어요`, 0, -84, { lx: 36, c: Txt.ICE, life: 90 }); }
    function revert() { G.shark = false; G.slips = 0; Snd.play('revert'); for (const c of ['#8CCDF0', '#F58CA6', '#FFD65A']) P.bits.sparks(P.x, P.y - 40, 10, c, 2.6); P.bits.dust(P.x, P.y, 10, 0.2); pop('변신이 풀렸어요', 0, -84, { lx: 36, c: Txt.ICE, life: 90 }); }

    // 타이틀
    function drawTitle(g) {
        const s = saved, live = !menu && !fadeThen, y = H - 38; Scenes.title(g, T, W, H, !!s && !!s.shark);
        const L = [], btn = (id, label, w, style, fn, o) => L.push([id, label, w, style, fn, o]), gold = { font: 'L', color: '#6A2A08', line: '#FFF0B0' };
        if (s) { const face = W >= 396; btn('cont', '이어하기 ' + s.stage, face ? 150 : 126, 'green', () => { Snd.play('start'); go(resume); }, { font: 'L', icon: face && ((g, x, y) => g.drawImage(s.shark ? Shark.badge() : Heroes.badge('cream'), x - 20, y - 13)) }); btn('new', '처음부터', 92, 'gold', () => { menu = 'fresh'; Snd.play('tap'); }, gold); } else btn('new', '게임 시작', 150, 'green', () => { Snd.play('start'); go(startNew); }, { font: 'L' });
        btn('rec', '기록', 54, 'violet', () => { menu = 'records'; Snd.play('tap'); }); btn('help', '도움말', 60, 'blue', () => { menu = 'help'; Snd.play('tap'); });
        UI.button(g, 'album', `앨범 ${seenEnds().length}/${Endings.LIST.length}`, 7, 7, 80, 27, 'pink', live && (() => openAlbum('title')));             // 시작 버튼과 멀리 떨어진 왼쪽 위
        let x = Math.round(W / 2 - (L.reduce((a, q) => a + q[2] + 10, -10)) / 2); for (const [id, label, w, style, fn, o] of L) { UI.button(g, id, label, x, y, w, 32, style, live && fn, o); x += w + 10; }
    }
    const HELP = [['jump', '화면 아무 곳이나 누르면 점프! 키위를 타면 공중에서 한 번 더 뛸 수 있어요.'], ['quiz', '도둑과 부딪히면 단어 문제! 점프로 피해도 장난꾸러기 도둑이 스테이지마다 세 번은 꼭 따라와요.'], ['heart', '답이 아니면 하트가 줄고, 스테이지를 깨면 하나 돌아와요. 놓친 단어는 다시 나와요.'], ['magic', '10문제를 잇달아 맞히면 귀요미 크림이로 변신! 점수가 두 배예요. 세 번 틀리면 원래 모습으로 돌아와요.'], ['ride', '친구를 만난 뒤에는 왼쪽 위 얼굴을 눌러 골라 타요. 화이트하우스는 하트가 덜 줄어요.'], ['key', '키보드: 스페이스 점프, 1~3 골라 타기, 1~4 답 고르기, 엔터 제출, ESC 쉬기']];
    // 처음부터: 하던 모험이 지워지므로 한 번 더 묻는다. 이어하기는 크게, 처음부터는 작게
    function drawFresh(g) {
        UI.dim(g, W, H, 0.6); const s = saved || {}, w = Math.min(W - 16, 330), h = 172, x = Math.round((W - w) / 2), y = Math.round((H - h) / 2), live = !fadeThen; UI.panel(g, x, y, w, h, 'navy');
        Txt.draw(g, '처음부터 다시 할까요?', W / 2, y + 11, { font: 'L', align: 'center', color: Txt.GOLD, line: UI.INK }); const t = 'STAGE ' + s.stage + '까지 온 모험이 지워져요', tw = Txt.width(t, 'b');
        g.drawImage(s.shark ? Shark.badge() : Heroes.badge('cream'), Math.round(W / 2 - tw / 2 - 18), y + 33); Txt.draw(g, t, W / 2 + 16, y + 40, { font: 'b', align: 'center', color: '#FFFFFF', line: UI.INK });
        UI.button(g, 'keep', '하던 모험 이어하기', x + 24, y + 66, w - 48, 46, 'green', live && (() => { Snd.play('start'); go(() => { menu = null; resume(); }); }), { font: 'L' });
        UI.button(g, 'back', '돌아가기', x + 24, y + h - 40, 84, 26, 'steel', live && (() => { menu = null; Snd.play('tap'); })); UI.button(g, 'fresh', '처음부터 하기', x + w - 132, y + h - 40, 108, 26, 'red', live && (() => { Snd.play('start'); go(() => { menu = null; startNew(); }); }), { pad: 1 });
    }
    function drawHelp(g) {
        UI.dim(g, W, H, 0.6); const w = Math.min(W - 16, 500), h = Math.min(H - 8, 270), x = Math.round((W - w) / 2), y = Math.round((H - h) / 2); UI.panel(g, x, y, w, h, 'navy'); Txt.draw(g, '도움말', W / 2, y + 8, { font: 'L', align: 'center', color: Txt.GOLD, line: UI.INK });
        const step = Math.floor((h - 66) / HELP.length); HELP.forEach(([k, s], i) => {
            const yy = y + 30 + i * step, cy = yy + Math.round(step / 2);
            if (k === 'heart') { GFX.spr(g, Mobs.heart(2), x + 24, cy); GFX.spr(g, Mobs.heart(0), x + 41, cy); }
            else if (k === 'jump') { GFX.spr(g, Mobs.snack('donut'), x + 22, cy + 11); GFX.spr(g, Mobs.snack('candy'), x + 42, cy + 4); }
            else if (k === 'ride') { UI.panel(g, x + 16, cy - 15, 32, 29, 'gold', { flat: 1 }); g.drawImage(Heroes.badge('kiwi'), x + 17, cy - 14); }
            else if (k === 'magic') { g.save(); g.beginPath(); g.rect(x + 14, cy - 15, 38, 30); g.clip(); g.drawImage(Shark.portrait('happy', 'smile'), x + 33 - 40, cy - 50); g.restore(); }
            else { const L = { quiz: '1', key: 'ESC' }[k]; UI.panel(g, x + 14, cy - 10, 37, 20, { quiz: 'blue', key: 'steel' }[k], { flat: 1 }); Txt.draw(g, L, x + 33, cy - 7, { font: k === 'key' ? 'b' : 'L', align: 'center', color: '#FFFFFF', line: UI.INK }); }
            const L = Txt.wrap(s, w - 84, 'b'); L.forEach((l, j) => Txt.draw(g, l, x + 66, cy - Math.round(L.length * 7) + j * 14, { font: 'b', color: '#FFFFFF', line: UI.INK }));
        });
        UI.button(g, 'close', '알겠어요', W / 2 - 50, y + h - 32, 100, 25, 'green', () => { menu = null; Snd.play('tap'); });
    }
    function drawRecords(g) {
        UI.dim(g, W, H, 0.6); const L = store.get('records', []), w = Math.min(W - 16, 420), h = 196, x = Math.round((W - w) / 2), y = Math.round((H - h) / 2); UI.panel(g, x, y, w, h, 'navy'); Txt.draw(g, '최고 기록', W / 2, y + 8, { font: 'L', align: 'center', color: Txt.GOLD, line: UI.INK });
        if (!L.length) Txt.draw(g, '아직 기록이 없어요. 첫 모험을 떠나 볼까요?', W / 2, y + 84, { font: 'b', align: 'center', color: '#FFFFFF', line: UI.INK });
        L.slice(0, 5).forEach((r, i) => { const yy = y + 33 + i * 24; g.fillStyle = i & 1 ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.1)'; g.fillRect(x + 8, yy, w - 16, 22); const c = UI.disc(8, ['#FFC72E', '#C8D4E8', '#D8884A', '#6A5FA8', '#6A5FA8'][i]); g.drawImage(c, x + 13, yy + 2); Txt.draw(g, String(i + 1), x + 22, yy + 5, { font: 'b', align: 'center', color: '#FFFFFF', line: '#2A1A4A' }); const f = r.shark ? Shark.badge() : Heroes.badge('cream'); g.drawImage(f, 0, 0, 28, 22, x + 36, yy, 28, 22); Earth.draw(g, x + 134, yy + 11, 8, { lon: Earth.KOREA - (r.stage - 1) * 36, tone: r.win ? 'fire' : 'day' }); Txt.draw(g, String(r.score).padStart(6, '0'), x + 70, yy + 5, { font: 'b', color: '#FFFFFF', line: UI.INK }); Txt.draw(g, r.win ? '대마왕 격파!' : 'STAGE ' + r.stage, x + 149, yy + 5, { font: 'b', color: r.win ? Txt.FIRE : Txt.ICE, line: UI.INK }); Txt.draw(g, '정답률 ' + r.acc + '%', x + w - 18, yy + 5, { font: 'b', align: 'right', color: '#D8D2FF', line: UI.INK }); });
        UI.button(g, 'close', '닫기', W / 2 - 4, y + h - 32, 100, 25, 'green', () => { menu = null; Snd.play('tap'); }); UI.button(g, 'ends', endsLabel(), W / 2 - 118, y + h - 32, 106, 25, 'violet', () => openAlbum('title'), { pad: 2 });
    }
    const endsLabel = () => `엔딩 앨범 ${seenEnds().length}/${Endings.LIST.length}`;
    // ---------- 엔딩 앨범 ----------
    // 제목 화면, 기록, 성적표, 쉬는 시간의 엔딩 열쇠에서 열고, 닫으면 열었던 곳으로 돌아간다. 다시 보기는 하던 모험과 기록을 건드리지 않는다
    let album = null;
    const recent = () => { const s = seenEnds(), i = Endings.LIST.findIndex(e => e[0] === s[s.length - 1]); return i < 0 ? 0 : Album.page(i); };
    function openAlbum(back) { if (fadeThen) return; Snd.play('tap'); go(() => { menu = null; paused = false; album = { page: back === 'result' ? recent() : 0, back, age: 9, dir: 1 }; mode = 'album'; }); }
    const onAlbum = {
        turn(d) { const p = album.page + d; if (p < 0 || p >= Album.pages(Endings.LIST.length)) return; Object.assign(album, { page: p, age: 0, dir: d }); Snd.play('tap'); },
        play(id) { Snd.play('select'); const a = album, o = Endings.replay(id, store.get('album', {})[id]); go(() => { playScene(Endings.play, () => { album = a; a.age = 9; mode = 'album'; fadeA = 1; fadeTo = 0; }, o, o.shark); stage.view = true; }); },
        close() { Snd.play('tap'); const b = album.back; go(() => { album = null; if (b === 'play') { while (World.prepare(World.theme(P.n), W, H, fy())); mode = 'play'; paused = true; menu = 'keys'; } else if (b === 'result') mode = 'result'; else toTitle(); }); }
    };
    // 엔딩 열쇠: 모은 알파벳과 진엔딩 열쇠, 이대로 이기면 나올 엔딩
    function drawKeys(g) {
        UI.dim(g, W, H, 0.6); const w = Math.min(W - 12, 430), h = Math.min(H - 10, 238), x = Math.round((W - w) / 2), y = Math.round((H - h) / 2), cw = Math.floor((w - 24) / 13), bx = x + Math.round((w - cw * 13) / 2), r = { ...G, ride: P ? P.ride : G.ride }, id = Endings.pick(r, seenEnds()); UI.panel(g, x, y, w, h, 'navy');
        Txt.draw(g, '진엔딩 열쇠 세 개', W / 2, y + 8, { font: 'L', align: 'center', color: Txt.GOLD, line: UI.INK });
        [...Endings.AZ].forEach((c, i) => { const on = G.abc.includes(c), cx = bx + (i % 13) * cw, cy = y + 29 + Math.floor(i / 13) * 22; UI.panel(g, cx + 1, cy, cw - 2, 20, on ? 'gold' : 'steel', { flat: 1 }); Txt.draw(g, c, cx + cw / 2, cy + 4, { font: 'b', align: 'center', color: on ? '#6A2A08' : '#7A86B4' }); });
        Endings.keys(r, seenEnds()).forEach(([name, ok, how], i) => { const yy = y + 78 + i * 23; g.fillStyle = 'rgba(255,255,255,0.09)'; g.fillRect(x + 10, yy, w - 20, 21); const d = UI.disc(8, ok ? '#5AD06A' : '#5A5488'); g.drawImage(d, x + 15, yy + 2); Txt.draw(g, ok ? 'O' : '?', x + 24, yy + 5, { font: 'b', align: 'center', color: '#FFFFFF', line: '#1A3A2A' }); Txt.draw(g, name, x + 40, yy + 5, { font: 'b', color: '#FFFFFF', line: UI.INK }); Txt.draw(g, ok ? '모았어요!' : how, x + w - 18, yy + 5, { font: 'b', align: 'right', color: ok ? Txt.POISON : Txt.ICE, line: UI.INK }); });
        Txt.draw(g, '지금대로면: ' + Endings.label(id), W / 2, y + 152, { font: 'b', align: 'center', color: '#FFF2A8', line: UI.INK }); Txt.draw(g, `피한 도둑 ${G.dodged}명, 12명부터 요리조리 엔딩`, W / 2, y + 170, { font: 'r', align: 'center', color: '#C8C0F0', line: UI.INK });
        UI.button(g, 'ends', endsLabel(), W / 2 - 118, y + h - 36, 110, 28, 'violet', () => openAlbum('play'), { pad: 2 }); UI.button(g, 'close', '알겠어요', W / 2 + 4, y + h - 36, 110, 28, 'green', () => { menu = null; Snd.play('tap'); });
    }
    // 쉬는 시간: 계속하기는 크게, 나가기는 작게 떨어뜨려 잘못 누르지 않게
    function pause() { if (mode !== 'play' || paused || fadeThen) return; paused = true; Snd.play('tap'); }
    function unpause() { paused = false; menu = null; Snd.play('tap'); }
    function drawPause(g) {
        UI.dim(g, W, H, 0.62); const w = 276, h = 178, x = Math.round((W - w) / 2), y = Math.round((H - h) / 2) + 6; UI.panel(g, x, y, w, h, 'navy'); GFX.spr(g, UI.logo('잠깐 쉬기', { up: 1, hex: '#8AD0FF', side: '#1E3A8A' }), W / 2, y + 3);
        const live = !menu; UI.button(g, 'resume', '계속하기', x + 20, y + 32, w - 40, 54, 'green', live && unpause, { font: 'L' });
        UI.button(g, 'sound', Snd.on ? '소리 켜짐' : '소리 꺼짐', x + 20, y + 96, 74, 30, Snd.on ? 'blue' : 'steel', live && (() => { Snd.toggle(); Snd.play('tap'); })); UI.button(g, 'help', '도움말', x + 101, y + 96, 74, 30, 'violet', live && (() => { menu = 'help'; Snd.play('tap'); })); UI.button(g, 'keys', '엔딩 열쇠', x + 182, y + 96, 74, 30, 'gold', live && (() => { menu = 'keys'; Snd.play('tap'); }), { color: '#6A2A08', line: '#FFF0B0' });
        UI.button(g, 'quit', '그만하고 나가기', x + w - 126, y + h - 32, 112, 21, 'red', live && quit, { pad: 1 }); Txt.draw(g, '자동으로 저장돼요', x + 21, y + h - 28, { font: 'r', color: '#B8F0C0', line: UI.INK });
    }

    // ============================================================
    // 반복
    // ============================================================
    function update() {
        T++;
        if (fadeA !== fadeTo) { fadeA = fadeA < fadeTo ? Math.min(fadeTo, fadeA + 0.07) : Math.max(fadeTo, fadeA - 0.06); }
        if (fadeThen && fadeA >= 1) { const f = fadeThen; fadeThen = null; fadeTo = 0; f(); return; }
        if (paused) return;
        if (mode === 'scene' && stage && !fadeThen) { stage.update(); if (stage && stage.done) endScene(); }
        else if (mode === 'card' && !fadeThen) {
            card.age++; const t0 = performance.now(); while (card.jobs.length && performance.now() - t0 < 9) card.jobs.shift()();
            if (!card.jobs.length && !World.prepare(World.theme(card.n), W, H, fy())) card.ready = true;
            if (card.ready && card.age > (card.n > 1 ? 105 : 80)) go(cardDone);
        } else if (mode === 'play' && P) updatePlay();
        else if (mode === 'magic' && magic && !fadeThen) updateMagic();
        else if (mode === 'result') R.age++;
        else if (mode === 'album' && album) album.age++;
    }
    function draw() {
        const g = Display.g;
        if (mode === 'load') { g.fillStyle = '#0A0618'; g.fillRect(0, 0, W, H); return; }
        if (mode === 'title') drawTitle(g);
        else if (mode === 'magic' && magic) { Transform.draw(g, W, H, Math.min(magic.t, Transform.LEN - 1)); if (!fadeThen) UI.button(g, 'skip', '건너뛰기', W - 66, 7, 60, 22, 'steel', () => { Snd.play('tap'); go(endMagic); }, { pad: 5 }); }
        else if (mode === 'scene' && stage) { stage.draw(g); if (!fadeThen && stage.dark < 1) UI.button(g, 'skip', stage.view ? '앨범으로' : '건너뛰기', W - 66, 7, 60, 22, 'steel', () => { Snd.play('tap'); go(endScene); }, { pad: 5 }); }
        else if (mode === 'card' && card) drawCard(g); else if (mode === 'play' && P) drawPlay(g); else if (mode === 'result' && R) drawResult(g); else if (mode === 'album' && album) Album.draw(g, W, H, T, album, Endings.cards(seenEnds()), fadeThen ? null : onAlbum);
        if (paused) drawPause(g); if (menu === 'help') drawHelp(g); else if (menu === 'records') drawRecords(g); else if (menu === 'keys') drawKeys(g); else if (menu === 'fresh') drawFresh(g);
        if (fadeA > 0) drawFade(g, W, H, fadeA);
        UI.flip();
    }
    let last = 0, acc = 0;
    function frame(now) {
        requestAnimationFrame(frame); acc += Math.min(100, now - last); last = now; let n = 0;
        while (acc >= 1000 / 60 && n++ < 5) { acc -= 1000 / 60; update(); } if (n) draw();
    }

    // ---------- 입력 ----------
    function tapAt(x, y) {
        Snd.unlock(); const h = UI.pick(x, y); if (h) { UI.pressed(h.id); setTimeout(() => UI.pressed(null), 110); if (h.fn) h.fn(); return; }
        if (menu || paused || fadeThen) return;
        if (mode === 'scene' && stage) stage.tap(); else if (mode === 'play' && P && P.state === 'run') jump();
    }
    function bind() {
        const c = Display.canvas;
        c.addEventListener('pointerdown', e => { e.preventDefault(); const [x, y] = Display.toLocal(e.clientX, e.clientY); UI.hover(x, y); tapAt(x, y); });
        c.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') UI.hover(...Display.toLocal(e.clientX, e.clientY)); });
        for (const t of ['pointerup', 'pointercancel', 'pointerleave']) c.addEventListener(t, e => { if (e.pointerType !== 'mouse' || t === 'pointerleave') UI.hover(-99, -99); });
        for (const t of ['contextmenu', 'touchstart', 'gesturestart']) c.addEventListener(t, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
        window.addEventListener('keydown', e => {
            if (e.repeat && e.code !== 'Space') return; Snd.unlock(); const k = e.code;
            if (['Space', 'ArrowUp', 'ArrowDown'].includes(k)) e.preventDefault();
            if (menu) { if (['Escape', 'Enter', 'Space', 'KeyH'].includes(k) && !e.repeat) { menu = null; Snd.play('tap'); } return; }
            if (paused) { if (['Escape', 'Enter', 'Space'].includes(k) && !e.repeat) unpause(); else if (k === 'KeyH') menu = 'help'; return; }
            if (fadeThen) return;
            if (mode === 'title') { if (k === 'Enter' || k === 'Space') { Snd.play('start'); go(store.get('save') ? resume : startNew); } else if (k === 'KeyH') menu = 'help'; }
            else if (mode === 'scene' && stage) { if ((k === 'Enter' || k === 'Space') && !e.repeat) stage.tap(); else if (k === 'Escape') go(endScene); }
            else if (mode === 'magic') { if (k === 'Escape') go(endMagic); }
            else if (mode === 'album') { if (k === 'ArrowLeft') onAlbum.turn(-1); else if (k === 'ArrowRight') onAlbum.turn(1); else if (k === 'Escape' && !e.repeat) onAlbum.close(); }
            else if (mode === 'play' && P) {
                if (k === 'Escape') return pause(); if (k === 'KeyH') { paused = true; menu = 'help'; return; }
                if (P.state === 'quiz' && P.qs >= 1) { const n = /^(Digit|Numpad)([1-4])$/.exec(k); if (n) onQuiz.pick(+n[2] - 1); else if (k === 'Enter' || (k === 'Space' && P.q.state === 'wrong' && !e.repeat)) { if (P.q.state === 'ask') onQuiz.submit(); else onQuiz.next(); } }
                else if ((k === 'Space' || k === 'ArrowUp') && !e.repeat) jump(); else { const n = /^(Digit|Numpad)([1-3])$/.exec(k); if (n) choose(['', 'kiwi', 'house'][+n[2] - 1]); }
            } else if (mode === 'result' && k === 'Enter' && R.age > 30) go(R.kind === 'win' ? toTitle : retry);
        });
        document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); pause(); } });
        window.addEventListener('pagehide', save);
    }
    function resized(w, h) { W = w; H = h; World.clear(); baked = ''; bake = []; if (stage) { stage.W = w; stage.H = h; } }

    Display.init(document.getElementById('gameCanvas')); W = Display.W; H = Display.H; Display.onResize(resized); bind();
    // 화면 캡처 시험에서 원하는 장면을 바로 열기 위한 손잡이
    window.Game = { get mode() { return mode; }, get P() { return P; }, get G() { return G; }, get stage() { return stage; }, set(o) { G = { ...newRun(), ...o }; }, begin, toCard, scene: (k, arg, then) => playScene(Scenes[k], then || toTitle, arg), finale, lettersFor, menu(m) { menu = m; }, result(kind, perfect) { R = { kind, perfect, age: 0 }; mode = 'result'; page = 0; fadeA = 1; fadeTo = 0; }, step(n) { for (let i = 0; i < n; i++) update(); draw(); }, tapAt, quiz: onQuiz, pause, jump, choose, startGag, startMagic };
    Txt.load().then(() => { toTitle(); fadeA = 1; });
    requestAnimationFrame(t => { last = t; frame(t); });
})();
