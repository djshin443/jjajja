// ============================================================
// transform.js - 10문제 연속 정답 변신 장면
//  별빛 모으기 -> 리본 -> 꽃봉오리 -> 신발, 옷, 모자 컷 -> 활짝 핀 꽃과 빛기둥 -> 마무리 자세
//  Transform.draw(g, W, H, t)  t: 0 ~ Transform.LEN (60분의 1초 단위)
// ============================================================
'use strict';

const Transform = (() => {
    const { ramp, Sculpt, clamp, lerp, css, bayer, hash, makeCanvas } = GFX;
    const TAU = Math.PI * 2, LEN = 540;
    const PINK = ramp('#F58CA6', { contrast: 1 }), SKY = ramp('#8CCDF0', { contrast: 0.95 }), GOLD = ramp('#FFD65A', { contrast: 1 }), LILAC = ramp('#C6A2F4'), LEAF = ramp('#7CCB8A');
    const ease = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
    const outBack = u => { u = clamp(u, 0, 1) - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; };
    const store = new Map();
    const memo = (k, f) => { if (!store.has(k)) store.set(k, f()); return store.get(k); };

    // 회전하는 햇살 배경. 부챗살 하나만큼 돌면 처음과 같아서 몇 장으로 이어진다
    const RAYS = 12, STEPS = 10;
    function rays(W, H, i, name, cols) {
        return memo(['rays', name, W, H, i].join(), () => {
            const [c, g] = makeCanvas(W, H), im = g.createImageData(W, H), d = im.data, cy = H * 0.52, C = cols.map(GFX.hexToRgb), last = C.length - 1;
            for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
                const dx = x - W / 2, dy = y - cy, r = Math.hypot(dx, dy) / (W * 0.56), a = ((Math.atan2(dy, dx) / TAU + 1) * RAYS + i / STEPS) % 1;
                const v = clamp(Math.round(r * last + (a < 0.5 ? 0.55 : -0.35) + bayer(x, y) * 0.9), 0, last), k = (y * W + x) * 4;
                d[k] = C[v][0]; d[k + 1] = C[v][1]; d[k + 2] = C[v][2]; d[k + 3] = 255;
            }
            g.putImageData(im, 0, 0); return c;
        });
    }
    const NIGHT = ['#7A4FC0', '#6540AE', '#523498', '#41297F', '#322066', '#25184F'];
    const DAWN = ['#FFFBE6', '#FFE9D2', '#FFD0D6', '#FBB0CC', '#E592CC', '#BE7CCB', '#8F68BE'];

    // 도트 반짝이
    function twinkle(g, x, y, s, col = '#FFFFFF', col2 = '#FFE9A0') {
        x = Math.round(x); y = Math.round(y); s = Math.round(s); if (s < 0) return;
        g.fillStyle = col2; g.fillRect(x - s, y, s * 2 + 1, 1); g.fillRect(x, y - s, 1, s * 2 + 1);
        g.fillStyle = col; const k = s >> 1; g.fillRect(x - k, y, k * 2 + 1, 1); g.fillRect(x, y - k, 1, k * 2 + 1);
        if (s > 3) g.fillRect(x - 1, y - 1, 3, 3);
    }
    const star = (R, r, i) => memo(['star', R[4], r, i].join(), () => {
        const n = Math.ceil(r) + 3, s = new Sculpt(n * 2, n * 2, n, n), P = [];
        for (let k = 0; k < 10; k++) { const a = (k / 10 + i / 20) * TAU - TAU / 4, q = k & 1 ? r * 0.5 : r; P.push([Math.cos(a) * q, Math.sin(a) * q, 1]); }
        return s.blob(R, P, { sharp: 1, inflate: r * 0.6, lift: 0.4 }).bake();
    });
    const petal = i => memo('petal' + i, () => {
        const s = new Sculpt(18, 18, 9, 9), a = i / 8 * TAU, c = Math.cos(a), n = Math.sin(a), w = 1.6 + 1.5 * Math.abs(Math.cos(a * 1.5));
        return s.blob(PINK, [[-5, 0, 1], [-1, -w], [4, -w * 0.8], [5, 0, 1], [4, w * 0.8], [-1, w]].map(p => [p[0] * c - p[1] * n, p[0] * n + p[1] * c, p[2]]), { inflate: 2.4, lift: 0.5 }).bake();
    });

    // 몸을 감아 오르는 리본. 앞쪽 절반(front)과 뒤쪽 절반을 나눠 그려 진짜로 감싸 보이게 한다
    function ribbon(g, cx, foot, R, height, from, to, spin, phase, front) {
        const N = 1100, seen = new Set();
        for (let k = Math.floor(from * N); k < to * N; k++) {
            const u = k / N, a = u * TAU * 2.6 + spin + phase, z = Math.sin(a);
            if ((z > 0) !== front) continue;
            const rad = 34 + 22 * Math.sin(u * Math.PI * 1.1 + 0.3), x = Math.round(cx + Math.cos(a) * rad), y = Math.round(foot - u * height + z * 5);
            if (seen.has(x + ',' + y)) continue; seen.add(x + ',' + y);
            const h = Math.max(2, Math.round(3 + 6 * Math.min(1, (to - u) * 9) * (0.72 + 0.28 * z))), lv = front ? clamp(Math.round(4.6 - Math.cos(a) * 1.3), 2, 6) : clamp(Math.round(2.2 - Math.cos(a)), 0, 3);
            g.fillStyle = css(R[lv]); g.fillRect(x, y, 1, h);
            g.fillStyle = css(R[Math.min(6, lv + 1)]); g.fillRect(x, y, 1, 1);
            g.fillStyle = css(R[Math.max(0, lv - 2)]); g.fillRect(x, y + h - 1, 1, 1);
        }
    }

    // 꽃: o 0 봉오리 ~ 1 활짝. 크림이 머리핀의 꽃과 같은 색. back: 크림이 뒤에 놓이는 꽃잎
    const OPEN = 12;
    const bloom = (i, back) => memo('bloom' + i + back, () => {
        const o = i / OPEN, s = new Sculpt(340, 214, 170, 204);
        const one = (dir, len, wid, lift) => {                                  // dir: 세로에서 기운 각도
            const c = Math.cos(dir), n = Math.sin(dir), P = [[-7, 0], [-wid, -len * 0.36], [-wid * 0.86, -len * 0.7], [0, -len, 1], [wid * 0.86, -len * 0.7], [wid, -len * 0.36], [7, 0]].map(q => [q[0] * c - q[1] * n, q[0] * n + q[1] * c - 8, q[2]]);
            s.blob(PINK, P, { inflate: 20, bulge: 0.8, lift, ao: 1.1, edge: 0.5 });
            for (const v of [-0.4, 0, 0.4]) { const a = [v * wid * 0.7, -len * 0.2], b = [v * wid * 0.9, -len * 0.74]; s.tone(-0.6, a[0] * c - a[1] * n, a[0] * n + a[1] * c - 8, b[0] * c - b[1] * n, b[0] * n + b[1] * c - 8, { onRamp: PINK }); }
        };
        if (back) { one(-o * 0.42, 184, 42, -0.7); one(o * 0.42, 184, 42, -0.9); one(-o * 0.98, 164, 38, -0.3); one(o * 0.98, 164, 38, -0.6); }
        else {
            one(-o * 1.42 - 0.03, lerp(186, 126, o), 42 - o * 10, 0.1); one(o * 1.42 + 0.03, lerp(186, 126, o), 42 - o * 10, -0.3);
            if (o < 0.96) one(0, lerp(172, 20, ease(o)), 46 - o * 8, 0.45);
            for (const m of [-1, 1]) s.blob(LEAF, [[m * 2, -2], [m * 22, -20 + o * 12], [m * 46, -22 + o * 16, 1], [m * 26, -4 + o * 2]], { inflate: 5, ao: 1 });
        }
        return s.bake();
    });

    // 비스듬한 띠 모양 컷. 크게 조각한 크림이의 신발, 가슴, 모자를 차례로 보여준다
    const CUTS = [
        { y: -8, R: SKY, cols: ['#EAF8FF', '#C4E8FA', '#9AD3F2', '#74B4E4'], from: -1 },
        { y: -19, R: PINK, cols: ['#FFF2F5', '#FFD6E0', '#FBB2C6', '#EE8FB0'], from: 1 },
        { y: -56, R: LILAC, cols: ['#F8F1FF', '#E3D2FC', '#C9ADF4', '#AA8AE2'], from: -1 }];
    const CK = 4;
    const cutArt = (i, W, h) => memo(['cut', i, W, h].join(), () => {
        const C = CUTS[i], [c, g] = makeCanvas(W, h), im = g.createImageData(W, h), d = im.data, P = C.cols.map(GFX.hexToRgb);
        for (let y = 0; y < h; y++) { const f = hash(y >> 1, i) * 1.5; for (let x = 0; x < W; x++) { const v = clamp(Math.round(Math.abs(x - W / 2) / (W * 0.5) * 2.2 + f + bayer(x, y) * 0.9 - 0.3), 0, 3), k = (y * W + x) * 4; d[k] = P[v][0]; d[k + 1] = P[v][1]; d[k + 2] = P[v][2]; d[k + 3] = 255; } }
        g.putImageData(im, 0, 0);
        const s = Shark.frame('front', 0, CK); GFX.spr(g, s, W / 2, h / 2 - C.y * CK);
        return c;
    });
    function cut(g, W, H, i, u) {
        const h = Math.round(H * 0.4), art = cutArt(i, W, h), inn = ease(u * 5), out = ease((u - 0.86) * 7), y0 = Math.round(H * (0.3 + 0.0 * i));
        const C = CUTS[i], shift = Math.round((1 - inn) * W * C.from - out * W * C.from), drift = Math.round((u - 0.5) * -14 * C.from), up = i === 1 ? -1 : 1;
        for (let x = 0; x < W; x += 2) {
            const X = x + shift; if (X < -2 || X >= W) continue;
            const y = y0 + Math.round((x - W / 2) * 0.09 * up), sx = clamp(x + drift, 0, W - 2);
            g.fillStyle = css(C.R[2]); g.fillRect(X, y - 5, 2, h + 10); g.fillStyle = '#FFFFFF'; g.fillRect(X, y - 3, 2, h + 6);
            g.drawImage(art, sx, 0, 2, h, X, y, 2, h);
        }
        for (let k = 0; k < 9; k++) { const q = (u * 1.6 + hash(k, i)) % 1; twinkle(g, hash(k, 9, i) * W + shift, y0 + hash(k, 5) * h, Math.sin(q * Math.PI) * 7 - 1, '#FFFFFF', css(C.R[5])); }
    }

    // 아래에서 솟는 빛기둥
    function pillar(g, cx, H, w, a) {
        for (let k = 0; k < 5; k++) { const q = Math.round(w * (1 - k * 0.18)); if (q < 1) continue; g.fillStyle = ['rgba(255,190,220,', 'rgba(255,220,200,', 'rgba(255,240,190,', 'rgba(255,250,225,', 'rgba(255,255,255,'][k] + (a * 0.55).toFixed(2) + ')'; g.fillRect(cx - q, 0, q * 2, H); }
    }
    // 디더로 번지는 하얀 화면
    function white(g, W, H, v) {
        const n = clamp(Math.round(v * 16), 0, 16); if (!n) return;
        const c = memo('white' + n, () => { const [q, qg] = makeCanvas(4, 4); qg.fillStyle = '#FFFDF4'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if ((bayer(x, y) + 0.5) * 16 < n) qg.fillRect(x, y, 1, 1); return q; });
        g.fillStyle = g.createPattern(c, 'repeat'); g.fillRect(0, 0, W, H);
    }

    const T = { gather: 0, wrap: 70, close: 150, cuts: 196, bloom: 322, rise: 350, pose: 440 };
    function draw(g, W, H, t) {
        const cx = W >> 1, foot = H - 34, open = t >= T.bloom;
        const i = Math.floor(t / 5) % STEPS;
        g.drawImage(open ? rays(W, H, i, 'dawn', DAWN) : rays(W, H, i, 'night', NIGHT), 0, 0);
        // 배경 별
        for (let k = 0; k < 46; k++) { const q = (t / 90 + hash(k, 3)) % 1; twinkle(g, hash(k) * W, (hash(k, 1) * H + H - t * (0.2 + hash(k, 2) * 0.5) % H) % H, Math.sin(q * Math.PI) * (1 + hash(k, 4) * 4) - 0.6, '#FFFFFF', open ? '#FFF3B8' : '#D8B8FF'); }

        if (t < T.cuts) {
            if (t < T.wrap + 20) for (let k = 0; k < 40; k++) {                    // 별빛이 모여든다
                const q = (t / 48 + hash(k, 7)) % 1, a = hash(k, 8) * TAU, r = (1 - q * q) * W * 0.5; if (r < 24) continue;
                twinkle(g, cx + Math.cos(a) * r, H * 0.5 + Math.sin(a) * r * 0.62, 1 + q * 3, '#FFFFFF', '#FFD65A');
            }
            GFX.light(g, cx, H * 0.52, 96 + Math.sin(t * 0.1) * 4, '#C890FF', 0.7);
            const r = ease((t - T.wrap) / 70), sp = t * 0.085, close = ease((t - T.close) / 34), oi = Math.round((1 - close) * OPEN);
            if (t >= T.close) GFX.spr(g, bloom(oi, 1), cx, H + 200 - Math.round(close * 208));
            for (const b of [0, 1]) if (r > 0) ribbon(g, cx, foot - 2, b ? SKY : PINK, 156, 0, r, sp, b * Math.PI, false);
            GFX.shadow(g, cx, foot, 30, 0.4);
            GFX.spr(g, t < T.wrap ? Heroes.big('cheer', Math.floor(t / 6)) : Heroes.big('stand', Math.floor(t / 9)), cx, foot);
            for (const b of [0, 1]) if (r > 0) ribbon(g, cx, foot - 2, b ? SKY : PINK, 156, 0, r, sp, b * Math.PI, true);
            if (t >= T.close) GFX.spr(g, bloom(oi, 0), cx, H + 200 - Math.round(close * 208));
            if (t < T.wrap + 10) { const u = outBack(t / 18), y = Math.round(lerp(-30, 12, u)); Txt.draw(g, '10문제 연속 정답!', cx, y, { font: 'L', scale: 2, align: 'center', color: ['#FFFFFF', '#FFF2A8', '#FFC94A'], line: '#5A2A7A', shadow: '#2A1248' }); }
        } else if (t < T.rise) {
            const u = (t - T.cuts) / (T.bloom - T.cuts), glow = 0.5 + 0.5 * Math.sin(t * 0.25);
            GFX.light(g, cx, H * 0.45, 130, '#FF9CC8', 0.5 + glow * 0.4);
            const shake = u > 0.85 ? Math.round(Math.sin(t * 1.7) * 2) : 0;
            GFX.spr(g, bloom(0, 1), cx + shake, H - 8); GFX.spr(g, bloom(0, 0), cx + shake, H - 8);
            if (u < 1) { const k = Math.min(2, Math.floor(u * 3)); cut(g, W, H, k, u * 3 - k); }
            else { pillar(g, cx, H, 20 + (t - T.bloom) * 9, 0.6); white(g, W, H, (t - T.bloom) / 24); }
        } else {
            const u = t - T.rise, o = Math.round(ease(u / 34) * OPEN), jump = t < T.pose, y = foot + 6 - Math.round(jump ? Math.sin(clamp(u / (T.pose - T.rise), 0, 1) * Math.PI) * 18 : 0);
            pillar(g, cx, H, Math.max(0, 96 - u * 0.9), clamp(1 - u / 110, 0, 1) * 0.5);
            for (let k = 0; k < 2; k++) { const q = (u - k * 16) / 46; if (q > 0 && q < 1) for (let j = 0; j < 40; j++) { const a = j / 40 * TAU; twinkle(g, cx + Math.cos(a) * q * W * 0.55, H * 0.5 + Math.sin(a) * q * W * 0.36, (1 - q) * 4, '#FFFFFF', '#FF9CC0'); } }
            GFX.spr(g, bloom(o, 1), cx, H + 2);
            GFX.shadow(g, cx, foot + 6, jump ? 24 : 32, 0.3);
            GFX.spr(g, jump ? Shark.frame('joy', Math.floor(u / 7), 2) : Shark.frame('pose', 0, 2), cx, y);
            GFX.spr(g, bloom(o, 0), cx, H + 2);
            for (let k = 0; k < 14; k++) {                                          // 둥글게 도는 별
                const a = k / 14 * TAU + u * 0.03, r = ease(u / 40), z = Math.sin(a); if (!jump && k & 1) continue;
                if (Math.abs(Math.cos(a) * r * 158) > 62) GFX.spr(g, star([GOLD, PINK, SKY][k % 3], 5 + z * 2 | 0, Math.floor(u / 8 + k) % 4), cx + Math.cos(a) * r * 158, H * 0.42 + z * r * 46 + Math.sin(k * 2) * 12);
            }
            for (let k = 0; k < 44; k++) { const q = (u / (150 + hash(k, 2) * 90) + hash(k, 6)) % 1, x = hash(k, 11) * W + Math.sin(u * 0.04 + k) * 14; if (Math.abs(x - cx) > 44) GFX.spr(g, petal(Math.floor(u / 7 + k) % 8), x, q * (H + 24) - 12); }   // 얼굴 앞은 비운다
            if (!jump) {
                const v = t - T.pose, e = outBack(v / 16), o2 = { font: 'L', scale: 2, align: 'center', color: ['#FFFFFF', '#FFE3EC', '#FF9DBB'], line: '#7A2A5A', shadow: '#4A1A44' };
                Txt.draw(g, '귀요미 크림이', Math.round(lerp(-190, Math.max(4, W * 0.5 - 236), e)), Math.round(H * 0.2), { ...o2, align: 'left' }); Txt.draw(g, '변신 완료!', Math.round(lerp(W + 190, Math.min(W - 6, W * 0.5 + 232), e)), Math.round(H * 0.2), { ...o2, align: 'right', color: ['#FFFFFF', '#E0F6FF', '#7CC8F0'], line: '#2A4A7A', shadow: '#1A2A54' });
                const f = clamp(v / 22, 0, 1); twinkle(g, cx + 46, y - 78, Math.sin(f * Math.PI) * 13 - 1);
            }
            white(g, W, H, 1 - u / 26);
        }
    }
    // 첫 화면용 짧은 변신: 리본이 감아 오르고, 빛기둥 속에서 모습이 바뀌고, 별과 꽃잎이 터진다
    // u: 0~1, 절반에서 빛이 몸을 다 가린 순간에 그림을 바꾼다. 언제나 한 사람만 그린다
    function stroll(g, x, foot, u, before, after) {
        const up = clamp(u / 0.42, 0, 1), off = clamp((u - 0.56) / 0.26, 0, 1), sp = u * 13, ribbons = front => { if (off < 1) for (const b of [0, 1]) ribbon(g, x, foot - 2, b ? SKY : PINK, 104, off, up, sp, b * Math.PI, front); };
        const beam = clamp(1 - Math.abs(u - 0.5) / 0.13, 0, 1), done = u >= 0.5;
        if (beam > 0) GFX.light(g, x, foot - 50, 90, '#FFE0F0', beam * 0.8);
        ribbons(false); GFX.spr(g, done ? after : before, x, foot); ribbons(true);
        if (beam > 0) for (const [k, c] of [[1, '#FFC8E0'], [0.86, '#FFE6D0'], [0.7, '#FFFFFF']]) {
            const w = Math.round(46 * ease(beam) * k); g.fillStyle = c; for (let y = 0; y <= foot + 3; y++) { const r = y > foot - 6 ? w * Math.sqrt(Math.max(0, 1 - ((y - foot + 6) / 10) ** 2)) : w, e = hash(y >> 1, Math.floor(u * 60)) * 3; g.fillRect(Math.round(x - r + e), y, Math.round(r * 2 - e * 2), 1); }
        }
        if (!done) for (let k = 0; k < 22; k++) { const q = (u * 5 + hash(k, 7)) % 1, a = hash(k, 8) * TAU, r = (1 - q) * 84; twinkle(g, x + Math.cos(a) * r, foot - 46 + Math.sin(a) * r * 0.8, q * 3, '#FFFFFF', '#FFD65A'); }
        else {
            const v = clamp((u - 0.52) / 0.48, 0, 1), r = ease(v * 1.4) * 92, s = 1 - v;
            for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + v; if (s > 0.12) GFX.spr(g, star([GOLD, PINK, SKY][k % 3], Math.max(2, Math.round(6 * s)), Math.floor(v * 14 + k) % 4), x + Math.cos(a) * r, foot - 48 + Math.sin(a) * r * 0.62); }
            if (v < 0.96) for (let k = 0; k < 18; k++) { const a = hash(k, 4) * TAU, d = 34 + hash(k, 5) * 70 * ease(v * 2), px = Math.cos(a) * d; if (Math.abs(px) > 28) GFX.spr(g, petal(Math.floor(v * 16 + k) % 8), x + px, foot - 84 + Math.sin(a) * d * 0.4 + v * v * 80); }   // 얼굴 앞은 비운다
        }
    }
    // 끊김이 없도록 미리 구워 둘 일감 목록
    function jobs(W, H) {
        const q = [];
        for (let i = 0; i < STEPS; i++) q.push(() => rays(W, H, i, 'night', NIGHT), () => rays(W, H, i, 'dawn', DAWN));
        for (let i = 0; i <= OPEN; i++) q.push(() => bloom(i, 1), () => bloom(i, 0));
        for (let i = 0; i < 6; i++) q.push(() => Heroes.big('cheer', i), () => Heroes.big('stand', i), () => Shark.frame('joy', i, 2));
        q.push(() => Shark.frame('pose', 0, 2), () => Shark.frame('front', 0, CK));
        for (let i = 0; i < 3; i++) q.push(() => cutArt(i, W, Math.round(H * 0.4)));
        return q;
    }
    return { LEN, T, draw, jobs, stroll };
})();
