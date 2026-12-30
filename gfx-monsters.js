// ============================================================
// gfx-monsters.js - 간식 도둑 알파벳 26종, 알파벳 대마왕, UFO, 간식, 장애물, 이펙트
//  알파벳 졸개는 훔친 간식(쿠키, 젤리, 줄무늬 사탕, 초콜릿, 도넛)으로 몸이 되어 있고 도둑 복면을 썼다.
// ============================================================
'use strict';

const Mobs = (() => {
    const { ramp, Sculpt, clamp, lerp, makeCanvas, hash } = GFX;
    const TAU = Math.PI * 2;
    const mod = (a, n) => ((a % n) + n) % n;
    const WHITE = ramp('#F6F4FA', { contrast: 0.8 }), INK = ramp('#2A1A2E'), GOLD = ramp('#FFC72E', { contrast: 1.1 }), RED = ramp('#E0364A'), PINK = ramp('#FF9DB0', { contrast: 0.7 });
    const MOUTH = ramp('#8E2A3C'), TONGUE = ramp('#FF7E8C');

    // 여러 선분을 하나로 이어 붙인 굵은 획 (글자 몸통)
    function strokes(s, r, paths, rad, o = {}) {
        const seg = [];
        let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        for (const p of paths) for (let i = 0; i < p.length - 1; i++) seg.push([p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]]);
        for (const q of seg) { x0 = Math.min(x0, q[0], q[2]); x1 = Math.max(x1, q[0], q[2]); y0 = Math.min(y0, q[1], q[3]); y1 = Math.max(y1, q[1], q[3]); }
        return s._fill(r, x0 - rad - 1, y0 - rad - 1, x1 + rad + 1, y1 + rad + 1, (x, y) => {
            let best = 1e9, bx = 0, by = 0;
            for (const q of seg) {
                const dx = q[2] - q[0], dy = q[3] - q[1], t = clamp(((x - q[0]) * dx + (y - q[1]) * dy) / (dx * dx + dy * dy || 1e-6), 0, 1);
                const ex = x - q[0] - dx * t, ey = y - q[1] - dy * t, d = ex * ex + ey * ey;
                if (d < best) { best = d; bx = ex; by = ey; }
            }
            const d = Math.sqrt(best) / rad;
            if (d > 1) return null;
            const f = d < 0.35 ? 0 : (d - 0.35) / 0.65;                 // 가운데는 평평, 가장자리는 둥글게
            const nx = d > 0 ? bx / rad / d * f : 0, ny = d > 0 ? by / rad / d * f : 0;
            return Sculpt.shade(nx, ny, Math.sqrt(Math.max(0.02, 1 - nx * nx - ny * ny)));
        }, o);
    }

    const O_LOOP = [[9, 1], [4, 3.4], [2, 10.4], [4, 17.6], [9, 20], [14, 17.6], [16, 10.4], [14, 3.4], [9, 1]];
    const C_ARC = [[15, 5], [12, 1.6], [7, 1.6], [3.4, 5], [2.2, 10.4], [3.4, 16], [7, 19.6], [12, 19.6], [15, 16]];
    const GLYPH = {
        A: [[[2, 20], [9, 1], [16, 20]], [[5, 13.6], [13, 13.6]]],
        B: [[[3, 1], [3, 20], [10, 20], [14.6, 17.4], [14.6, 13], [10, 10.4], [3, 10.4]], [[10, 10.4], [13.4, 8], [13.4, 3.6], [10, 1], [3, 1]]],
        C: [C_ARC],
        D: [[[3, 1], [3, 20], [9, 20], [14, 16], [15.4, 10.4], [14, 5], [9, 1], [3, 1]]],
        E: [[[14.6, 1], [3, 1], [3, 20], [14.6, 20]], [[3, 10.4], [12.4, 10.4]]],
        F: [[[14.6, 1], [3, 1], [3, 20]], [[3, 10.4], [12.4, 10.4]]],
        G: [[...C_ARC, [15, 11.4], [10, 11.4]]],
        H: [[[3, 1], [3, 20]], [[15, 1], [15, 20]], [[3, 10.4], [15, 10.4]]],
        I: [[[4, 1], [14, 1]], [[9, 1], [9, 20]], [[4, 20], [14, 20]]],
        J: [[[7, 1], [16, 1]], [[13, 1], [13, 15], [10, 19.4], [6, 19.4], [3, 15.6]]],
        K: [[[3, 1], [3, 20]], [[15, 1], [4, 11.6]], [[7, 9.6], [15.4, 20]]],
        L: [[[3, 1], [3, 20], [14.6, 20]]],
        M: [[[1.6, 20], [3, 1], [9, 12], [15, 1], [16.4, 20]]],
        N: [[[3, 20], [3, 1], [15, 20], [15, 1]]],
        O: [O_LOOP],
        P: [[[3, 20], [3, 1], [10.4, 1], [14.6, 4], [14.6, 8.4], [10.4, 11.4], [3, 11.4]]],
        Q: [O_LOOP, [[11, 14.4], [16.4, 21]]],
        R: [[[3, 20], [3, 1], [10.4, 1], [14.4, 4], [14.4, 8], [10.4, 11], [3, 11]], [[8.6, 11], [15, 20]]],
        S: [[[14.6, 4.6], [11.4, 1.4], [6.4, 1.4], [3.2, 4.4], [4, 8], [9, 10.4], [14, 12.8], [14.8, 16.6], [11.6, 19.6], [6.4, 19.6], [3, 16.4]]],
        T: [[[1.6, 1], [16.4, 1]], [[9, 1], [9, 20]]],
        U: [[[3, 1], [3, 14], [6, 19], [12, 19], [15, 14], [15, 1]]],
        V: [[[2, 1], [9, 19.6], [16, 1]]],
        W: [[[0.6, 1], [4.6, 19.6], [9, 7], [13.4, 19.6], [17.4, 1]]],
        X: [[[2.6, 1], [15.4, 20]], [[15.4, 1], [2.6, 20]]],
        Y: [[[2, 1], [9, 11], [16, 1]], [[9, 11], [9, 20]]],
        Z: [[[2.6, 1], [15.4, 1], [2.6, 20], [15.4, 20]]]
    };
    // ---------- 알파벳 졸개 ----------
    // 색, 눈 위치(글자 격자 기준)
    const LOOK = {
        A: ['#EE4B4B', 9, 7], B: ['#4B8BF0', 8, 5.4], C: ['#F59A2E', 6.6, 6], D: ['#3FBF6A', 8.4, 6], E: ['#A45CE6', 7.4, 3], F: ['#F2B820', 7.4, 3], G: ['#28BFB0', 6.8, 6],
        H: ['#F0679C', 9, 9.6], I: ['#6A6BEE', 9, 5], J: ['#7CC83A', 11, 5], K: ['#E8652E', 6.4, 7], L: ['#38A8E8', 5, 5], M: ['#C046C8', 9, 7.4], N: ['#2FB58A', 8, 7.4], O: ['#FFA02E', 9, 3.6],
        P: ['#5B7DF2', 9, 4.4], Q: ['#E8508C', 9, 3.6], R: ['#D9483A', 9, 4.4], S: ['#46B848', 8.6, 3.6], T: ['#8A62E0', 9, 3], U: ['#F08A3C', 9, 15.4], V: ['#3CB4D8', 9, 12.6], W: ['#E2526A', 9, 11],
        X: ['#6AAE3A', 9, 9.4], Y: ['#F07AB0', 9, 8.4], Z: ['#4AC0B4', 9, 3]
    };
    const KINDS = ['cookie', 'jelly', 'candy', 'choco', 'donut'];
    const kindOf = ch => KINDS[(ch.charCodeAt(0) - 65) % 5];

    function eyes(s, x, y, mood, big = 1, gap = 6.4, look = -0.8) {
        for (const k of [-1, 1]) {
            const ex = x + k * gap / 2;
            if (mood === 'happy') { s.limb(INK, ex - 2.2 * big, y + 0.8, 0.7 * big, ex, y - 1.4 * big, 0.8 * big, { ao: 0, lift: -3 }); s.limb(INK, ex, y - 1.4 * big, 0.8 * big, ex + 2.2 * big, y + 0.8, 0.7 * big, { ao: 0, lift: -3 }); continue; }
            s.ball(WHITE, ex, y, 2.9 * big, 3.3 * big, { ao: 0.5, lift: 0.6 });
            if (mood === 'dead') { const q = Math.max(1, Math.round(big * 1.4)); for (let i = -q; i <= q; i++) { s.dot(INK, 0, ex + i, y + i); s.dot(INK, 0, ex + i, y - i); } continue; }
            s.ball(INK, ex + look * big, y + 0.5, 1.5 * big, 1.9 * big, { ao: 0, lift: -2 });
            s.dot(WHITE, 6, ex + (look - 0.4) * big, y - 0.6);
        }
    }

    const mobCache = new Map();
    const memo = (key, f) => { let c = mobCache.get(key); if (!c) mobCache.set(key, c = f()); return c; };
    // 왼쪽을 보고 걷는다. i: 걷기 0~7, mood: angry | dead | happy
    const MOB_S = 4.4;                                                       // 한 주기에 4S = 17.6px 전진
    function letter(ch, i = 0, mood = 'angry') {
        i = mod(Math.floor(i), 8);
        return memo('letter' + ch + i + mood, () => {
            const [col, ex, ey] = LOOK[ch] || LOOK.A, kind = kindOf(ch), R = ramp(kind === 'candy' ? '#FFF4F0' : kind === 'choco' ? '#7E4830' : kind === 'cookie' ? '#DE9E52' : col, { contrast: kind === 'jelly' ? 1.25 : 1.05 });
            const F = ramp(col, { contrast: 1.15 }), D2 = ramp(col, { contrast: 1.3 });
            const s = new Sculpt(80, 78, 38, 70), t = i / 8, a = t * TAU, hop = Math.abs(Math.sin(a)) * 1.8, tilt = Math.sin(a) * 0.05, K = 1.56;
            const tr = p => { const x = (p[0] - 9) * K, y = (p[1] - 20) * K; return [x * Math.cos(tilt) - y * Math.sin(tilt), x * Math.sin(tilt) + y * Math.cos(tilt) - 7.6 - hop]; };
            const at = (x, y) => tr([x, y]);
            // 팔이 붙을 자리: 어깨 높이에서 글자 획의 양 끝
            const lvX = []; for (const p of GLYPH[ch]) for (let q = 0; q < p.length - 1; q++) for (const f of [0, 0.25, 0.5, 0.75, 1]) { const y = lerp(p[q][1], p[q + 1][1], f); if (Math.abs(y - 11.6) < 3.4) lvX.push((lerp(p[q][0], p[q + 1][0], f) - 9) * K); }
            const xl = Math.min(...lvX), xr = Math.max(...lvX);
            // 등에 멘 간식 자루
            const bg = [xr + 11, -19 - hop * 1.3], SK = ramp('#C8A878');
            s.ball(ramp('#FF8FB4'), bg[0] - 1, bg[1] - 9, 3, 3); s.ball(ramp('#8AD8F8'), bg[0] + 3.4, bg[1] - 8, 2.6, 2.6); s.blob(ramp('#FFD85A'), [[bg[0] + 1, bg[1] - 13, 1], [bg[0] + 4.6, bg[1] - 7, 1], [bg[0] - 2, bg[1] - 7, 1]], { inflate: 2 });
            s.ball(SK, bg[0] + 1, bg[1], 7.6, 8); s.limb(SK, bg[0] - 3, bg[1] - 7, 1.6, bg[0] + 5, bg[1] - 7, 1.6, { ao: 0.8 }); s.tone(-1, bg[0] + 1, bg[1] - 4, bg[0] + 3, bg[1] + 5, { onRamp: SK });
            // 발: 디딘 발은 이동한 만큼 뒤로 밀린다 (왼쪽으로 걷는다)
            const foot = (ox, u, lf) => { const [fx, fy, r] = Heroes.step(u, MOB_S, 4), x = ox - fx; s.limb(F, ox * 0.9, -8 - hop * 0.5, 2, x, fy - 2.6, 1.9, { lift: lf - 0.6 }); s.blob(D2, [[x + 3, fy, 1], [x + 3.2, fy - 3], [x - 1, fy - 4], [x - 5, fy - 2 - Math.max(0, r) * 2], [x - 5.6, fy - Math.max(0, r) * 3, 1]], { inflate: 2.6, ao: 0.4, lift: lf }); };
            foot(6, t + 0.5, -0.8); foot(-5, t, 0);
            // 더듬이 (외계인 졸개)
            for (const k of [-1, 1]) { const p = at(9 + k * 2, 0.6), q = at(9 + k * 4.4, -5.6 - Math.sin(a + k) * 0.5); s.limb(F, p[0], p[1], 0.9, q[0], q[1], 0.8); s.ball(GOLD, q[0], q[1], 2.2); }
            // 팔: 뒤쪽은 자루 끈을 잡고 앞쪽은 흔든다
            const w = Math.sin(a) * 2.6;
            s.limb(F, xr, -20 - hop, 1.7, xr + 8, -15 - hop, 1.6, { lift: -0.6 }); s.ball(WHITE, xr + 8.6, -14.6 - hop, 2.7, 2.6, { lift: -0.4 });
            strokes(s, R, GLYPH[ch].map(p => p.map(tr)), 4.9, { ao: 0.9 });
            texture(s, R, kind, col, tr, ch);
            s.limb(F, xl - 2, -19 - hop, 1.7, xl - 7.6, -15 + w - hop, 1.6); s.ball(WHITE, xl - 8.2, -14.6 + w - hop, 2.8, 2.6);
            // 도둑 복면
            const e = at(ex, ey), M = ramp(kind === 'choco' ? '#E8485A' : '#3A3458', { contrast: 1.1 });
            s.ball(M, e[0], e[1], 7.8, 4, { ao: 0.6, flat: 0.5 }); s.blob(M, [[e[0] + 6.6, e[1] - 1], [e[0] + 11, e[1] - 3.4 + w * 0.3, 1], [e[0] + 9.4, e[1]], [e[0] + 10.6, e[1] + 2.6 + w * 0.3, 1]], { inflate: 1.6, ao: 0.5 });
            eyes(s, e[0], e[1], mood === 'angry' ? 'n' : mood, 0.95, 6.4);
            if (mood === 'angry') { s.line(M, 0, e[0] - 6.4, e[1] - 4, e[0] - 1.4, e[1] - 2.4); s.line(M, 0, e[0] + 1.4, e[1] - 2.4, e[0] + 6.4, e[1] - 4); s.line(M, 1, e[0] - 6.4, e[1] - 3, e[0] - 1.8, e[1] - 1.6); s.line(M, 1, e[0] + 1.8, e[1] - 1.6, e[0] + 6.4, e[1] - 3); }
            // 히죽 웃는 입
            const m = at(ex, ey + 4.6), o = { ao: 0, on: 1 };
            if (mood === 'dead') s.ball(MOUTH, m[0], m[1] + 0.6, 1.9, 2.2, { ...o, lift: -2 });
            else { s.ball(MOUTH, m[0], m[1] - 0.6, 3.6, 2.8, { ...o, lift: -2, cut: (x, y) => y > m[1] - 0.8 }); if (mood === 'happy') s.ball(TONGUE, m[0], m[1] + 1.6, 2, 1, o); else { s.dot(WHITE, 6, m[0] - 2, m[1]); s.dot(WHITE, 6, m[0] + 2, m[1]); } }
            return s.bake();
        });
    }
    // 간식 무늬
    function texture(s, R, kind, col, tr, ch) {
        const o = { onRamp: R, ao: 0 }, C = ramp(col, { contrast: 1.1 }), n = ch.charCodeAt(0);
        if (kind === 'cookie') { const K = ramp('#5E3424'); for (let i = 0; i < 26; i++) { const p = tr([hash(i, n) * 18, hash(i, n, 2) * 21]); s.ball(K, p[0], p[1], 1.5, 1.3, { ...o, lift: 0.4 }); } for (let i = 0; i < 40; i++) { const p = tr([hash(i, n, 5) * 18, hash(i, n, 6) * 21]); s.tone(hash(i, 3) > 0.5 ? 0.9 : -0.9, p[0], p[1], p[0], p[1], { onRamp: R }); } }
        else if (kind === 'candy') s._fill(C, -26, -58, 26, 0, (x, y) => mod(x + y * 0.8, 9) < 4.4 ? 4.4 - (x + 12) * 0.05 - (y + 30) * 0.03 : null, o);
        else if (kind === 'jelly') { for (const [x, y, u, v] of [[2.4, 3, 2.4, 9], [6, 0.6, 10, 0.6], [3.4, 13, 3.4, 17]]) { const p = tr([x, y]), q = tr([u, v]); s.tone(2.4, p[0] - 1, p[1], q[0] - 1, q[1], o); s.tone(1.2, p[0], p[1], q[0], q[1], o); } for (let i = 0; i < 16; i++) { const p = tr([hash(i, n) * 18, hash(i, n, 2) * 21]); s.dot(WHITE, 6, p[0], p[1], { onRamp: R }); } }
        else if (kind === 'choco') { s._fill(C, -26, -58, 26, 0, (x, y) => mod(y * 0.9 + Math.sin(x * 0.7) * 3, 11) < 2.6 ? 5 : null, o); const p = tr([3, 3]), q = tr([3, 10]); s.tone(1.6, p[0] - 1, p[1], q[0] - 1, q[1], { onRamp: R }); }
        else { const S = [WHITE, ramp('#FFE36B'), ramp('#6AD8F8'), ramp('#8AE07A'), ramp('#FF7AA8')]; for (let i = 0; i < 44; i++) { const p = tr([hash(i, n) * 18, hash(i, n, 2) * 21]), k = hash(i, n, 3) * TAU; s.line(S[i % 5], 5, p[0], p[1], p[0] + Math.cos(k) * 1.6, p[1] + Math.sin(k) * 1.6, { onRamp: R }); } }
    }

    // ---------- 알파벳 대마왕 ----------
    const VIO = ramp('#7A3AD0', { contrast: 1.15 }), CAPE = ramp('#C2284A', { contrast: 1.1 }), MET = ramp('#8E96C0', { contrast: 1.15 }), FACE = ramp('#B892F4', { contrast: 0.95 }), YEL = ramp('#FFE36B');
    const star = (s, r, x, y, R) => { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? R * 0.45 : R; p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } s.blob(r, p, { sharp: 1, inflate: 2 }); };
    const glyph = (s, r, ch, x, y, k, o = {}) => strokes(s, r, GLYPH[ch].map(p => p.map(q => [x + (q[0] - 9) * k, y + (q[1] - 10.4) * k])), Math.max(0.8, 3.1 * k), { ao: 0.5, lift: 0.4, ...o });
    // 거대한 로봇 옷을 입은 모습. mood: n | angry | hurt | dead | wind(공격 준비)
    function bossDraw(s, f, m) {
        const b = Math.sin(f) * 1.6, w = Math.cos(f) * 2, hurt = m === 'hurt' || m === 'dead', up = m === 'wind' ? 14 : 0;
        // 망토
        s.blob(CAPE, [[-20, -66 + b], [20, -66 + b], [36, -30 + w], [42 + w, -3, 1], [28, -7], [14, -2, 1], [0, -6], [-14, -2, 1], [-28, -7], [-42 + w, -3, 1], [-36, -30 - w]], { inflate: 10, lift: -0.6 });
        for (const k of [-32, -22, 22, 32]) s.tone(-1, k * 0.7, -40, k, -8, { onRamp: CAPE });
        // 장화
        for (const k of [-1, 1]) { s.limb(MET, k * 13, -20 + b * 0.5, 7, k * 14, -8, 6.4, { lift: k > 0 ? -0.7 : 0 }); s.blob(ramp('#4A3A8A'), [[k * 14 - 13, 0, 1], [k * 14 - 12, -7], [k * 14 - 2, -11], [k * 14 + 8, -8], [k * 14 + 10, 0, 1]], { inflate: 4 }); s.line(GOLD, 5, k * 14 - 11, -1, k * 14 + 9, -1); }
        // 뒤쪽 팔
        s.limb(VIO, 27, -56 + b, 7, 38, -42 - w + b, 6, { lift: -0.6 }); s.limb(MET, 37, -44 - w + b, 6.4, 40, -36 - w + b, 6.8, { lift: -0.4 }); s.ball(WHITE, 41, -29 - w + b, 7.6, 7, { lift: -0.4 });
        // 몸통: 둥근 갑옷과 배 속의 알파벳 창
        s.ball(VIO, 0, -40 + b, 30, 28, { ao: 0.8 });
        for (let i = -2; i <= 2; i++) s.tone(-0.9, i * 12, -64 + b, i * 14, -16 + b, { onRamp: VIO });
        s.limb(GOLD, -28, -22 + b, 3, 28, -22 + b, 3, { ao: 0.8, cut: (x, y) => Math.hypot(x / 30, (y + 40 - b) / 28) < 1.05 });
        s.ball(GOLD, -3, -40 + b, 16.4, 16.4, { ao: 1 }); s.ball(ramp('#2A1C5A'), -3, -40 + b, 13.4, 13.4, { ao: 0.5, flat: 0.8 });
        const ch = 'ABC'[Math.floor(((f / TAU) % 1) * 3)] || 'A';
        glyph(s, hurt ? RED : YEL, hurt ? 'X' : ch, -3, -40 + b, 0.86, { ao: 0 }); s.tone(2, -11, -47 + b, -7, -50 + b, {});
        // 어깨 갑옷과 별
        for (const k of [-1, 1]) { s.ball(MET, k * 26, -60 + b, 11, 9, { ao: 1, lift: k > 0 ? -0.4 : 0 }); s.ball(GOLD, k * 26, -66 + b, 4, 3.4); s.blob(GOLD, [[k * 30, -68 + b], [k * 38, -76 + b, 1], [k * 35, -64 + b]], { inflate: 2 }); }
        // 머리: 커다란 가면
        const hy = -82 + b * 1.3 + (m === 'hurt' ? 2 : 0), hx = m === 'hurt' ? 3 : 0;
        for (const k of [-1, 1]) s.blob(ramp('#F4E6C8', { contrast: 0.9 }), [[hx + k * 18, hy + 2], [hx + k * 31, hy - 4], [hx + k * 34, hy - 18, 1], [hx + k * 27, hy - 9], [hx + k * 18, hy - 8]], { inflate: 4 });
        s.ball(FACE, hx, hy, 25, 20, { ao: 1.2 });
        s.ball(PINK, hx - 18, hy + 6, 4, 2.4, { ao: 0, lift: 0.4, onRamp: FACE }); s.ball(PINK, hx + 14, hy + 6, 4, 2.4, { ao: 0, lift: 0.4, onRamp: FACE });
        // 눈
        if (hurt) eyes(s, hx - 2, hy - 2, 'dead', 2, 18);
        else for (const k of [-1, 1]) {
            const x = hx - 2 + k * 9; s.ball(YEL, x, hy - 1, 6.4, 6.8, { ao: 0.8, lift: 0.4 }); s.ball(INK, x - 1.6, hy, 3, 4, { ao: 0, lift: -2 }); s.dot(WHITE, 6, x - 3, hy - 3); s.dot(WHITE, 6, x - 2, hy - 3); s.dot(WHITE, 6, x - 3, hy - 2);
            if (m !== 'n') s.limb(VIO, x - 7 * k - (k < 0 ? 0 : 0), hy - 5 + 1, 2.6, x + 7 * k, hy - 10, 2.8, { ao: 0.8 }); else s.limb(VIO, x - 6, hy - 9, 1.8, x + 6, hy - 9, 1.8, { ao: 0.6 });
        }
        // 지퍼 이빨 입과 돌돌 말린 콧수염
        s.ball(MOUTH, hx - 2, hy + 9, 12, hurt ? 4 : 6.4, { ao: 0, lift: -1.4, cut: (x, y) => y > hy + 8 }); for (let i = -4; i <= 4; i++) s.blob(WHITE, [[hx - 2 + i * 2.6 - 1.4, hy + 8, 1], [hx - 2 + i * 2.6 + 1.4, hy + 8, 1], [hx - 2 + i * 2.6, hy + 11.4, 1]], { inflate: 1, ao: 0 });
        const H = ramp('#3A2A6A', { contrast: 1.2 });
        for (const k of [-1, 1]) { s.limb(H, hx - 2, hy + 6, 2.8, hx - 2 + k * 11, hy + 7, 2.6); s.limb(H, hx - 2 + k * 11, hy + 7, 2.6, hx - 2 + k * 18, hy + 3, 2); s.limb(H, hx - 2 + k * 18, hy + 3, 2, hx - 2 + k * 17, hy - 0.6, 1.3); }
        s.ball(ramp('#8A5AD8'), hx - 3, hy + 3.4, 3.6, 2.8);
        // 왕관
        s.blob(GOLD, [[hx - 19, hy - 13, 1], [hx - 23, hy - 32, 1], [hx - 11, hy - 23, 1], [hx - 1, hy - 38, 1], [hx + 10, hy - 23, 1], [hx + 22, hy - 32, 1], [hx + 18, hy - 13, 1], [hx, hy - 10]], { inflate: 5 });
        for (const [x, y, h] of [[-23, -33, '#FF5A5A'], [-1, -39, '#5AD86A'], [22, -33, '#4AB8FF']]) s.ball(ramp(h), hx + x, hy + y, 3.2);
        glyph(s, RED, 'A', hx - 11, hy - 17.4, 0.42); glyph(s, ramp('#3F8FE8'), 'B', hx - 0.6, hy - 17, 0.42); glyph(s, ramp('#3FAE5A'), 'C', hx + 9.6, hy - 17.4, 0.42);
        // 앞쪽 팔과 거대한 연필 지팡이
        const hxx = -40, hyy = -40 + w - up + b, Y = ramp('#FFC23A');
        s.limb(Y, hxx - 1, hyy + 26, 3.4, hxx + 3, hyy - 34, 3.4); s.line(Y, 2, hxx + 0.6, hyy + 26, hxx + 4.6, hyy - 32); s.limb(PINK, hxx - 1.6, hyy + 30, 3.6, hxx - 1.2, hyy + 26, 3.6); s.limb(MET, hxx - 1.2, hyy + 25, 3.8, hxx - 1, hyy + 23, 3.8);
        s.blob(ramp('#F4D2A8'), [[hxx - 0.6, hyy - 33, 1], [hxx + 7, hyy - 32.6, 1], [hxx + 4, hyy - 45, 1]], { inflate: 2 }); s.ball(INK, hxx + 3.8, hyy - 42, 1.6, 2.8, { ao: 0 }); star(s, GOLD, hxx + 1, hyy - 24, 6);
        s.limb(VIO, -27, -56 + b, 7, -37, -45 + (w - up) * 0.7 + b, 6); s.limb(MET, -36, -47 + (w - up) * 0.8 + b, 6.2, -39, -42 + (w - up) + b, 6.6); s.ball(WHITE, hxx, hyy + 2, 7.8, 7.2); s.tone(-1.2, hxx - 4, hyy + 1, hxx - 1, hyy + 1); s.tone(-1.2, hxx - 4, hyy + 4, hxx - 1, hyy + 4);
        if (hurt) for (const [x, y] of [[-20, -50], [14, -30], [20, -88]]) { s.line(INK, 1, x, y + b, x + 4, y + 4 + b, { on: 1 }); s.line(INK, 1, x + 4, y + 4 + b, x + 2, y + 8 + b, { on: 1 }); s.line(INK, 1, x + 2, y + 8 + b, x + 7, y + 12 + b, { on: 1 }); }
    }
    const BOSS_N = 12;
    // k: 낮은 화면에서 왕관이 잘리지 않게 줄여 조각하는 비율
    const boss = (i = 0, mood = 'angry', k = 1) => memo('boss' + mod(Math.floor(i), BOSS_N) + mood + k, () => { const s = new Sculpt(Math.ceil(132 * k), Math.ceil(146 * k), Math.round(66 * k), Math.round(132 * k), k); bossDraw(s, mod(Math.floor(i), BOSS_N) / BOSS_N * TAU, mood); return s.bake(); });
    const bossPortrait = mood => memo('BP' + mood, () => { const s = new Sculpt(72, 80, 37, 40 + 88 * 1.12, 1.12); s.K = 1.12; bossDraw(s, 0.4, mood); return s.bake(); });

    // 로봇 옷 속에 숨어 있던 진짜 대마왕: 조그만 꼬마 외계인. act: idle | cry | run | happy | write | hide
    const MINI = { idle: 6, cry: 4, run: 8, happy: 6, write: 6, shy: 4, sleep: 6 };
    function miniDraw(s, act, i, port) {
        const t = i / (MINI[act] || 6), a = t * TAU, j = act === 'happy' ? Math.abs(Math.sin(t * Math.PI)) : 0, b = act === 'run' ? -Math.abs(Math.sin(a)) * 1.4 : -j * 6 + Math.sin(a) * 0.4, S = FACE;
        const run = act === 'run';
        // 발
        const foot = (ox, u, lf) => { const [fx, fy] = run ? Heroes.step(u, 4.4, 4) : [0, -j * 5]; s.limb(S, ox, -7 + b, 2, ox + fx, fy - 2.4, 1.8, { lift: lf }); s.ball(ramp('#4A3A8A'), ox + fx + 1.2, fy - 1.8, 3.6, 2.2, { lift: lf, ao: 0.4, cut: (x, y) => y < fy + 0.2 }); };
        foot(3, t + 0.5, -0.8); foot(-3, t, 0);
        // 망토 조각과 몸
        s.blob(CAPE, [[-6, -17 + b], [5, -17 + b], [7, -5 + b], [-2, -3 + b], [-11 - (run ? 5 : 0), -4 + b - (run ? 4 : 0), 1]], { inflate: 4, lift: -0.5 });
        s.ball(VIO, 0, -11 + b, 6.6, 6.8); s.ball(YEL, 1.4, -10.4 + b, 3.4, 3.6, { ao: 0.3 });
        const arm = (sx, hx, hy, lf) => { s.limb(S, sx, -14 + b, 1.8, hx, hy + b, 1.7, { lift: lf }); s.ball(WHITE, hx, hy + b, 2.3, 2.2, { lift: lf }); };
        const A = { idle: [[-8, -9], [8, -9]], cry: [[-7, -20], [9, -20]], run: [[-8 + Math.cos(a) * 3, -12], [8 - Math.cos(a) * 3, -12]], happy: [[-11, -24], [11, -24]], write: [[7 + Math.sin(a) * 1.4, -9], [4, -8]], shy: [[-3, -10], [4, -10]] }[act] || [[-8, -9], [8, -9]];
        arm(5, A[1][0], A[1][1], -0.7);
        // 머리
        const hy = -28 + b, look = act === 'shy' ? -1.4 : 0.8;
        s.limb(S, 0, hy - 10, 1, -7, hy - 17, 0.8); s.ball(GOLD, -7.4, hy - 18, 2.4);
        s.ball(S, 0, hy, 14, 11.6, { ao: 1 }); for (const k of [-1, 1]) { s.dot(PINK, 4, k * 9 - 1 + 1, hy + 4); s.dot(PINK, 5, k * 9 + 1, hy + 4); s.dot(PINK, 4, k * 9 + 2, hy + 4); s.dot(PINK, 4, k * 9 + 1, hy + 5); }
        if (act === 'cry') { for (const k of [-1, 1]) { const x = 1.6 + k * 5.6; s.limb(INK, x - 2.6, hy - 0.6, 0.8, x + 2.6, hy + 0.8, 0.8, { ao: 0, lift: -3 }); const W = ramp('#7CD0F8'); s.limb(W, x + k, hy + 2, 1.1, x + k * (3 + i % 2), hy + 9, 1.5, { ao: 0.2 }); s.ball(W, x + k * (5 + i), hy + 9 + i, 1.4, 1.6, { ao: 0 }); } }
        else if (act === 'sleep') for (const k of [-1, 1]) { const x = 1.6 + k * 5.7; s.limb(INK, x - 2.8, hy + 0.2, 0.8, x, hy + 1.6, 0.8, { ao: 0, lift: -3 }); s.limb(INK, x, hy + 1.6, 0.8, x + 2.8, hy + 0.2, 0.8, { ao: 0, lift: -3 }); }
        else eyes(s, 1.6, hy, act === 'happy' ? 'happy' : 'n', 1.25, 11.4, look);
        const m = [1.8, hy + 5.6], o = { ao: 0, on: 1 };
        if (act === 'cry') s.ball(MOUTH, m[0], m[1] + 1.4, 3.4, 2.4, { ...o, lift: -1.4 }); else if (act === 'happy') { s.ball(MOUTH, m[0], m[1] - 1, 3.6, 3.4, { ...o, lift: -1.6, cut: (x, y) => y > m[1] - 1 }); s.ball(TONGUE, m[0], m[1] + 1.6, 2, 1, o); } else if (act === 'shy') { s.dot(MOUTH, 1, m[0] - 2, m[1]); s.dot(MOUTH, 1, m[0] - 1, m[1] - 1); s.dot(MOUTH, 1, m[0], m[1]); s.dot(MOUTH, 1, m[0] + 1, m[1] - 1); } else { s.line(MOUTH, 1, m[0] - 2, m[1], m[0] + 2, m[1]); s.dot(WHITE, 6, m[0] - 1, m[1] + 1); }
        // 몸보다 큰 왕관이 삐뚤게 얹혀 있다
        const c = Math.cos(0.22), n = Math.sin(0.22), cr = (x, y, z) => [3 + x * c - y * n, hy - 8 + x * n + y * c, z];
        s.blob(GOLD, [cr(-9, 0, 1), cr(-11, -9, 1), cr(-5, -5, 1), cr(0, -12, 1), cr(5, -5, 1), cr(11, -9, 1), cr(9, 0, 1)], { inflate: 3 }); for (const [x, y, h] of [[-11, -10, '#FF5A5A'], [0, -13, '#5AD86A'], [11, -10, '#4AB8FF']]) { const q = cr(x, y); s.ball(ramp(h), q[0], q[1], 1.8); }
        arm(-5, A[0][0], A[0][1], 0);
        if (act === 'write') { const h = A[0], Y = ramp('#FFC23A'); s.limb(Y, h[0] - 3, h[1] - 6 + b, 1, h[0] + 1.6, h[1] + 2 + b, 1); s.dot(INK, 0, h[0] + 2, h[1] + 3 + b); }
    }
    const mini = (act = 'idle', i = 0) => memo('M' + act + mod(Math.floor(i), MINI[act] || 6), () => { const s = new Sculpt(60, 72, 30, 64); miniDraw(s, act, mod(Math.floor(i), MINI[act] || 6)); return s.bake(); });
    const miniPortrait = act => memo('MP' + act, () => { const s = new Sculpt(72, 80, 34, 97, 1.5); s.K = 1.5; miniDraw(s, act, 1, 1); return s.bake(); });

    // ---------- UFO ----------
    // 도넛 구멍이 조종석이다. 대마왕이 구멍에서 윗몸을 내밀고, 그 위를 비치는 유리 돔이 덮는다
    function ufo(i = 0, pilot = 1) {
        i = mod(Math.floor(i), 6);
        return memo('ufo' + i + pilot, () => {
            const s = new Sculpt(140, 98, 70, 66), D2 = ramp('#4A3A8A'), HX = 29, HY = 5.6, Y0 = -5, TOP = 47;      // 구멍의 반지름과 높이, 돔의 높이
            const P = ramp('#F27AB4', { contrast: 1.1 }); s.ball(D2, 0, 13, 32, 10); s.ball(ramp('#E0A45E'), 0, 5, 58, 14); s.ball(P, 0, 1, 56, 11, { ao: 0, lift: 0.3 });
            const C = [WHITE, YEL, ramp('#6AD8F8'), ramp('#8AE07A')]; for (let k = 0; k < 46; k++) { const x = (hash(k, 1) - 0.5) * 104, y = (hash(k, 2) - 0.5) * 16 + 1, r = hash(k, 3) * TAU; s.line(C[k % 4], 5, x, y, x + Math.cos(r) * 2, y + Math.sin(r) * 1.4, { onRamp: P }); }
            s.ball(ramp('#C8803E'), 0, Y0 + 0.6, HX + 2, HY + 1.4, { flat: 1, ao: 0 }); s.ball(D2, 0, Y0, HX, HY, { flat: 1, ao: 0, lift: -2.6 });
            if (!pilot) { const R = ramp('#E0445E', { contrast: 1.1 }); s.blob(R, [[-13, Y0 + 3], [-14, Y0 - 17], [-8, Y0 - 23], [8, Y0 - 23], [14, Y0 - 17], [13, Y0 + 3]], { inflate: 6 }); star(s, YEL, 0, Y0 - 12, 5); }
            for (let k = 0; k < 7; k++) { const a = (k - 3) * 0.42, on = (k + i) % 3 === 0; s.ball(ramp(['#FF5A5A', '#FFD23A', '#5AF08A'][k % 3]), Math.sin(a) * 50, 10 + Math.cos(a) * 3, 3, 2.6, { lift: on ? 1.8 : -1 }); }
            s.ball(D2, 0, 21, 12, 4); s.ball(YEL, 0, 23, 8, 2.4, { lift: i % 2 ? 1.6 : 0 });
            const c = s.bake(), g = c.getContext('2d'), front = (x, r) => Y0 + Math.sqrt(Math.max(0, 1 - x * x / (HX * HX))) * r;
            if (pilot) {
                const K = 0.55, b = boss(0, 'n', K), [t, q] = makeCanvas(b.width, b.height), dy = Y0 + 31; q.drawImage(b, 0, 0);
                for (let x = 0; x < b.width; x++) { const y = Math.abs(x - b.ox) > HX - 3 ? Math.round(b.oy - dy + Y0 - 6) : Math.round(b.oy - dy + front(x - b.ox, HY - 1)); q.clearRect(x, y, 1, b.height); }
                g.drawImage(t, c.ox - b.ox, c.oy + dy - b.oy);
            }
            // 유리 돔: 안이 비치고, 가장자리와 왼쪽 위에만 빛이 맺힌다
            const R = HX + 1, inG = (x, y) => (x * x) / (R * R + 12) + (y < Y0 ? (y - Y0) * (y - Y0) / (TOP * TOP + 46) : (y - Y0) * (y - Y0) / (HY * HY)) <= 1, put = (x, y, col) => { g.fillStyle = col; g.fillRect(c.ox + x, c.oy + y, 1, 1); };
            for (let y = Y0 - TOP; y <= Y0 + HY; y++) for (let x = -R; x <= R; x++) {
                if (!inG(x, y)) continue; const e = y < Y0 && (!inG(x - 1, y) || !inG(x + 1, y) || !inG(x, y - 1)), u = x / R, v = (y - Y0) / TOP, d = Math.hypot(u, v), a = Math.atan2(v, u);
                if (e) put(x, y, '#1C4A66'); else if (y >= Y0 && !inG(x, y + 1)) put(x, y, '#FFE36B'); else if (y >= Y0 && !inG(x, y + 2)) put(x, y, '#C8862A');
                else if (y < Y0 && d > 0.85 && d < 0.94 && a > -2.7 && a < -2.05) put(x, y, 'rgba(255,255,255,0.85)'); else if (y < Y0 && d > 0.85 && d < 0.93 && a > -1.94 && a < -1.8) put(x, y, 'rgba(255,255,255,0.7)');
                else put(x, y, d > 0.94 ? 'rgba(90,210,226,0.55)' : 'rgba(150,240,244,0.13)');
            }
            return c;
        });
    }

    // ---------- 간식 ----------
    const SNACKS = ['cookie', 'donut', 'candy', 'pudding', 'lolly', 'ice', 'choco', 'macaron'];
    const SN = {
        cookie(s) { const C = ramp('#DE9E52'); s.ball(C, 0, -8, 8, 8, { flat: 0.5 }); for (const [x, y] of [[-3, -11], [3, -12], [0, -7], [5, -6], [-5, -6], [-1, -3], [3, -2.6]]) s.ball(ramp('#5E3424'), x, y, 1.6, 1.5, { ao: 0.3 }); },
        donut(s) { const P = ramp('#FF7EB4', { contrast: 1.1 }); s.ball(ramp('#E0A45E'), 0, -8, 8.6, 8.2); s.ball(P, 0, -9, 7.8, 6.8, { ao: 0.6 }); s.ball(ramp('#8A5232'), 0, -8.4, 2.6, 2.2, { ao: 0, lift: -1 }); const C = [WHITE, YEL, ramp('#6AD8F8')]; for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 4 + hash(i, 1) * 3; s.dot(C[i % 3], 5, Math.cos(a) * r, -9 + Math.sin(a) * r * 0.85, { onRamp: P }); } },
        candy(s) { const C = ramp('#4CB8F4', { contrast: 1.1 }); for (const k of [-1, 1]) s.blob(C, [[k * 5, -8], [k * 11, -13, 1], [k * 9.6, -8], [k * 11, -3, 1]], { inflate: 2 }); s.ball(C, 0, -8, 6.4, 6); s._fill(WHITE, -7, -15, 7, -1, (x, y) => mod(x + y, 6) < 2 ? 5 : null, { onRamp: C, ao: 0 }); },
        pudding(s) { const Y = ramp('#FFD66A'), B = ramp('#9A5228'); s.ball(ramp('#E8ECF8'), 0, -1.6, 11, 2.4); s.blob(Y, [[-6, -13, 1], [6, -13, 1], [9, -2, 1], [-9, -2, 1]], { inflate: 5 }); s.blob(B, [[-6.4, -14], [6.4, -14], [7, -9.6], [4, -8], [2, -10], [-2, -7.6], [-5, -9.6], [-7, -9]], { inflate: 3, ao: 0.6 }); s.ball(RED, 0, -15.6, 2.4); },
        lolly(s) { const C = ramp('#FF6A8A'); s.limb(WHITE, 0, -7, 1, 0, 0, 1); s.ball(C, 0, -12, 7.4, 7.4, { flat: 0.6 }); s._fill(ramp('#FFE36B'), -8, -20, 8, -4, (x, y) => { const a = Math.atan2(y + 12, x), r = Math.hypot(x, y + 12); return mod(a / TAU * 2 + r / 6, 1) < 0.42 ? 5 : null; }, { onRamp: C, ao: 0 }); },
        ice(s) { const W = ramp('#D89A52'); s.blob(W, [[-5, -9, 1], [5, -9, 1], [0, 1, 1]], { inflate: 3, tex: (x, y) => mod(x + y, 4) === 0 || mod(x - y, 4) === 0 ? -1 : 0 }); s.ball(ramp('#8AE0C8'), -2.6, -11, 4.8, 4.4); s.ball(ramp('#FFB0CC'), 2.6, -12, 4.8, 4.6); s.ball(ramp('#FFF2D0'), 0, -16, 4.6, 4.2); s.ball(RED, 1, -20.4, 1.8); },
        choco(s) { const C = ramp('#7E4830'); s.box = 0; s.blob(C, [[-7, -16, 1], [7, -16, 1], [7, -6, 1], [-7, -6, 1]], { sharp: 1, inflate: 1.6 }); for (const x of [-2.4, 2.4]) s.tone(-1.6, x, -15, x, -6, { onRamp: C }); s.tone(-1.6, -6, -11, 6, -11, { onRamp: C }); s.blob(ramp('#E8485A'), [[-8, -7, 1], [-4, -9, 1], [0, -7, 1], [4, -9, 1], [8, -7, 1], [8, 0, 1], [-8, 0, 1]], { sharp: 1, inflate: 2 }); s.line(GOLD, 6, -6, -4, 6, -4); },
        macaron(s) { const M = ramp('#C89AF4'); s.ball(M, 0, -4, 8, 4); s.limb(WHITE, -6.4, -7, 1.4, 6.4, -7, 1.4, { ao: 0.4 }); s.ball(M, 0, -10.6, 8, 5, { cut: (x, y) => y < -8 }); s.tone(1.4, -5, -13, 0, -15); }
    };
    const snack = k => { const n = SNACKS[mod(typeof k === 'number' ? k : SNACKS.indexOf(k), SNACKS.length)]; return memo('sn' + n, () => { const s = new Sculpt(28, 28, 14, 24); SN[n](s); return s.bake(); }); };
    // 도둑의 장난 소품: 딸기 케이크, 바나나 껍질
    const treat = () => memo('treat', () => { const s = new Sculpt(40, 40, 20, 35), W = ramp('#FFF4EA', { contrast: 0.7 }), Y = ramp('#F6CE7C'), S = ramp('#FF8FB8'); s.ball(ramp('#D8E0F4'), 0, -1.6, 15, 3); s._fill(Y, -11, -13, 11, -2, x => Math.abs(x) > 11 ? null : 5 - (x + 11) / 11 * 1.1); s._fill(S, -11, -9, 11, -7, x => Math.abs(x) > 11 ? null : 4 - (x + 11) / 14); s.ball(W, 0, -14, 12, 4.4, { lift: 0.6 }); for (const [x, d] of [[-9, 4], [-4, 2], [1, 5], [6, 3], [10, 4]]) s.limb(W, x, -13, 2, x, -13 + d, 1.7, { ao: 0.6 }); for (const x of [-6, 6]) s.ball(W, x, -18, 3, 2.6); s.ball(RED, 0, -21, 4.2, 4.6); s.dot(ramp('#6CC24A'), 5, -1, -26); s.dot(ramp('#6CC24A'), 4, 1, -26); s.dot(WHITE, 6, -2, -22); return s.bake(); });
    const banana = () => memo('banana', () => { const s = new Sculpt(36, 26, 18, 22), Y = ramp('#FFD83A', { contrast: 1.05 }), I = ramp('#FFF3C0', { contrast: 0.7 }); s.limb(Y, 0, -11, 2.6, -11, -2, 1.8); s.limb(Y, 0, -11, 2.6, 11, -2, 1.8); s.limb(I, 0, -10, 2.4, -3.4, -1, 1.6); s.limb(Y, 1, -10, 2.4, 4.6, -1, 1.7); s.limb(Y, 0, -11, 2.6, 0.6, -15, 1.5); s.dot(ramp('#6A4A22'), 2, 0, -17); s.dot(ramp('#6A4A22'), 2, 1, -17); return s.bake(); });
    // 히든 엔딩의 3단 케이크
    const cake = () => memo('cake', () => {
        const s = new Sculpt(116, 126, 58, 118), W = ramp('#FFF4EA', { contrast: 0.7 }), P = ramp('#FF8FB8'), tier = (y, w, h, hex) => { const C = ramp(hex, { contrast: 0.85 }); s.ball(C, 0, y, w, w * 0.2); s._fill(C, -w, y - h, w, y, x => Math.abs(x) > w ? null : 5 - (x + w) / w * 1.1); s.ball(W, 0, y - h, w, w * 0.2, { ao: 0, lift: 0.6 }); for (let i = -4; i <= 4; i++) { const x = i * w / 4.4; s.limb(W, x, y - h + 3, w * 0.12, x, y - h + 6 + (i & 1) * 5, w * 0.1, { ao: 0.6 }); } for (let i = -5; i <= 5; i++) s.ball(P, i * w / 5.4, y + (1 - Math.abs(i) / 7) * w * 0.16, 3.4, 3); };
        s.ball(ramp('#D8E0F4'), 0, -3, 52, 7); tier(-9, 42, 24, '#FFC8DC'); tier(-37, 30, 22, '#FFE6A8'); tier(-63, 18, 18, '#C8ECFA');
        for (let i = -3; i <= 3; i++) { s.ball(RED, i * 10, -34 + Math.abs(i), 3.4, 3.6); s.dot(ramp('#6CC24A'), 5, i * 10, -38 + Math.abs(i)); }
        star(s, GOLD, 0, -94, 10); s.limb(GOLD, 0, -86, 1.2, 0, -80, 1.2); for (const x of [-10, 10]) { s.limb(ramp('#8AD0FF'), x, -92, 1.4, x, -82, 1.4); s.ball(ramp('#FFB03A'), x, -95, 1.8, 2.8, { glow: 1 }); }
        return s.bake();
    });
    const trophy = () => memo('trophy', () => { const s = new Sculpt(48, 60, 24, 56), G = GOLD; s.blob(ramp('#8A4A2A'), [[-11, 0, 1], [-10, -9, 1], [10, -9, 1], [11, 0, 1]], { sharp: 1, inflate: 2 }); s.limb(G, 0, -10, 3.4, 0, -20, 2.4); for (const k of [-1, 1]) { s.limb(G, k * 12, -44, 1.8, k * 19, -40, 1.8); s.limb(G, k * 19, -40, 1.8, k * 15, -30, 1.8); s.limb(G, k * 15, -30, 1.8, k * 8, -27, 1.8); } s.blob(G, [[-14, -48, 1], [14, -48, 1], [12, -30], [5, -20], [-5, -20], [-12, -30]], { inflate: 8 }); s.ball(G, 0, -48, 14, 3, { lift: 0.8 }); star(s, WHITE, 0, -36, 7); return s.bake(); });
    // 받아쓰기 시험지
    const paper = (score, k = 1) => memo('paper' + score + k, () => {
        const w = 74, h = 92, [c, g] = makeCanvas(w, h);
        g.fillStyle = '#5A4A6A'; g.fillRect(0, 0, w, h); g.fillStyle = '#FFFBEE'; g.fillRect(1, 1, w - 2, h - 2); g.fillStyle = '#E8DCC0'; g.fillRect(1, h - 3, w - 2, 2); g.fillRect(w - 3, 1, 2, h - 2);
        Txt.draw(g, '받아쓰기', w / 2, 5, { font: 'b', align: 'center', color: '#4A3A5A' }); g.fillStyle = '#B8C8E8'; for (let y = 22; y < 74; y += 13) g.fillRect(6, y + 12, w - 12, 1);
        const A = score ? ['A', 'B', 'C', 'D'] : ['E', 'V', '3', '?']; for (let i = 0; i < 4; i++) { Txt.draw(g, `${i + 1}. ${A[i]}`, 9, 22 + i * 13, { font: 'b', color: '#3A4A8A' }); Txt.draw(g, score ? 'O' : 'X', 52, 22 + i * 13, { font: 'b', color: '#E8344A' }); }
        const s = score ? '100' : '0'; Txt.draw(g, s + '점', w / 2, 74, { font: 'L', align: 'center', color: '#E8344A' });
        c.ox = w >> 1; c.oy = h >> 1; return c;
    });

    // ---------- 장애물 ----------
    // [너비, 높이]는 실제로 부딪히는 크기
    const OB = {
        rock: [26, 20, s => { const R = ramp('#9A94A8', { contrast: 1.1 }); s.blob(R, [[-14, 0, 1], [-13, -11], [-5, -20], [5, -19], [13, -10], [14, 0, 1]], { inflate: 8 }); s.tone(-1.2, -2, -16, 2, -9, { onRamp: R }); s.tone(-1.2, 2, -9, -1, -4, { onRamp: R }); s.ball(ramp('#6CB04A'), -5, -18.6, 6, 2.6, { onRamp: R, ao: 0 }); s.ball(ramp('#6CB04A'), 9, -1.4, 5, 2.4); }],
        crate: [26, 25, s => { const C = ramp('#C08A4E'); s._fill(C, -13, -25, 13, 0, (x, y) => (mod(y + 25, 8) < 1 ? 2.2 : 4.4) - (x > 11 ? 1.2 : 0) + (x < -11 ? 0.8 : 0)); for (const x of [-13, 9]) s._fill(C, x, -25, x + 4, 0, (a, b) => a > x + 4 ? null : a < x + 1 ? 5.6 : 4.8); for (const y of [-25, -4]) s._fill(C, -13, y, 13, y + 4, (a, b) => b > y + 4 ? null : b < y + 1 ? 6 : 4.8); star(s, GOLD, 0, -12.5, 6); }],
        log: [30, 19, s => { const L = ramp('#9A6238', { contrast: 1.1 }); s.limb(L, -8, -9.5, 9, 9, -9.5, 9); s.tone(-1, -6, -13, 10, -13, { onRamp: L }); s.tone(-1, -4, -5, 12, -5, { onRamp: L }); s.ball(ramp('#EFC48A'), -9, -9.5, 6.4, 8.6, { flat: 0.7 }); s.ball(ramp('#C8884E'), -9, -9.5, 3.6, 5, { flat: 0.7, ao: 0 }); s.ball(ramp('#EFC48A'), -9, -9.5, 1.8, 2.6, { flat: 0.7, ao: 0 }); s.limb(L, 6, -17, 1.6, 9, -22, 1.4); s.ball(ramp('#6CC24A'), 11, -23, 3, 1.8, { rot: -0.4 }); }],
        cone: [22, 27, s => { const C = ramp('#FF7A2E', { contrast: 1.1 }); s.blob(C, [[-12, 0, 1], [-11, -4], [11, -4], [12, 0, 1]], { inflate: 2 }); s.blob(C, [[-8, -4, 1], [-2, -27, 1], [2, -27, 1], [8, -4, 1]], { inflate: 5 }); s._fill(WHITE, -8, -20, 8, -8, (x, y) => (y > -19 && y < -15) || (y > -12 && y < -8) ? 5 - (x + 6) * 0.16 : null, { onRamp: C, ao: 0 }); }],
        cactus: [22, 29, s => { const G = ramp('#4FAE5E', { contrast: 1.1 }); s.limb(G, 0, 0, 5.4, 0, -23, 5.2); s.limb(G, -4, -10, 2.8, -10, -12, 2.8); s.limb(G, -10, -12, 2.8, -10, -18, 2.6); s.limb(G, 4, -7, 2.8, 10, -9, 2.8); s.limb(G, 10, -9, 2.8, 10, -15, 2.6); for (let y = -24; y < -2; y += 4) for (const x of [-3, 1]) s.dot(WHITE, 6, x + (y % 8 ? 1 : 0), y); s.ball(ramp('#FF7AB0'), 0, -28.6, 3, 2.4); s.dot(GOLD, 6, 0, -29); }],
        snowman: [26, 28, s => { const W = ramp('#F2F6FF', { contrast: 0.8 }); s.ball(W, 0, -9, 12, 10); s.ball(W, 0, -22, 8, 7.6); s.dot(INK, 0, -4, -24); s.dot(INK, 0, -4, -23); s.dot(INK, 0, 1, -24); s.dot(INK, 0, 1, -23); s.limb(ramp('#FF8A2E'), -2, -21, 1.3, -7, -20, 0.5); s.limb(RED, -6, -15.6, 1.8, 6, -15.6, 1.8); s.limb(RED, 5, -15, 1.7, 7, -9, 1.6); for (const y of [-11, -7]) s.dot(INK, 1, -2, y); s.limb(ramp('#8A5A36'), 10, -12, 0.8, 15, -18, 0.6); }],
        books: [28, 24, s => { [['#E8485A', -14, 28, 8], ['#4B8BF0', -11, 24, 8], ['#FFC23A', -13, 25, 8]].forEach(([h, x, w, hh], i) => { const C = ramp(h), y = -(i + 1) * 8; s._fill(C, x, y, x + w, y + hh, (a, b) => a > x + w || b > y + hh ? null : b < y + 1 ? 5.6 : b > y + hh - 1.4 ? 2 : 4); s._fill(ramp('#FFF6DC', { contrast: 0.7 }), x + 3, y + 2, x + w, y + 6, (a, b) => a < x + 3 || a > x + w || b > y + 6 ? null : (Math.floor(b) & 1) ? 5 : 3.4, { ao: 0 }); s.line(GOLD, 5, x + 1, y + 2, x + 1, y + 6); }); }],
        crystal: [26, 28, s => { const C = ramp('#7CE0F4', { contrast: 1.15 }), P = ramp('#C88CF4', { contrast: 1.15 }); s.blob(P, [[4, 0, 1], [4, -14, 1], [8, -20, 1], [13, -13, 1], [13, 0, 1]], { sharp: 1, inflate: 3 }); s.blob(P, [[-13, 0, 1], [-14, -10, 1], [-10, -16, 1], [-6, -10, 1], [-5, 0, 1]], { sharp: 1, inflate: 3 }); s.blob(C, [[-7, 0, 1], [-7, -20, 1], [-1, -29, 1], [6, -20, 1], [6, 0, 1]], { sharp: 1, inflate: 4 }); s.tone(1.8, -4, -20, -4, -3, { onRamp: C }); s.tone(-1.2, 2, -21, 2, -1, { onRamp: C }); }],
        lava: [28, 20, s => { const R = ramp('#5A3A4A', { contrast: 1.1 }), L = ramp('#FF7A1E'); s.blob(R, [[-14, 0, 1], [-12, -12], [-4, -20], [6, -18], [13, -9], [14, 0, 1]], { inflate: 7 }); for (const p of [[-8, -12, -3, -6], [-3, -6, -6, 0], [4, -15, 6, -8], [6, -8, 2, -3], [6, -8, 11, -3]]) s.line(L, 5, ...p, { onRamp: R }); s.dot(YEL, 6, -3, -6); s.dot(YEL, 6, 6, -8); }],
        jelly: [28, 22, s => { const J = ramp('#FF6A9A', { contrast: 1.2 }); s.blob(J, [[-14, 0, 1], [-13, -14], [-8, -22], [8, -22], [13, -14], [14, 0, 1]], { inflate: 7 }); s.tone(2.4, -9, -17, -4, -20, { onRamp: J }); s.tone(1.6, -10, -14, -10, -8, { onRamp: J }); s.dot(INK, 0, -5, -10); s.dot(INK, 0, -5, -9); s.dot(INK, 0, 3, -10); s.dot(INK, 0, 3, -9); s.line(INK, 1, -2, -7, 0, -7); }],
        pencils: [28, 27, s => { [['#FFC23A', -9, 26], ['#5AC24E', 0, 22], ['#4B8BF0', 9, 25]].forEach(([h, x, hh]) => { const C = ramp(h); s._fill(C, x - 4, -hh + 8, x + 4, 0, a => a < x - 4 || a > x + 4 ? null : a < x - 1.4 ? 5.4 : a < x + 1.4 ? 4 : 2.6); s.blob(ramp('#F4D2A8'), [[x - 4, -hh + 8, 1], [x + 4, -hh + 8, 1], [x, -hh, 1]], { inflate: 1.6 }); s.dot(C, 1, x, -hh); s.dot(C, 1, x, -hh + 1); s.dot(C, 1, x - 1, -hh + 2); }); }],
        castle: [28, 24, s => { const K = ramp('#EFC47E'); s._fill(K, -14, -14, 14, 0, (x, y) => 4.6 - (x + 14) * 0.06 + (hash(Math.floor(x), Math.floor(y)) < 0.1 ? -0.8 : 0)); for (const x of [-14, -4, 6]) { s._fill(K, x, -21, x + 8, -6, a => a > x + 8 ? null : 5 - (a - x) * 0.24); for (const k of [0, 3, 6]) s._fill(K, x + k, -24, x + k + 2, -21, () => 5); } s.ball(ramp('#9A6A3A'), 0, -2, 3, 5, { ao: 0, cut: (x, y) => y < 0 }); s.line(RED, 4, 0, -24, 0, -30); s.map(['aaa', 'aa.'], 1, -30, { a: [RED, 5] }); }]
    };
    const obstacle = k => memo('ob' + k, () => { const s = new Sculpt(44, 46, 22, 40); OB[k][2](s); const c = s.bake(); c.bw = OB[k][0]; c.bh = OB[k][1]; return c; });

    // ---------- 작은 소품 ----------
    const pingball = (hex = '#FFF6E6') => memo('ball' + hex, () => { const s = new Sculpt(12, 12, 6, 6); s.ball(ramp(hex, { contrast: 0.85 }), 0, 0, 4, 4); return s.bake(); });
    // 하트: fill 0 빈 것, 1 반쪽, 2 가득
    const heart = (fill = 2, hex = '#FF4A6E') => memo('heart' + fill + hex, () => { const s = new Sculpt(16, 15, 8, 8), P = [[0, 6, 1], [-6, 0], [-5.4, -4.6], [-2, -5.2], [0, -3, 1], [2, -5.2], [5.4, -4.6], [6, 0]], E = ramp('#4A3E78'), R = ramp(hex, { contrast: 1.1 }); s.blob(E, P, { inflate: 3, lift: -0.6 }); if (fill) { s.blob(R, P, { inflate: 3, ao: 0, cut: fill === 1 ? x => x < 0 : null }); s.dot(WHITE, 6, -4, -3); s.dot(WHITE, 6, -3, -4); } return s.bake(); });

    // ---------- 이펙트 ----------
    const FX = {
        // 폭발 연기 10단계
        boom(i, hue = 'fire', size = 1) {
            i = clamp(Math.floor(i), 0, 9);
            return memo('boom' + hue + i + '_' + size, () => {
                const P = { fire: ['#FFFFFF', '#FFF1A8', '#FFC63A', '#F5792A', '#B63A2C', '#5C3450'], ice: ['#FFFFFF', '#E2FBFF', '#8FE4FA', '#46AEE8', '#3568B8', '#33356E'], holy: ['#FFFFFF', '#FCE6FF', '#E3A6FF', '#B064F0', '#7438BC', '#3E2468'], poison: ['#FFFFFF', '#EEFFB0', '#A8F04A', '#55BE36', '#2C7C3A', '#1E3E3A'], leaf: ['#FFFFFF', '#E6FFF0', '#8CF0C8', '#3CC8A0', '#1E8A88', '#1C4660'] }[hue].map(GFX.hexToRgb);
                const R = Math.round(20 * size), [c, g] = makeCanvas(R * 2, R * 2), im = g.createImageData(R * 2, R * 2), t = i / 9;
                const puffs = Array.from({ length: 9 }, (_, k) => { const a = k / 9 * TAU + GFX.hash(k, 5) * 0.7, d = (0.15 + 0.6 * Math.sqrt(t)) * R * (0.6 + GFX.hash(k, 9) * 0.5); return [Math.cos(a) * d, Math.sin(a) * d - t * 4 * size, R * (0.42 - 0.3 * t) * (0.7 + GFX.hash(k, 2) * 0.6)]; });
                if (t < 0.45) puffs.push([0, 0, R * (0.35 + t * 0.7)]);
                for (let y = 0; y < R * 2; y++) for (let x = 0; x < R * 2; x++) {
                    let v = -1;
                    for (const p of puffs) { const dx = x + 0.5 - R - p[0], dy = y + 0.5 - R - p[1], q = 1 - Math.sqrt(dx * dx + dy * dy) / p[2]; if (q > 0) v = Math.max(v, q + (dy < 0 ? 0.12 : -0.12)); }
                    if (v < 0 || (t > 0.62 && GFX.bayer(x, y) + 0.5 < (t - 0.62) * 2.2)) continue;
                    const l = clamp(Math.floor(t * 4.6 + (0.8 - v) * 2.4 + GFX.bayer(x, y) * 0.8), 0, 5), k = (y * R * 2 + x) * 4;
                    im.data[k] = P[l][0]; im.data[k + 1] = P[l][1]; im.data[k + 2] = P[l][2]; im.data[k + 3] = 255;
                }
                g.putImageData(im, 0, 0); c.ox = R; c.oy = R; return c;
            });
        },
        spark(i, hex = '#FFE36B') {
            i = clamp(Math.floor(i), 0, 3);
            return memo('spk' + i + hex, () => { const [c, g] = makeCanvas(13, 13), L = [1, 3, 5, 3][i]; g.fillStyle = hex; g.fillRect(6 - L, 6, L * 2 + 1, 1); g.fillRect(6, 6 - L, 1, L * 2 + 1); if (i === 2) { g.fillRect(5, 5, 3, 3); g.fillRect(4, 4, 1, 1); g.fillRect(8, 8, 1, 1); g.fillRect(8, 4, 1, 1); g.fillRect(4, 8, 1, 1); } g.fillStyle = '#fff'; g.fillRect(6 - (L >> 1), 6, (L >> 1) * 2 + 1, 1); g.fillRect(6, 6 - (L >> 1), 1, (L >> 1) * 2 + 1); c.ox = 6; c.oy = 6; return c; });
        },
    };

    return { letter, MOB_S, boss, BOSS_N, bossPortrait, mini, MINI, miniPortrait, ufo, snack, SNACKS, treat, banana, cake, trophy, paper, obstacle, OB, pingball, heart, FX, strokes, glyph, star, GLYPH, LOOK };
})();
