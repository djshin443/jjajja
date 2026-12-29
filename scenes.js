// ============================================================
// scenes.js - 타이틀과 이야기 장면
//  장면은 제너레이터 대본이다. 무대(Stage)에 배우를 세우고 걷기, 뛰기, 대사를 차례로 적는다.
//  무대 좌표: x는 화면 가운데가 0, y는 바닥이 0이고 위쪽이 음수.
// ============================================================
'use strict';

// ---------- 알갱이 효과 (게임과 이야기 장면이 함께 쓴다) ----------
class Bits {
    constructor() { this.list = []; }
    add(o) { if (this.list.length < 260) this.list.push({ age: 0, vx: 0, vy: 0, g: 0, life: 30, ...o }); }
    boom(x, y, hue = 'fire', size = 1) { this.add({ k: 'boom', x, y, hue, size, life: 30 }); }
    dust(x, y, n = 3, dir = -1) { for (let i = 0; i < n; i++) this.add({ k: 'dust', x: x + Math.random() * 8 - 4, y: y - Math.random() * 2, vx: dir * (0.3 + Math.random() * 0.8), vy: -0.2 - Math.random() * 0.5, life: 14 + Math.random() * 10, r: 1.4 + Math.random() * 1.8 }); }
    sparks(x, y, n = 8, hex = '#FFE36B', v = 2.4) { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + Math.random() * 0.5, q = v * (0.5 + Math.random() * 0.7); this.add({ k: 'spark', x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, g: 0.05, life: 18 + Math.random() * 10, hex }); } }
    confetti(W, n = 2) { const C = ['#FF5A7A', '#FFC23A', '#4BA3F0', '#6CC860', '#B07AF0', '#FFFFFF']; for (let i = 0; i < n; i++) this.add({ k: 'conf', x: (Math.random() - 0.5) * W, y: -240, vx: Math.random() - 0.5, vy: 1 + Math.random(), life: 260, hex: C[Math.floor(Math.random() * 6)], s: Math.random() * 6 }); }
    snack(x, y, k, vx, vy) { this.add({ k: 'snack', x, y, vx, vy, g: 0.22, life: 60, id: k, floor: 1 }); }
    puff(x, y, n = 5) { for (let i = 0; i < n; i++) this.add({ k: 'dust', x: x + Math.random() * 6 - 3, y, vx: Math.random() * 0.8 - 0.4, vy: -0.6 - Math.random() * 0.6, life: 30 + Math.random() * 16, r: 2 + Math.random() * 2 }); }
    update() { for (const b of this.list) { b.age++; b.vy += b.g; b.x += b.vx; b.y += b.vy; if (b.floor && b.y > 0) { b.y = 0; b.vy *= -0.45; b.vx *= 0.7; } if (b.k === 'conf') b.x += Math.sin(b.age * 0.08 + b.s) * 0.4; } this.list = this.list.filter(b => b.age < b.life); }
    draw(g, ox, oy) {
        for (const b of this.list) {
            const x = Math.round(b.x + ox), y = Math.round(b.y + oy), p = b.age / b.life;
            if (b.k === 'boom') GFX.spr(g, Mobs.FX.boom(p * 10, b.hue, b.size), x, y);
            else if (b.k === 'dust') { const r = Math.max(1, Math.round(b.r * (1 + p) * (p > 0.6 ? 1.6 - p : 1))); g.fillStyle = b.hex || (p < 0.4 ? '#FFFFFF' : '#E4DCEC'); g.globalAlpha = 0.8 - p * 0.6; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r + r * 0.6 - j * j)); g.fillRect(x - w, y + j, w * 2 + 1, 1); } g.globalAlpha = 1; }
            else if (b.k === 'spark') GFX.spr(g, Mobs.FX.spark(p * 4, b.hex), x, y);
            else if (b.k === 'conf') { g.fillStyle = b.hex; const f = Math.floor(b.age / 7 + b.s) % 3; g.fillRect(x, y, f === 0 ? 3 : 2, f === 1 ? 1 : 3); }
            else if (b.k === 'snack') { if (p < 0.7 || Math.floor(b.age / 3) % 2) GFX.spr(g, Mobs.snack(b.id), x, y); }
        }
    }
}

// 디더 무늬로 어두워지는 화면 전환. a: 0 투명 ~ 1 완전히 덮음
const fadeTiles = [];
function drawFade(g, W, H, a, hex = '#0A0618') {
    const n = Math.round(GFX.clamp(a, 0, 1) * 16); if (n <= 0) return;
    if (n >= 16) { g.fillStyle = hex; g.fillRect(0, 0, W, H); return; }
    const key = n + hex; let p = fadeTiles[key];
    if (!p) { const [c, q] = GFX.makeCanvas(8, 8); q.fillStyle = hex; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (GFX.bayer(x >> 1, y >> 1) * 16 < n) q.fillRect(x, y, 1, 1); p = fadeTiles[key] = g.createPattern(c, 'repeat'); }
    g.fillStyle = p; g.fillRect(0, 0, W, H);
}

const Scenes = (() => {
    const { clamp, lerp, hash, ramp, Sculpt } = GFX;
    const TAU = Math.PI * 2;
    const FLOOR = 62, FEET = 26;                                          // 바닥 두께, 바닥선에서 발까지
    const RATE = { idle: 9, stand: 9, talk: 8, snack: 9, mad: 5, shock: 6, sad: 16, teach: 9, cheer: 5, attack: 5, hurt: 8, jump: 8 };
    const isHero = k => /^(cream|shark|kiwi|house)/.test(k);

    // ---------- 작은 무대 소품 ----------
    const propCache = {};
    const prop = (k, f) => propCache[k] || (propCache[k] = f());
    const mat = () => prop('mat', () => { const s = new Sculpt(120, 26, 60, 20), A = ramp('#FF8FB0'), B = ramp('#FFF6F0', { contrast: 0.8 }); s._fill(B, -58, -14, 58, 3, (x, y) => { const u = x - (y + 6) * -1.2; return Math.abs(u) > 48 ? null : ((Math.floor((u + 60) / 9) + Math.floor((y + 14) / 4.4)) & 1) ? 5 : null; }, { ao: 0 }); s._fill(A, -58, -14, 58, 3, (x, y) => { const u = x - (y + 6) * -1.2; return Math.abs(u) > 48 ? null : ((Math.floor((u + 60) / 9) + Math.floor((y + 14) / 4.4)) & 1) ? null : 4; }, { ao: 0 }); return s.bake(); });
    const desk = () => prop('desk', () => { const s = new Sculpt(56, 40, 28, 36), W = ramp('#D09A60'); for (const x of [-18, 15]) s._fill(ramp('#8A94B0'), x, -20, x + 3, 0, () => 4); s._fill(W, -23, -24, 23, -19, (x, y) => y < -23 ? 6 : y > -20 ? 2.6 : 4.6); s._fill(ramp('#FFFBEE', { contrast: 0.6 }), -8, -26, 8, -24, () => 5, { ao: 0.4 }); return s.bake(); });
    const crownBit = () => prop('crown', () => { const s = new Sculpt(30, 24, 15, 20), G = ramp('#FFC72E', { contrast: 1.1 }); s.blob(G, [[-9, 0, 1], [-11, -9, 1], [-5, -5, 1], [0, -12, 1], [5, -5, 1], [11, -9, 1], [9, 0, 1]], { inflate: 3 }); for (const [x, y, h] of [[-11, -10, '#FF5A5A'], [0, -13, '#5AD86A'], [11, -10, '#4AB8FF']]) s.ball(ramp(h), x, y, 1.8); return s.bake(); });
    const PROPS = { mat, desk, crown: crownBit, cake: () => Mobs.cake(), trophy: () => Mobs.trophy(), paper0: () => Mobs.paper(0), paper1: () => Mobs.paper(1) };

    class Stage {
        constructor(W, H) { Object.assign(this, { W, H, t: 0, theme: 'village', cam: 0, lift: 54, actors: [], bits: new Bits(), dlg: null, gen: null, done: false, dark: 1, darkTo: 0, shakeN: 0, flashN: 0, ban: null, cap: null, party: 0, over: null, busy: 0 }); }
        get fy() { return this.H - FLOOR; }
        get edge() { return this.W / 2 + 70; }
        run(script, ...a) { this.gen = script(this, ...a); this.gen.next(); return this; }
        add(k, x, o = {}) { const a = { k, x, y: 0, vy: 0, act: isHero(k) ? (k === 'cream' || k === 'shark' ? 'stand' : 'idle') : k === 'mini' ? 'idle' : '', at: Math.floor(Math.random() * 20), dist: 0, face: isHero(k) || k === 'mini' ? 1 : -1, shadow: { house: 30, kiwi: 26, 'cream+kiwi': 26, 'cream+house': 30, 'shark+kiwi': 28, 'shark+house': 30, shark: 16, boss: 44, cream: 13, mini: 11 }[k] || (k.startsWith('mob') ? 15 : 0), z: 0, ...o }; this.actors.push(a); return a; }
        del(a) { this.actors = this.actors.filter(q => q !== a); }
        go(a, x, v = 1.5, act) { a.to = x; a.v = v; a.mv = act || (v > 2.1 && a.k !== 'mini' ? 'run' : 'walk'); a.face = x >= a.x ? 1 : -1; return a; }
        jump(a, v = 5) { a.vy = -v; a.air = 1; Snd.play('jump'); }
        set(a, act, o = {}) { a.act = act; a.at = 0; Object.assign(a, o); return a; }
        emote(a, k, n = 60) { a.emo = { k, age: 0, life: n }; }
        shake(n = 12) { this.shakeN = n; }
        flash() { this.flashN = 8; }
        *wait(n) { for (let i = 0; i < n; i++) yield; }
        *until(f, max = 900) { for (let i = 0; i < max && !f(); i++) yield; }
        *walk(a, x, v, act) { this.go(a, x, v, act); yield* this.until(() => a.to === undefined); }
        *hop(a, v) { this.jump(a, v); yield* this.until(() => !a.air); }
        // 대사: 말하는 동안 배우가 동작을 한다
        *say(who, text, face = {}, a, act) { const old = a && a.act; if (a && act) this.set(a, act); this.dlg = { who, text, face, age: 0, ...(face.ch ? { ch: face.ch } : {}) }; while (this.dlg) yield; if (a && act) this.set(a, old); }
        *fade(to, n = 22) { this.darkTo = to; this.darkV = 1 / n; yield* this.until(() => this.dark === to); }
        tap() { if (this.dlg) { const d = this.dlg; if (d.age < 7) return; if (d.age * UI.speed < UI.total(d.text, this.W)) d.age = 999; else { this.dlg = null; Snd.play('tap'); } } else if (this.hold) { this.hold = false; Snd.play('tap'); } }
        update() {
            this.t++;
            for (const a of this.actors) {
                a.at++;
                if (a.to !== undefined) { const d = a.to - a.x, s = Math.min(Math.abs(d), a.v); a.x += Math.sign(d) * s; a.dist += s; if (Math.abs(a.to - a.x) < 0.01) { a.to = undefined; a.mv = null; } else if (a.v > 2.1 && !a.air && this.t % 7 === 0) this.bits.dust(a.x - a.face * 12, 0, 1, -a.face); }
                if (a.air) { a.vy += a.grav || 0.3; a.y += a.vy; if (a.y >= (a.base || 0)) { a.y = a.base || 0; a.vy = 0; a.air = 0; } }
                if (a.fly) a.fly(a);
                if (a.emo && ++a.emo.age > a.emo.life) a.emo = null;
            }
            this.bits.update(); if (this.party) this.bits.confetti(this.W + 60, this.t % 3 === 0 ? 1 : 0);
            if (this.dlg) { const d = this.dlg; d.age++; if (d.age % 5 === 0 && d.age * UI.speed < UI.total(d.text, this.W)) Snd.play('blip'); }
            if (this.dark !== this.darkTo) { const v = this.darkV || 0.05; this.dark = this.dark < this.darkTo ? Math.min(this.darkTo, this.dark + v) : Math.max(this.darkTo, this.dark - v); }
            if (this.shakeN > 0) this.shakeN--; if (this.flashN > 0) this.flashN--; if (this.ban) this.ban.age++; if (this.cap && ++this.cap.age > this.cap.life) this.cap = null;
            if (this.gen && this.gen.next().done) this.done = true;
        }
        image(a) {
            const k = a.k, mv = a.mv;
            if (isHero(k)) { const act = a.air && !a.keep ? 'jump' : mv || a.act; return Heroes.frame(k, act, act === 'jump' ? (a.vy < -1.4 ? 0 : a.vy < 1.4 ? 1 : 2) : mv ? Heroes.stride(k, a.dist, mv) : a.once ? Math.min(Heroes.frames(k, act) - 1, Math.floor(a.at / (RATE[act] || 8))) : Math.floor(a.at / (RATE[act] || 8))); }
            if (k.startsWith('mob:')) return Mobs.letter(k[4], mv ? a.dist / (4 * Mobs.MOB_S) * 8 : a.act === 'step' ? a.at / 6 : 0, a.mood || 'angry');
            if (k === 'boss') return Mobs.boss(a.at / 7, a.mood || 'n');
            if (k === 'mini') return Mobs.mini(mv ? 'run' : a.act, mv ? a.dist / 17.6 * 8 : a.at / 8);
            if (k === 'ufo') return Mobs.ufo(a.at / 8);
            if (k.startsWith('snack:')) return Mobs.snack(+k.slice(6));
            return PROPS[k] ? PROPS[k]() : Mobs.snack(0);
        }
        draw(g) {
            const { W, H } = this, sh = this.shakeN > 0 ? Math.round(Math.sin(this.t * 2.3) * Math.min(4, this.shakeN * 0.4)) : 0, fy = this.fy, oy = fy + FEET;
            g.save(); g.translate(sh, -this.lift + (sh ? Math.round(Math.cos(this.t * 1.9) * 1) : 0));
            World.render(g, this.theme, this.cam - W / 2, this.t, W, H, fy);
            if (this.back) this.back(g, W / 2, oy, this);
            const L = this.actors.slice().sort((p, q) => p.z - q.z);
            for (const a of L) if (a.shadow && !a.hide) GFX.shadow(g, W / 2 + a.x, oy, a.shadow * clamp(1 + a.y / 160, 0.4, 1), 0.34);
            for (const a of L) { if (a.hide) continue; const c = this.image(a), nat = isHero(a.k) || a.k === 'mini' ? 1 : -1, jit = a.shiver ? (this.t & 2 ? 1 : 0) : 0; GFX.spr(g, c, Math.round(W / 2 + a.x) + jit, Math.round(oy + a.y), a.shadow ? nat !== a.face : false); if (a.k.endsWith('house')) if (this.t % 26 === 0 && !a.quiet) this.bits.puff(a.x - 16 * a.face, a.y - 66, 1); }
            if (this.over) this.over(g, W / 2, oy, this);
            this.bits.draw(g, W / 2, oy);
            for (const a of L) if (a.emo && !a.hide) { const h = { house: 70, 'cream+house': 116, 'cream+kiwi': 82, 'shark+house': 116, 'shark+kiwi': 82, shark: 70, cream: 70, kiwi: 46, boss: 126, mini: 50 }[a.k] || 48; UI.emote(g, a.emo.k, W / 2 + a.x + (a.k === 'kiwi' ? 22 * a.face : 0), Math.max(oy + a.y - h, this.lift + 30), a.emo.age); }
            g.restore();
            World.weather(g, World.THEMES[this.theme].ambient, this.cam, this.t, W, H);
            // 아래쪽 대사 자리
            const by = UI.boxTop(H) - 7; g.fillStyle = '#0E0A22'; g.fillRect(0, by, W, H - by); g.fillStyle = UI.INK; g.fillRect(0, by - 2, W, 2); g.fillStyle = '#FFC83A'; g.fillRect(0, by - 1, W, 1); g.fillStyle = '#1C1640'; for (let y = 0; y < H - by; y += 8) for (let x = (y >> 3 & 1) * 6; x < W; x += 12) g.fillRect(x, by + 4 + y, 2, 2);
            if (this.flashN > 0) { g.globalAlpha = this.flashN / 8; g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
            if (this.cap) { const c = this.cap; UI.caption(g, c.text, W, 14, { alpha: clamp(Math.min(c.age / 12, (c.life - c.age) / 12), 0, 1) }); }
            if (this.ban) { const b = this.ban, L1 = UI.logo(b.text, { up: 1, hex: b.hex, side: b.side }), p = b.age < 10 ? 1 - Math.pow(1 - b.age / 10, 3) : 1; GFX.spr(g, L1, W / 2, Math.round((b.y || 30) - (1 - p) * 60)); if (b.sub && b.age > 12) UI.caption(g, b.sub, W, Math.round((b.y || 30) + 23), { color: '#FFFFFF' }); }
            if (this.dark > 0) drawFade(g, W, H, this.dark);
            if (this.dlg) UI.dialog(g, this.dlg, this.dlg.age, W, H, this.t);
        }
        caption(text, life = 130) { this.cap = { text, age: 0, life }; }
        banner(text, sub, o = {}) { this.ban = { text, sub, age: 0, ...o }; }
        bake() { let n = 0; while (World.prepare(this.theme, this.W, this.H, this.fy) && n++ < 20); }
    }
    // 새 배경으로 바꾸기: 어두운 동안 굽는다
    function* scene(S, theme, cam = 0) { if (S.dark < 1) yield* S.fade(1); S.actors = []; S.back = S.over = null; S.bits.list = []; S.ban = null; S.theme = theme; S.cam = cam; yield; while (World.prepare(theme, S.W, S.H, S.fy)) yield; yield; }

    // ============================================================
    // 1. 오프닝: 간식을 빼앗기다
    // ============================================================
    function* opening(S) {
        yield* scene(S, 'village', 330);
        S.add('mat', 26, { z: -2, shadow: 0 });
        const snacks = [0, 1, 3, 4, 7, 6].map((k, i) => S.add('snack:' + k, -8 + i * 14, { z: -1, shadow: 0, y: -(i % 2) * 5 - 2 }));
        const c = S.add('cream', -56, { act: 'snack' });
        S.caption('어느 맑은 오후, 크림이네 동네'); yield* S.fade(0); yield* S.wait(70);
        yield* S.say('크림이', '냠냠! 역시 간식은 바깥에서 먹어야 제맛이지!', { eye: 'happy' }); yield* S.wait(20);
        // UFO 등장
        S.set(c, 'stand'); S.emote(c, '?', 50); Snd.play('ufo'); S.shake(30);
        const u = S.add('ufo', S.edge + 40, { y: -190, z: 3, shadow: 0 });
        u.fly = a => { const k = 0.045; a.x += (26 - a.x) * k; a.y += (-112 + Math.sin(S.t * 0.06) * 3 - a.y) * k; };
        yield* S.wait(70); S.set(c, 'shock'); S.emote(c, '!'); yield* S.wait(24);
        yield* S.say('알파벳 대마왕', '음하하하! 나는 우주에서 온 알파벳 대마왕이다!');
        yield* S.say('알파벳 대마왕', 'ABC도 모르는 지구 꼬맹이들의 간식은 이제 전부 내 거다!');
        // 빛줄기로 빨아들이기
        let beam = 0; S.over = (g, ox, oy) => { if (!beam) return; const x = ox + u.x, top = oy + u.y + 24; for (let y = top; y < oy - 2; y += 1) { const w = 13 + (y - top) * 0.5; g.globalAlpha = (0.2 + 0.1 * Math.sin(y * 0.4 - S.t * 0.5)) * beam; g.fillStyle = (Math.floor(y / 3 - S.t / 2) & 1) ? '#FFF6B8' : '#FFE36B'; g.fillRect(Math.round(x - w), Math.round(y), Math.round(w * 2), 1); } g.globalAlpha = 1; };
        Snd.play('ufo'); for (let i = 0; i < 16; i++) { beam = i / 16; yield; }
        for (const s of snacks) { s.fly = a => { a.v2 = (a.v2 || 0) + 0.06; a.y -= a.v2; a.x += (u.x - a.x) * 0.05 + Math.sin(S.t * 0.4 + a.at) * 0.8; if (a.y < u.y + 34 && !a.hide) { a.hide = true; Snd.play('pop'); } }; yield* S.wait(9); }
        yield* S.wait(46); S.emote(c, '!'); yield* S.say('크림이', '앗! 손에 들고 있던 쿠키까지?!', { eye: 'wow', mouth: 'o' });
        for (let i = 16; i >= 0; i--) { beam = i / 16; yield; }
        yield* S.say('알파벳 대마왕', '졸개들아, 간식 자루를 메고 튀어라! 따라오는 녀석이 있으면 어려운 단어로 막아 버려!');
        const mobs = ['A', 'B', 'C'].map((ch, i) => S.add('mob:' + ch, 26 + (i - 1) * 6, { y: -90, z: 2 - i, face: 1 }));
        for (const m of mobs) { m.air = 1; m.vy = -1; m.hide = false; yield* S.wait(14); }
        yield* S.wait(26); for (const m of mobs) { S.go(m, S.edge + 60, 2.3); yield* S.wait(12); }
        u.fly = a => { a.v2 = (a.v2 || 0) + 0.12; a.x += a.v2; a.y -= a.v2 * 0.4; }; Snd.play('ufo'); yield* S.wait(60);
        // 텅 빈 돗자리
        S.set(c, 'sad'); S.emote(c, '...', 80); yield* S.wait(80);
        S.set(c, 'mad'); S.shake(26); Snd.play('start');
        yield* S.say('크림이', '내 간식을 빼앗아가는 건… 절대로 못 참아!!', { eye: 'angry', mouth: 'big' });
        yield* S.say('크림이', '영어 단어로 막겠다고? 좋아, 몽땅 맞혀서 간식을 되찾아 올 거야!', { eye: 'angry' });
        S.banner('출동!', '간식 되찾기 대모험 시작'); Snd.play('clear'); S.set(c, 'cheer'); yield* S.wait(50); S.go(c, S.edge + 40, 3.4); yield* S.wait(80); yield* S.fade(1);
    }

    // ============================================================
    // 2. 키위를 만나다 (3스테이지 앞)
    // ============================================================
    // 변신 중이면 귀요미 크림이가 그대로 나온다
    const heroId = (S, ride = '') => (S.shark ? 'shark' : 'cream') + (ride ? '+' + ride : ''), me = S => S.shark ? '귀요미 크림이' : '크림이';
    function* meetKiwi(S) {
        yield* scene(S, 'forest', 300);
        const ME = me(S), c = S.add(heroId(S), -S.edge, {}); yield* S.fade(0); yield* S.walk(c, -46, 1.7);
        S.set(c, 'sad'); S.emote(c, 'sweat');
        yield* S.say(ME, '헉헉… 걸어서는 도둑들을 못 따라잡겠어.', { eye: 'sad', mouth: 'wave' });
        S.set(c, 'snack'); yield* S.say(ME, '주머니에 남은 마지막 쿠키나 먹고 힘내자!', { eye: 'happy' });
        const k = S.add('kiwi', S.edge, { face: -1, z: -1 }); yield* S.walk(k, 62, 1.5); S.emote(k, 'cookie', 110); yield* S.wait(50);
        S.set(c, 'talk'); yield* S.say(ME, '어? 도마뱀이네. 혹시… 이거 먹고 싶어?', { eye: 'wow' });
        yield* S.say('키위', '라룩라룩! (번역: 딱 한 입만!)', { eye: 'happy' }, k, 'idle');
        yield* S.walk(k, 20, 1.2);
        // 쿠키를 내밀자 혀가 날아온다
        const cookie = S.add('snack:0', -34, { y: -34, z: 5, shadow: 0 }); S.set(c, 'talk'); yield* S.wait(34);
        S.set(k, 'attack', { once: 1 }); yield* S.wait(17); Snd.play('hit'); cookie.fly = a => { a.x += (k.x - 26 - a.x) * 0.3; a.y += (-24 - a.y) * 0.3; }; yield* S.wait(14); cookie.hide = true; Snd.play('pick'); S.set(k, 'idle', { once: 0 });
        S.emote(k, 'heart', 70); S.set(c, 'shock'); S.emote(c, '!'); yield* S.wait(26);
        S.set(c, 'mad'); yield* S.say(ME, '한 입이라며! 통째로 삼켰잖아!!', { eye: 'angry', mouth: 'big' });
        S.set(k, 'cheer'); yield* S.say('키위', '라룩! 라루룩! (번역: 맛있다! 보답으로 태워 줄게!)', { eye: 'happy', mouth: 'big' }); S.set(k, 'idle'); S.set(c, 'stand');
        // 올라타기
        yield* S.wait(8); k.face = 1; yield* S.wait(16); S.go(c, k.x - 6, 1.9, 'walk'); c.z = 2; S.jump(c, 6.2); yield* S.until(() => c.vy > 0 && c.y > -14); S.del(c); S.del(k);
        const r = S.add(heroId(S, 'kiwi'), k.x, {}); Snd.play('land'); S.bits.dust(r.x, 0, 6, 0.4); S.set(r, 'cheer'); yield* S.wait(44); S.set(r, 'idle');
        yield* S.say(ME, '우와, 빠르겠다! 동글동글하고 새콤하게 생겼으니까… 네 이름은 키위야!', { eye: 'happy', mouth: 'open' });
        S.emote(r, '...', 70); yield* S.say('키위', '라룩…? (번역: 나 과일 아닌데…)', { eye: 'sad' });
        S.banner('키위 합류!', '공중에서 한 번 더 누르면 2단 점프!'); Snd.play('clear'); yield* S.wait(70); S.go(r, S.edge + 30, 3.6); yield* S.wait(80); yield* S.fade(1);
    }

    // ============================================================
    // 3. 화이트하우스를 만나다 (6스테이지 앞)
    // ============================================================
    function* meetHouse(S, ride) {
        yield* scene(S, 'lawn', 420);
        const ME = me(S), h = S.add('house', 66, { face: -1, act: 'sleep', quiet: 1, z: -1 }), foot = ride === '', r = S.add(heroId(S, foot ? '' : 'kiwi'), -S.edge, {}), pal = foot ? S.add('kiwi', -S.edge - 62, { z: -1 }) : null;
        if (pal) pal.fly = a => { const x = r.x - 62; if (Math.abs(x - a.x) > 3) S.go(a, x, 2.2, 'walk'); };
        S.image = function (a) { return a.act === 'sleep' ? sleepHouse() : Stage.prototype.image.call(this, a); };
        yield* S.fade(0); yield* S.walk(r, -52, 2);
        yield* S.say(ME, '우와, 조그만 하얀 집도 있네! 여기서 잠깐 쉬었다 가자.', { eye: 'happy' });
        yield* S.walk(r, -4, 1.4); yield* S.wait(8);
        for (let i = 0; i < 3; i++) { S.set(r, 'attack', { once: 1 }); yield* S.wait(18); Snd.play('hit'); S.bits.sparks(48, -18, 4, '#FFFFFF', 1.4); h.shiver = 1; yield* S.wait(8); h.shiver = 0; S.set(r, 'idle', { once: 0 }); yield* S.wait(6); }
        yield* S.say(ME, '똑똑똑! 계세요? 문 좀 열어 주세요!');
        S.set(h, 'hurt'); S.emote(h, '!'); S.shake(12); yield* S.wait(16); S.set(h, 'idle');
        yield* S.say('화이트하우스', '…누가 자꾸 내 입을 두드리는 거야?', { eye: 'angry' });
        S.set(r, 'hurt'); S.emote(r, '!'); yield* S.wait(20); S.go(r, -46, 2.2); r.face = 1; yield* S.until(() => r.to === undefined); S.set(r, 'idle'); r.face = 1;
        yield* S.say(ME, '으악! 지, 집이 말을 해?!', { eye: 'wow', mouth: 'o' });
        yield* S.say('화이트하우스', '나는 화이트하우스! 머릿속에 영어 백과사전이 통째로 들어 있는 똑똑한 집이지.', { eye: 'happy' });
        yield* S.say(ME, '우리는 지금 간식 도둑을 쫓고 있어! 그런데 집은 못 움직이니까…', { eye: 'sad', mouth: 'open' });
        yield* S.hop(h, 5); S.shake(10); Snd.play('land'); S.bits.dust(h.x, 0, 8, 0.3);
        yield* S.say('화이트하우스', '무슨 소리! 요즘 집은 다리도 있다구. 간식도 내가 안전하게 보관해 줄게. 배 속에… 아니, 창고에!', { eye: 'wow' });
        S.emote(h, 'sweat', 90); yield* S.say(ME, '…방금 배 속이라고 하지 않았어?', { eye: 'n', mouth: 'n' });
        yield* S.say('화이트하우스', '안 그랬는데? 자, 어서 옥상에 타!', { eye: 'happy' });
        // 키위에서 옥상으로 폴짝
        const x = r.x; S.del(r); if (pal) { pal.fly = null; pal.to = undefined; pal.mv = null; pal.face = 1; } const k = pal || S.add('kiwi', x, {}), c = S.add(heroId(S), x - 4, { y: foot ? 0 : -14, base: -46, z: 3, shadow: 0 }); h.face = 1; S.go(c, h.x + 2, 2.3, 'walk'); c.air = 1; c.vy = -7.4; Snd.play('jump'); yield* S.until(() => !c.air); c.to = undefined; S.del(c); S.del(h);
        const n = S.add(heroId(S, 'house'), h.x, {}); Snd.play('land'); S.set(n, 'cheer'); S.set(k, 'cheer'); yield* S.wait(50); S.set(n, 'idle'); S.set(k, 'idle');
        S.banner('화이트하우스 합류!', '옥상에 타면 틀려도 덜 아파요', { hex: '#6AB8FF', side: '#1E3A8A' }); Snd.play('clear'); yield* S.wait(80); S.go(n, S.edge + 40, 3.1); yield* S.wait(12); S.go(k, S.edge + 40, 3.4); yield* S.wait(80); yield* S.fade(1);
    }
    const sleepHouse = () => prop('sleep', () => { const s = Heroes.house({ eye: 'blink', by: 4, feet: [[0, 4], [0, 4]] }); return s.bake(); });

    // ============================================================
    // 4. 대마왕과 만남 / 중간 대사
    // ============================================================
    // 달릴 때 고른 모습 그대로 나온다: [크림이, 키위, 나머지 친구들]
    const party = (S, ride) => {
        const x = -Math.min(96, S.W * 0.2);
        if (ride === 'kiwi') { const n = S.add(heroId(S, 'kiwi'), x, { z: 1 }), h = S.add('house', x - 80, { z: 0 }); return [n, n, [h]]; }
        if (ride === '') { const n = S.add(heroId(S), x + 16, { z: 2 }), k = S.add('kiwi', x - 44, { z: 1 }), h = S.add('house', x - 108, { z: 0 }); return [n, k, [k, h]]; }
        const n = S.add(heroId(S, 'house'), x, { z: 1 }), k = S.add('kiwi', x - 74, { z: 0 }); return [n, k, [k]];
    };
    function* bossIntro(S, ride) {
        yield* scene(S, 'throne', 320); const ME = me(S), [n, k, F] = party(S, ride), b = S.add('boss', 100, { mood: 'n' }), all = [n, ...F].map(a => [a, a.x]); for (const [a] of all) a.x -= S.W / 2;
        yield* S.fade(0); for (const [a, x] of all) S.go(a, x, 2.4); yield* S.until(() => n.to === undefined);
        yield* S.say('알파벳 대마왕', '음하하하! 내 졸개들을 다 물리치고 여기까지 오다니, 제법이구나!', { mood: 'n' });
        yield* S.say(ME, '알파벳 대마왕! 당장 내 간식 내놔!', { eye: 'angry', mouth: 'big' }); b.mood = 'angry'; S.shake(16);
        yield* S.say('알파벳 대마왕', '싫다! 되찾고 싶으면 내가 내는 단어 다섯 개를 맞혀 봐라. 못 맞히면 네 저녁밥 후식까지 내 거다!');
        S.set(k, 'cheer'); yield* S.say('키위', '라룩라룩! (번역: 이 방에서 쿠키 냄새가 난다!)', { eye: 'happy' });
        yield* S.say('화이트하우스', '백과사전 준비 완료! 크림이, 지금까지 배운 걸 보여 줘!', { eye: 'angry' });
        S.banner('보스 총정리전', '다섯 번 맞히면 승리!', { hex: '#FF6A4A' }); Snd.play('start'); yield* S.wait(100); yield* S.fade(1);
    }
    function* bossMid(S, ride) {
        S.theme = 'throne'; S.cam = 320; const [, k] = party(S, ride), b = S.add('boss', 100, { mood: 'hurt' }); yield* S.fade(0, 10); S.shake(20); for (let i = 0; i < 3; i++) { S.bits.boom(b.x - 20 + i * 22, -50 - i * 16, 'fire', 0.7); Snd.play('boom'); yield* S.wait(12); }
        yield* S.say('알파벳 대마왕', '크윽! 이, 이건 우주에서 제일 어려운 단어였는데!', { mood: 'hurt' }); b.mood = 'n';
        yield* S.say('화이트하우스', '계산 결과, 승리 확률 87.3%! 나머지 12.7%는 내가 배고파서 계산을 못 했어!', { eye: 'happy' }); S.emote(k, '...', 80);
        b.mood = 'angry'; S.shake(20); yield* S.say('알파벳 대마왕', '아직 안 끝났다! 이제부터가 진짜 문제다!'); yield* S.fade(1, 12);
    }

    // ============================================================
    // 5. 엔딩
    // ============================================================
    function* ending(S, o) {
        // ---- 로봇 옷이 터지고 진짜 대마왕이 나온다 ----
        yield* scene(S, 'throne', 320); const ME = me(S); let [n, k] = party(S, o.ride); const b = S.add('boss', 112, { mood: 'hurt', shiver: 1 }); yield* S.fade(0);
        yield* S.say('알파벳 대마왕', '말도 안 돼… 내, 내 로봇 옷이… 이러면 안 되는데에에!', { mood: 'hurt' });
        for (let i = 0; i < 9; i++) { S.bits.boom(b.x + (hash(i, 1) - 0.5) * 70, -20 - hash(i, 2) * 90, 'fire', 0.6 + hash(i, 3) * 0.6); Snd.play('boom'); S.shake(8); yield* S.wait(9); }
        S.flash(); Snd.play('bigboom'); S.shake(30); for (let i = 0; i < 5; i++) S.bits.boom(b.x + (i - 2) * 24, -46 - (i % 2) * 26, 'fire', 1.6); S.bits.sparks(b.x, -50, 26, '#FFE36B', 4); S.del(b);
        const m = S.add('mini', b.x, { act: 'shy', face: -1 }); for (let i = 0; i < 12; i++) S.bits.snack(b.x, -50, i, (hash(i, 4) - 0.5) * 6, -3 - hash(i, 5) * 3); yield* S.wait(60);
        const px = b.x - 88, paper = S.add('paper0', px, { y: -200, z: 6, shadow: 0 }); paper.fly = a => { a.y = Math.min(-58, a.y + 1.4); a.x = px + (a.y < -58 ? Math.sin(S.t * 0.06) * 18 * Math.min(1, (-58 - a.y) / 40) : 0); };
        S.emote(n, '...', 90); S.emote(k, '?', 90); S.emote(m, '...', 90); yield* S.wait(96);
        yield* S.say(ME, '…어? 엄청 작다.', { eye: 'wow', mouth: 'o' });
        S.emote(m, '!'); yield* S.say('꼬마 대마왕', '보, 보지 마! 이건 다 커다란 척하려고 입은 거란 말이야!', { act: 'shy' });
        yield* S.say(ME, '이 종이는 뭐지? 받아쓰기… 0점?', { eye: 'wow' });
        S.set(m, 'cry'); S.shake(10); yield* S.say('꼬마 대마왕', '으아아앙! 맞아! 나 사실 알파벳도 다 못 외웠어!', { act: 'cry' });
        yield* S.say('꼬마 대마왕', '지구 애들은 간식을 먹으면서 단어를 잘만 외우길래… 간식이 비결인 줄 알았다구!', { act: 'cry' });
        S.emote(n, '...', 80); yield* S.say(ME, '그래서 온 동네 간식을 훔친 거야…?', { mouth: 'n' });
        S.set(m, 'idle'); S.emote(m, 'sweat', 60); yield* S.say('꼬마 대마왕', '드, 들켰다! 이럴 땐… 도망이다!', { act: 'idle' });
        S.del(paper); S.go(m, 200, 2.2); yield* S.wait(20);
        // 키위의 혀에 붙잡힌다
        if (n === k) { const x = n.x; S.del(n); n = S.add(heroId(S), x - 10, { y: -12, z: 0 }); n.vy = -3; n.air = 1; k = S.add('kiwi', x, { z: 1 }); }
        S.go(k, 84, 5.4, 'run'); yield* S.until(() => k.to === undefined); S.set(k, 'attack', { once: 1 }); yield* S.wait(18); m.to = undefined; m.mv = null; Snd.play('hit'); S.set(m, 'shy'); S.emote(m, '!'); m.fly = a => { a.x += (k.x + 44 - a.x) * 0.2; }; yield* S.wait(24); S.set(k, 'cheer', { once: 0 }); m.fly = null; m.face = -1;
        yield* S.say('키위', '라룩! (번역: 잡았다! 맛은 별로다!)', { eye: 'happy', mouth: 'big' });
        yield* S.say(ME, '어딜 가! 넌 오늘부터 나랑 공부야. ABC부터 다시!', { eye: 'angry', mouth: 'big' }); yield* S.wait(10);

        // ---- 크림이 선생님 ----
        yield* scene(S, 'classroom', 320); const board = { s: 'ABC', w: 0 };
        S.back = (g, ox, oy) => { for (let i = 0; i < board.s.length; i++) GFX.spr(g, chalk(board.s[i]), ox - 40 + i * 40, oy - 104); };
        const T = S.add('cream', -78, { act: 'teach' }); const pupils = ['A', 'B', 'C'].map((ch, i) => S.add('mob:' + ch, S.W * 0.5 - 122 + i * 40, { z: -1, mood: 'happy' }));
        const d = S.add('mini', 20, { act: 'write', face: -1, z: 1 }); S.add('desk', 4, { z: 2, shadow: 0 }); k = S.add('kiwi', -150, { z: 0 });
        S.caption('그리고 세 시간 뒤…', 150); yield* S.fade(0); yield* S.wait(80);
        yield* S.say('크림이', '자, 큰 소리로 따라 해 봐! 에이, 비, 씨!', { eye: 'happy', mouth: 'open' });
        yield* S.say('꼬마 대마왕', '에이… 비… 씨! 수박씨!', { act: 'idle' });
        S.set(T, 'mad'); S.shake(12); S.emote(pupils[2], '!'); yield* S.say('크림이', '수박은 빼고!!', { eye: 'angry', mouth: 'big' }); S.set(T, 'teach');
        S.emote(k, '...', 70); yield* S.say('키위', '라룩. (번역: 나도 그건 알겠다.)', { eye: 'blink' });
        yield* S.fade(1, 16); board.s = ''; yield* S.wait(16); S.caption('그날 저녁, 두 번째 받아쓰기', 130); yield* S.fade(0, 16); yield* S.wait(40);
        const p1 = S.add('paper1', 0, { y: -200, z: 6, shadow: 0 }); p1.fly = a => { a.y += (-96 - a.y) * 0.08; }; yield* S.wait(50); S.set(d, 'happy'); S.party = 1; Snd.play('clear'); pupils.forEach((p, i) => { p.fly = a => { if (!a.air && (S.t + i * 9) % 34 === 0) { a.vy = -3.4; a.air = 1; } }; });
        yield* S.say('꼬마 대마왕', '배, 백 점이다! 나 태어나서 백 점 처음 받아 봐!', { act: 'happy' }); S.set(T, 'cheer');
        yield* S.say('크림이', '해냈구나! 그럼 다 같이 간식 파티 하러 가자!', { eye: 'happy', mouth: 'big' }); S.party = 0;

        // ---- 간식 파티… 인 줄 알았는데 ----
        yield* scene(S, 'village', 330); S.add('mat', 6, { z: -2, shadow: 0 });
        const c = S.add('cream', -56, { act: 'cheer' }), h = S.add('house', 104, { face: -1 }), mm = S.add('mini', 26, { act: 'happy', face: 1, z: 1 }); k = S.add('kiwi', -128, { act: 'cheer' });
        yield* S.fade(0); yield* S.say('크림이', `화이트하우스! 맡겨 둔 간식 ${o.snacks}개, 이제 꺼내 줘!`, { eye: 'happy', mouth: 'big' }); S.set(c, 'stand'); S.set(k, 'idle'); S.set(mm, 'idle');
        S.emote(h, 'sweat', 120); yield* S.wait(50); yield* S.say('화이트하우스', '그, 그게 말이지… 아주아주 안전한 창고에 넣어 뒀는데…', { eye: 'wow' });
        S.set(h, 'cheer'); Snd.play('burp'); S.shake(22); h.face = -1; for (let i = 0; i < 16; i++) { S.bits.add({ k: 'dust', x: h.x - 18, y: -16, vx: -0.8 - hash(i, 1) * 1.6, vy: -0.3 - hash(i, 2) * 0.7, life: 40, r: 3 + hash(i, 3) * 3 }); yield* S.wait(2); }
        S.caption('꺼어어어억~', 80); yield* S.wait(40); S.set(h, 'idle'); S.set(c, 'shock'); S.emote(c, '!'); S.emote(k, '!'); S.emote(mm, '!'); yield* S.wait(50);
        yield* S.say('크림이', '…설마 다 먹은 거야?', { eye: 'wow', mouth: 'o' });
        yield* S.say('화이트하우스', '배 속이 제일 안전하더라구. 소화까지 아주 안전하게 됐어!', { eye: 'happy' });
        S.set(mm, 'shy'); yield* S.say('꼬마 대마왕', '뭐야! 진짜 간식 도둑은 내가 아니라 저 집이었잖아!', { act: 'idle' });
        S.set(c, 'mad'); S.shake(40); Snd.play('bigboom'); yield* S.say('크림이', '화! 이! 트! 하! 우! 스!!!', { eye: 'angry', mouth: 'big' });
        // 추격전
        const E = S.edge + 30; S.go(h, E, 3.5); yield* S.wait(16); S.go(c, E, 3.4); S.go(k, E + 40, 3.5); S.go(mm, E + 20, 3.2, 'run'); yield* S.until(() => [h, c, k, mm].every(a => a.to === undefined));
        const L = [h, c, k, mm, ...['A', 'B', 'C'].map(ch => S.add('mob:' + ch, 0, { mood: 'happy' }))], gap = [0, 92, 150, 200, 240, 280, 320];
        L.forEach((a, i) => { a.x = E + gap[i]; S.go(a, -E - 330 + gap[i], 3.4, i === 1 || i === 2 || !i ? 'run' : 'walk'); }); yield* S.wait(60);
        if (!o.perfect) { S.banner('THE END', '모두 함께 오래오래 공부하고 먹었답니다', { y: 56 }); Snd.play('clear'); yield* S.wait(170); L.forEach((a, i) => { a.x = -E - gap[i]; S.go(a, E + 330 - gap[i], 3.4, i < 3 ? 'run' : 'walk'); }); S.hold = true; yield* S.until(() => !S.hold, 420); yield* S.fade(1); return; }
        yield* S.wait(120); yield* hidden(S);
    }
    // 분필 글씨
    const chalk = ch => prop('chalk' + ch, () => { const s = new Sculpt(36, 44, 18, 22), W = ramp('#F6F8EC', { contrast: 0.5 }); if (Mobs.GLYPH[ch]) Mobs.glyph(s, W, ch, 0, 0, 1.3, { ao: 0 }); else { const c = Txt.make(ch, { font: 'L', color: '#F6F8EC', scale: 2 }); c.c.ox = c.c.width >> 1; c.c.oy = c.c.height >> 1; return c.c; } return s.bake({ outline: false }); });

    // ---- 히든 엔딩: 한 문제도 틀리지 않았을 때 ----
    function* hidden(S) {
        yield* scene(S, 'cloud', 300); const h = S.add('house', 122, { face: -1 }), c = S.add('cream', -78, { act: 'mad' }), k = S.add('kiwi', -140, {}), m = S.add('mini', -40, { act: 'idle', z: 1 }); yield* S.fade(0);
        S.emote(h, 'sweat'); yield* S.say('화이트하우스', '자, 잠깐! 이것만은 정말 안 먹고 남겨 뒀어!', { eye: 'wow' });
        S.set(h, 'cheer'); const cake = S.add('cake', 78, { y: -10, z: 3, shadow: 0 }); cake.air = 1; cake.vy = -5; cake.fly = a => { if (a.air) a.x += (30 - a.x) * 0.05; }; Snd.play('pop'); yield* S.until(() => !cake.air); cake.x = Math.round(cake.x); S.shake(14); Snd.play('land'); S.bits.dust(cake.x, 0, 10, 0.2); S.set(h, 'idle');
        S.set(c, 'shock'); S.emote(c, 'heart', 80); yield* S.wait(40);
        yield* S.say('화이트하우스', '한 문제도 안 틀린 크림이를 위한 만점 케이크! 사실 이거 지키느라 배고파서 다른 걸 먹은 거야.', { eye: 'happy' });
        S.party = 1; for (const a of [c, k, m, h]) S.set(a, a.k === 'mini' ? 'happy' : 'cheer'); Snd.play('clear');
        yield* S.say('크림이', '화이트하우스, 최고야! 이번만 용서해 줄게!', { eye: 'happy', mouth: 'big' });
        S.banner('PERFECT!', '숨은 엔딩: 정답률 100%, 크림이는 진짜 영어 천재', { y: 30 }); Snd.play('clear'); yield* S.wait(80); S.hold = true; yield* S.until(() => !S.hold, 600); yield* S.fade(1);
    }

    // ============================================================
    // 타이틀
    // ============================================================
    const MARCH = [['house', 206], ['kiwi', 100], ['cream', 0]];          // 셋이 한 번씩만. 변신 효과가 위에 오도록 크림이를 마지막에 줄지어 지나간다
    // shark: 변신한 채로 저장된 기록이 있으면 '이어하기'를 누르기 전부터 귀요미 크림이로 걷는다. 이미 변신했으니 멈춰서 변신하지 않는다
    function title(g, t, W, H, shark) {
        const fy = H - FLOOR, oy = fy + FEET, lift = 26, span = W + 420, at = Math.round(W / 2) - 70, HOLD = shark ? 0 : 160, cycle = span / 1.6 + HOLD, turn = Math.floor(t / cycle), c = t - turn * cycle, c0 = at / 1.6;
        const hold = c >= c0 && c < c0 + HOLD ? Math.max(0.001, (c - c0) / HOLD) : 0, lap = c < c0 ? c * 1.6 : hold ? at : (c - HOLD) * 1.6, d = turn * span + lap;   // d: 지금까지 걸은 거리
        g.save(); g.translate(0, -lift); World.render(g, 'village', 40 + d * 0.075, t, W, H, fy);
        const ux = ((t * 0.7) % (W + 900)) - 80; if (ux < W + 80) GFX.spr(g, Mobs.ufo(t / 8), Math.round(ux), Math.round(H * 0.52 + lift + 18 + Math.sin(t * 0.04) * 5));
        // 크림이는 한 사람이므로 한 바퀴에 한 번, 화면 가운데에서 멈춰 변신한다. 화면 밖으로 나가면 평소 모습으로 다시 들어온다
        MARCH.forEach(([id, off]) => {
            const x = Math.round(((d - off + 180) % span + span) % span - 110), me = id === 'cream', look = me && !hold && (shark || lap >= at && lap < span - 180) ? 'shark' : id; if (x < -70 || x > W + 70) return;
            GFX.shadow(g, x, oy, { cream: 13, shark: 16, kiwi: 26, house: 30 }[look], 0.34);
            if (me && hold) return Transform.stroll(g, x, oy, hold, Heroes.frame('cream', 'cheer', Math.floor(t / 6)), Shark.frame('joy', Math.floor(t / 6)));
            GFX.spr(g, Heroes.frame(look, hold ? 'cheer' : 'walk', hold ? Math.floor(t / 6) : Heroes.stride(look, d * 1.075)), x, oy);
        });
        g.restore(); World.weather(g, 'petal', d * 0.075, t, W, H);
        const big = W >= 516, L1 = UI.logo('크림이의', { up: 1, hex: '#FF9AC8', side: '#8A2A6A' }), L2 = big ? UI.logo('잉글리쉬 어드벤쳐', { font: 'l', up: 2 }) : UI.logo('잉글리쉬 어드벤쳐', { up: 1 }), b = Math.round(Math.sin(t * 0.04) * 1.5), y0 = Math.round(Math.max(0, H - 250) * 0.25) + 26, h2 = big ? 34 : 28;
        GFX.spr(g, L1, W / 2, y0 + b); GFX.spr(g, L2, W / 2, y0 + 18 + h2 + b);
        Txt.draw(g, "CREAM'S ENGLISH ADVENTURE", W / 2, y0 + 20 + h2 * 2 + b, { font: 'b', align: 'center', color: '#FFFFFF', line: '#2A1A5A' });
        for (let i = 0; i < 5; i++) { const q = (t + i * 37) % 150; if (q < 16) UI.star(g, W / 2 + (hash(i, Math.floor((t + i * 37) / 150)) - 0.5) * (big ? 460 : 380), y0 + 30 + hash(i, 3) * 40, [1, 3, 4, 3, 1][Math.floor(q / 3.4)] || 1, '#FFFFFF'); }
    }

    return { Stage, opening, meetKiwi, meetHouse, bossIntro, bossMid, ending, title, FLOOR, FEET };
})();
