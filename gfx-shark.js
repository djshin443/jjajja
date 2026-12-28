// ============================================================
// gfx-shark.js - 변신한 크림이 (하늘색 상어 모자, 은발, 귀요미 멜빵바지)
//  기준점은 발밑(0,0), 위쪽이 음수. 오른쪽을 본다.
//  K=1 게임용, K=2 이상은 큰 그림(변신, 타이틀, 엔딩)용. 같은 자세 정보를 그대로 쓴다.
// ============================================================
'use strict';

const Shark = (() => {
    const { ramp, Sculpt, lerp, clamp } = GFX;
    const TAU = Math.PI * 2, D = Math.PI / 180;
    const SKIN = ramp('#EFE8E8', { contrast: 0.7 });
    const HAIR = ramp('#DEDCE6', { contrast: 0.95 });
    const HAT = ramp('#B9DDF0', { contrast: 0.85 });
    const GILL = ramp('#4E9CC6');
    const BOW = ramp('#F6B2C0', { contrast: 0.9 });
    const FLOWER = ramp('#EE8297', { contrast: 1 });
    const BLUSH = ramp('#F7B3C2', { contrast: 0.6 });
    const INK = ramp('#1E1620');
    const BROWN = ramp('#5A3428', { contrast: 1.2 });
    const WHITE = ramp('#F7F5FA', { contrast: 0.75 });
    const TONGUE = ramp('#EE86A4', { contrast: 0.9 });
    const MOUTH = ramp('#8E2A3C');
    const DENIM = ramp('#3A3842', { contrast: 1.15 });
    const TEE = ramp('#F6B9CC', { contrast: 0.8 });
    const KNIT = ramp('#A87650', { contrast: 0.95 }), KNIT2 = ramp('#694638', { contrast: 0.95 });
    const PANTS = ramp('#F0EEF4', { contrast: 0.85 });
    const STRIPE = ramp('#F2A6BF', { contrast: 0.8 });
    const SHOE = ramp('#34313C', { contrast: 1.2 });
    const TEAR = ramp('#7CCBF6', { contrast: 0.8 });

    // 뿌리(a)와 끝(b) 사이의 꺾인 관절
    function joint(ax, ay, bx, by, l1, l2, bend) {
        const dx = bx - ax, dy = by - ay;
        const d = clamp(Math.hypot(dx, dy), 0.5, l1 + l2 - 0.05);
        const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
        const t = Math.atan2(dy, dx) + Math.acos(c) * bend;
        return [ax + Math.cos(t) * l1, ay + Math.sin(t) * l1];
    }
    // 디딘 발은 이동 속도와 똑같이 뒤로 밀린다(미끄러짐 없음). 한 주기 이동 거리 = 4S
    function step(t, S, H) {
        t = ((t % 1) + 1) % 1;
        if (t < 0.5) return [S - 4 * S * t, 0, 0];
        const u = (t - 0.5) * 2, e = u * u * (3 - 2 * u);
        return [-S + 2 * S * e, -Math.sin(u * Math.PI) * H, u < 0.5 ? 0.5 * (1 - u) : -0.3 * u];
    }
    const wrap = (i, n) => ((Math.floor(i) % n) + n) % n;
    const mirror = rows => rows.map(r => r.split('').reverse().join(''));

    // ---------- 얼굴 ----------
    const EYE_L = {
        squeeze: ['KKK....', '.KKKKK.', '...KKKK', '.KKKKK.', 'KKK.K..'],
        happy: ['..KKK..', '.KKKKK.', 'KK...KK', 'K.....K'],
        open: ['.KKKKK.', 'KKDDDKK', 'KDWWDD.', '.DWWDD.', '.DDDMD.', '.DMMWD.', '..LLL..'],
        wow: ['.KKKKK.', 'KwwwwwK', 'KwDDDwK', 'wwDWDww', 'wwDDDww', '.wwwww.'],
        angry: ['KK.....', 'KKKKK..', '.DDKKKK', '.DWWDK.', '.DWWMD.', '.DMMMD.', '..LLL..'],
        sad: ['....KKK', '.KKKKK.', 'KKDDDD.', '.DWWDD.', '.DWWMD.', '.WMMWW.', '..WWW..']
    };
    const EYE_R = Object.fromEntries(Object.entries(EYE_L).map(([k, v]) => [k, k === 'open' || k === 'sad' || k === 'wow' ? mirror(v).map(r => r.replace('DDWWD', 'DWWDD')) : mirror(v)]));
    const MOUTHS = {
        tongue: ['s.s.s', '.ppp.', '.ppp.'], smile: ['s...s', '.sss.'], open: ['sssss', 'srrrs', '.ppp.'],
        big: ['sssssss', 'srrrrrs', '.rpppr.', '..ppp..'], o: ['.ss.', 'srrs', 'srrs', '.ss.'], wave: ['.s.s.', 's.s.s'], grit: ['sssss', 'swsws', 'sssss']
    };

    function fineEye(s, kind, cx, cy, m) {                          // 큰 그림용 눈. m: 1 왼쪽, -1 오른쪽
        const o = { ao: 0, glow: 1, lift: -4 }, L = (x0, y0, r0, x1, y1, r1) => s.limb(INK, cx + x0 * m, cy + y0, r0, cx + x1 * m, cy + y1, r1, o);
        if (kind === 'squeeze') {
            L(-3.4, -2.2, 0.95, 3.2, 0.1, 0.6); L(3.2, 0.1, 0.6, -3, 2, 0.95); L(-0.8, 1.6, 0.35, -0.7, 2.9, 0.3);
            s.limb(BLUSH, cx - 3 * m, cy - 3.8, 0.3, cx + 1.6 * m, cy - 1.9, 0.25, { ao: 0 });
        } else if (kind === 'happy') { L(-3.2, 1.6, 0.6, 0, -1.6, 0.95); L(0, -1.6, 0.95, 3.2, 1.6, 0.6); }
        else {
            const wow = kind === 'wow', r = wow ? 1.7 : 2.6;
            s.ball(WHITE, cx, cy, 3.4, 3.7, { ao: 0, glow: 1 });
            s._fill(BROWN, cx - r, cy - r - 1, cx + r, cy + r + 1, (x, y) => { const u = (x - cx) / r, v = (y - cy) / (r * 1.25); return u * u + v * v > 1 ? null : v > 0.45 ? 5 : v > 0 ? 3 : 1; }, { ao: 0, glow: 1 });
            s.ball(WHITE, cx - r * 0.35, cy - r * 0.55, r * 0.36, r * 0.36, { ao: 0, glow: 1, lift: 3 }); s.ball(WHITE, cx + r * 0.4, cy + r * 0.5, r * 0.18, r * 0.18, { ao: 0, glow: 1, lift: 3 });
            const a = kind === 'angry' ? 1.4 : kind === 'sad' ? -1.2 : 0;
            L(-3.8, -1.8 - a, 0.6, 0, -3.5, 0.85); L(0, -3.5, 0.85, 3.4, -2.2 + a, 0.55);
        }
    }

    const headCache = new Map();
    // T: 옆으로 돌린 정도(0 정면, 1 반측면). 표정별로 한 번만 조각한다
    function head(eye, mouth, T, K, hatEye) {
        const key = [eye, mouth, T, K, hatEye].join();
        if (headCache.has(key)) return headCache.get(key);
        const s = new Sculpt(72 * K, 60 * K, 36 * K, 40 * K, K);
        const fs = Math.round(T * 2), hs = T * 3, op = T * 1.4, fine = K > 1;
        const tone = (x, y) => clamp((-10 * K - y) / (18 * K), -1.1, 0.75);       // 위는 희고 아래로 갈수록 파랗다
        // 지느러미
        s.blob(HAT, [[-17, -17], [-23, -11], [-28 + T * 1.6, -2.8, 1], [-24, -1], [-18, 0]], { inflate: 6, tex: tone, lift: 0.3 });
        s.blob(HAT, [[17, -18], [23, -13], [28 - T * 1.6, -4.8, 1], [24, -2.6], [18, -1]], { inflate: 6, tex: tone, lift: -0.4 });
        // 정수리 꼬리와 리본
        s.ball(WHITE, hs * 0.4, -29.4, 4.6, 3.4, { lift: 0.2 });
        // 모자
        s.blob(HAT, [[0, -28.6], [-9, -26.6], [-17, -20], [-21.6, -11], [-21.8, -2], [-18.6, 6], [-15, 10.6], [15, 10.6], [18.8, 6], [21.8, -2], [21.6, -11], [17, -20], [9, -26.6]], { inflate: 12, bulge: 0.8, tex: tone, lift: 0.35, ao: 0.8 });
        const bx = hs * 0.5;
        for (const m of [-1, 1]) {
            s.blob(BOW, [[bx + m * 1.2, -29], [bx + m * 4, -32.4], [bx + m * 7.6, -33, 1], [bx + m * 7.4, -26.4, 1], [bx + m * 3.6, -27.4]], { inflate: 2.4, ao: 0.7, lift: m < 0 ? 0.2 : -0.1 });
            s.tone(-1.1, bx + m * 3, -30, bx + m * 5, -29.4, { onRamp: BOW });
        }
        s.ball(BOW, bx, -29.2, 1.9, 2.1, { ao: 0.8, lift: 0.4 });
        // 얼굴이 나오는 구멍: 테두리, 그늘진 안쪽, 이빨
        const hole = (g, r, o) => s.blob(r, [[op, -16.4 - g], [op - 9, -13.6 - g], [op - 15.4 - g, -6], [op - 16.2 - g, 1], [op - 14.4 - g * 0.8, 8], [op - 11, 10.5], [op + 11, 10.5], [op + 14.4 + g * 0.8, 8], [op + 16.2 + g, 1], [op + 15.4 + g, -6], [op + 9, -13.6 - g]], { inflate: 0, ao: 0, ...o });
        hole(1.5, HAT, { lift: -2.1 });
        hole(0, HAIR, { lift: -2.1 });
        // 얼굴
        s.blob(SKIN, [[fs - 11, -7], [fs - 11.6, 1], [fs - 9.4, 6.6], [fs - 4, 9.8], [fs + 4, 9.8], [fs + 9.4, 6.6], [fs + 11.6, 1], [fs + 11, -7]], { inflate: 8, bulge: 0.4, lift: 0.5, ao: 0 });
        const ex = 6.8, ey = 1.6;
        if (fine) {
            for (const m of [-1, 1]) s._fill(BLUSH, fs + m * 7 - 4, 2, fs + m * 7 + 4, 8, (x, y) => { const u = (x - fs - m * 7) / 3.8, v = (y - 5) / 2.1, d = u * u + v * v; return d > 1 || GFX.bayer(Math.floor(x * K), Math.floor(y * K)) + 0.5 < d ? null : 4.4; }, { onRamp: SKIN, ao: 0 });
            fineEye(s, eye, fs - ex, ey, 1); fineEye(s, eye, fs + ex, ey, -1);
        } else {
            for (const m of [-1, 1]) for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) if ((i + j) & 1) s.dot(BLUSH, 4, fs + m * 7 - 3 + i, 5 + j, { onRamp: SKIN });
            const k = { K: [INK, 0], D: [BROWN, 1], M: [BROWN, 4], L: [BROWN, 5], W: [WHITE, 6], w: [WHITE, 5] };
            const l = EYE_L[eye], r = EYE_R[eye], y = 5 - l.length + (l.length < 6 ? 0 : 1);
            s.map(l, fs - 10, y - 1, k); s.map(r, fs + 4, y - 1, k);
        }
        // 눈썹, 입
        const by = eye === 'angry' ? 1 : eye === 'sad' || eye === 'wow' ? -1 : 0;
        s.line(HAIR, 1, fs - 6, -3.8 - by * 0.4, fs - 4.4, -3.2 + by * 0.4); s.line(HAIR, 1, fs + 4.4, -3.2 + by * 0.4, fs + 6, -3.8 - by * 0.4);
        if (fine && mouth === 'tongue') {
            s.limb(MOUTH, fs - 1.6, 5.6, 0.3, fs + 1.6, 5.6, 0.3, { ao: 0, glow: 1, lift: -1 });
            s.blob(TONGUE, [[fs - 1.5, 5.8, 1], [fs + 1.5, 5.8, 1], [fs + 1.3, 7.6], [fs, 8.2], [fs - 1.3, 7.6]], { inflate: 1.6, ao: 0 }); s.dot(TONGUE, 2, fs, 6.6);
        } else if (fine && (mouth === 'big' || mouth === 'open')) {
            const w = mouth === 'big' ? 3.4 : 2.4, h = mouth === 'big' ? 3.6 : 2.6, cut = (x, y) => y > 5;
            s.ball(MOUTH, fs, 5, w, h, { ao: 0, lift: -2, cut }); s.ball(TONGUE, fs, 5 + h * 0.7, w * 0.6, h * 0.34, { ao: 0, cut });
        } else {
            const m = MOUTHS[mouth] || MOUTHS.smile; s.map(m, fs - Math.floor(m[0].length / 2), 5, { s: [MOUTH, 2], r: [MOUTH, 3], p: [TONGUE, 4], w: [WHITE, 6] });
        }
        if (eye === 'sad' || eye === 'wow') for (const m of [-1, 1]) { s.ball(TEAR, fs + m * 10, 5.4, 1.5, 2, { ao: 0, lift: 0.6 }); s.dot(WHITE, 6, fs + m * 10 - 1, 5); }
        // 옆머리와 일자 앞머리
        const strand = (pts, o = {}) => s.blob(HAIR, pts, { inflate: 3, bulge: 0.85, ao: 0.55, lift: 0.35, ...o });
        strand([[op - 9, -12], [op - 15, -6], [op - 15.8, 1], [op - 14, 8], [op - 11, 13.4], [op - 8.6, 12.6], [fs - 10.6, 6], [fs - 10.8, -4]], { lift: 0.1 });
        strand([[op + 9, -12], [op + 15, -6], [op + 15.8, 1], [op + 14, 8], [op + 11, 13.4], [op + 8.6, 12.6], [fs + 10.6, 6], [fs + 10.8, -4]], { lift: -0.4 });
        strand([[op - 1, -15.4], [op - 9, -12.6], [fs - 11, -8], [fs - 11, -4.4, 1], [fs + 3.4, -4.4, 1], [fs + 4, -9], [op + 5, -14]], { inflate: 4 });
        strand([[op + 2, -15], [op + 8, -13], [op + 13.6, -7], [fs + 11.4, -2.6, 1], [fs + 7, -5], [fs + 3.4, -9]], { inflate: 3 });
        for (const x of [-8, -5, -2, 1]) { s.tone(-1.3, fs + x * 0.9 + 0.5, -12, fs + x, -4.4, { onRamp: HAIR }); }
        s.tone(1.4, fs - 8.6, -9.4, fs + 2, -10.4, { onRamp: HAIR });
        s.tone(-1.2, op - 13.4, -2, op - 11, 12, { onRamp: HAIR }); s.tone(1.1, op - 14.4, -3, op - 13, 7, { onRamp: HAIR }); s.tone(-1.2, op + 13.2, -2, op + 11, 12, { onRamp: HAIR });
        // 모자 이빨
        for (const p of [[[-13, -9.4, 1], [-8, -14.2, 1], [-7.6, -8.8, 1]], [[-16, -4, 1], [-13.6, -8.6, 1], [-13.4, -2.8, 1]], [[9, -13.6, 1], [13, -9.8, 1], [9.4, -9, 1]], [[13.6, -8.6, 1], [16, -4, 1], [13.2, -3, 1]]]) s.blob(WHITE, p.map(q => [q[0] + op, q[1], 1]), { sharp: 1, inflate: 2, lift: 0.8, ao: 0.6 });
        // 꽃 핀
        const fx = op + 7.4, fy = -8.6;
        s.blob(FLOWER, [[-6.4, -6.2, 1], [-2.6, -2.6, 1], [1.4, -6.6, 1], [2.6, -2.2, 1], [7.4, -2.6, 1], [5, 2], [1, 4], [-3.4, 2.4]].map(q => [q[0] + fx, q[1] + fy, q[2]]), { inflate: 3.4, ao: 0.9, lift: 0.2 });
        s.tone(-0.9, fx - 1.6, fy - 1, fx - 0.4, fy + 2.4, { onRamp: FLOWER }); s.tone(-0.9, fx + 3, fy - 1, fx + 1.6, fy + 2, { onRamp: FLOWER });
        // 모자 얼굴: 갈색 눈, 볼터치, 아가미
        for (const m of [-1, 1]) {
            const x = m * 11.3 + hs - (m > 0 ? T * 1.4 : 0), y = m < 0 ? -17.6 : -18.4;
            s._fill(BLUSH, x + m * 2 - 5, y, x + m * 2 + 5, y + 7, (X, Y) => { const u = (X - x - m * 2.2) / 4, v = (Y - y - 3.6) / 2.5, d = u * u + v * v; return d > 1 || GFX.bayer(Math.floor(X * K), Math.floor(Y * K)) + 0.5 < d ? null : 4.6; }, { onRamp: HAT, ao: 0 });
            if (hatEye === 'blink') s.limb(BROWN, x - 2.6, y + m * -0.4, 0.6, x + 2.6, y + m * 0.4, 0.6, { ao: 0, glow: 1, lift: -3 });
            else if (hatEye === 'happy') { s.limb(BROWN, x - 2.6, y + 1.2, 0.6, x, y - 1.4, 0.7, { ao: 0, glow: 1, lift: -3 }); s.limb(BROWN, x, y - 1.4, 0.7, x + 2.6, y + 1.2, 0.6, { ao: 0, glow: 1, lift: -3 }); }
            else {
                const c = Math.cos(m * 0.4), n = Math.sin(m * 0.4), wow = hatEye === 'wow', rx = 3.1, ry = wow ? 3.3 : 2.75;
                s.limb(BROWN, x - 2, y - 0.6 - (m > 0 ? 0.8 : 0), 0.7, x - 3.8, y - (m > 0 ? 2.4 : 0.8), 0.7, { ao: 0, glow: 1, lift: -3 });
                s._fill(BROWN, x - 4, y - 4, x + 4, y + 4, (X, Y) => { const a = X - x, b = Y - y, u = (a * c + b * n) / rx, v = (-a * n + b * c) / ry; return u * u + v * v > 1 ? null : v > 0.45 ? 4 : v > 0 ? 3 : 1; }, { ao: 0, glow: 1 });
                if (fine) s.ball(WHITE, x - 0.9, y - 1, 1.1, 0.8, { ao: 0, glow: 1, lift: 3, rot: -0.4 }); else { s.dot(WHITE, 6, x - 1, y - 1); s.dot(WHITE, 6, x, y - 1); }
                if (hatEye === 'angry') s.limb(HAT, x - m * -3, y - 4.4, 0.9, x - m * 3, y - 1.8, 0.9, { ao: 0.6, lift: -2 });
            }
            for (let i = 0; i < 3; i++) { const gx = m * 19 + hs * (m < 0 ? 0.6 : 0.2), gy = -10.4 + i * 2.6; s.limb(GILL, gx - 1.7, gy - m * -0.6, 0.45, gx + 1.7, gy + m * 0.6, 0.45, { ao: 0, onRamp: HAT, lift: 0.4 }); }
        }
        s.dot(BLUSH, 5, hs, -19); s.dot(BLUSH, 5, hs + 1, -19); s.dot(BLUSH, 5, hs - 1, -19);
        headCache.set(key, s);
        return s;
    }

    const turn = (h, a) => { const c = Math.cos(a), n = Math.sin(a); return (x, y, q) => [h[0] + x * c - y * n, h[1] + x * n + y * c, q]; };
    // 커다란 연필 (공격)
    function pencil(s, h, a) {
        const t = turn(h, a), P = ramp('#FFC83A', { contrast: 1.1 }), W = ramp('#F2CFA0'), E = ramp('#F58AA6'), M = ramp('#B9C2D4');
        const L = (r, x0, x1, q, o) => { const A = t(x0, 0), B = t(x1, 0); s.limb(r, A[0], A[1], q, B[0], B[1], q, { ao: 0.5, ...o }); };
        L(E, -7, -5.6, 2.7); L(M, -4.6, -3.4, 2.6); L(P, -1.6, 19, 2.6);
        s.tone(-1.2, ...t(-2, 0.6).slice(0, 2), ...t(19, 0.6).slice(0, 2), { onRamp: P });
        s.blob(W, [t(20, -2.8, 1), t(27.4, 0, 1), t(20, 2.8, 1)], { inflate: 2, sharp: 1, ao: 0 }); s.blob(INK, [t(24.6, -1.2, 1), t(28, 0, 1), t(24.6, 1.2, 1)], { inflate: 0, sharp: 1, ao: 0, lift: -3 });
    }

    // 자세 p: by 몸 높이, lean 기울기, head [x,y], ff/fb 줄무늬 다리/흰 다리의 발, hf/hb 손(어깨 기준), sway 머리카락, turn 옆돌기
    const HIP = 14, CHIN = 27.4;                                    // 평소 크림이와 전체 키가 같다(71칸)
    const TEXT = [['###.#..###..###.#', '..#.#.#...#.#.#.#', '....#..###..#.#.#', '###.#..#.#..#.#.#', '.#..#..#.#..###.#', '.#..#.#####.....#']];
    function draw(p, K = 1) {
        const s = new Sculpt(124 * K, 116 * K, 58 * K, 106 * K, K), fine = K > 1;
        const T = p.turn === undefined ? 1 : p.turn, by = p.by || 0, lean = p.lean || 0, sw = p.sway || 0, up = p.hairUp || 0;
        const hipX = p.hipX || 0, hipY = -HIP + by, chX = hipX + lean, chY = -CHIN + 1 + by;
        const hx = Math.round(chX + (p.head ? p.head[0] : 0)), hy = Math.round(chY - 10 + (p.head ? p.head[1] : 0));
        const at = pts => pts.map(q => [q[0] + hx, q[1] + hy, q[2]]);
        const HL = (p.seat ? 23 : 27) - up * 1.4;                                                // 머리카락 끝(머리 기준)
        // 뒷머리
        s.blob(HAIR, at([[-14, 4], [-14.8 + sw * 0.4, 11], [-14.8 + sw, 18], [-14.6 + sw * 1.4, HL, 1], [-8 + sw * 1.3, HL + 1.4], [0 + sw, HL - 1], [8 + sw * 1.3, HL + 1.4], [14.6 + sw * 1.4, HL, 1], [14.8 + sw, 18], [14.8 + sw * 0.4, 11], [14, 4]]), { inflate: 6, lift: -0.9 });
        for (const k of [-13, -9, -4, 4, 9, 13]) s.tone(-0.9, hx + k, hy + 11, hx + k + sw * 1.2, hy + HL - 1, { onRamp: HAIR });

        // ---- 팔: 줄무늬 니트, 아래로 넓어지는 소매 ----
        const shF = [chX - 7.4, chY + 4.4], shB = [chX + 7.4, chY + 4.4], U = 5.6, L = 6, AR = 0.7;
        const arm = (sh, h0, front) => {
            const h = [h0[0] * AR, h0[1] * AR, h0[2]];
            const d = Math.hypot(h[0], h[1]), k = d > U + L - 0.2 ? (U + L - 0.2) / d : 1, hand = [sh[0] + h[0] * k, sh[1] + h[1] * k];
            const e = joint(sh[0], sh[1], hand[0], hand[1], U, L, h[2] || 1), lf = front ? 0 : -0.7;
            const an = Math.atan2(hand[1] - e[1], hand[0] - e[0]), ux = Math.cos(an), uy = Math.sin(an);
            const cuff = [hand[0] - ux * 1.8, hand[1] - uy * 1.8];
            s.ball(SKIN, hand[0] - uy * 0.8 + ux * 0.6, hand[1] + ux * 0.8 + uy * 0.6, 2.5, 2.6, { lift: lf + 0.2, ao: 0.4 });
            for (const [R, on] of [[KNIT, 0], [KNIT2, 1]]) {
                const seg = (a, b, r0, r1, off) => {
                    const vx = b[0] - a[0], vy = b[1] - a[1], l = Math.hypot(vx, vy) || 1;
                    s.limb(R, a[0], a[1], r0, b[0], b[1], r1, { lift: lf, ao: on ? 0 : 0.8, cut: (x, y) => { const q = ((x - a[0]) * vx + (y - a[1]) * vy) / l + off; return !on || ((q % 4) + 4) % 4 < 1.9; } });
                };
                seg(sh, e, 2.9, 3.3, 0); seg(e, cuff, 3.3, 4, U);
            }
            const c0 = [cuff[0] + ux * 2.8, cuff[1] + uy * 2.8];
            s.ball(WHITE, c0[0] + uy * 2.2, c0[1] - ux * 2.2, 1.3, 1, { ao: 0, lift: lf });       // 소매 발바닥 무늬
            if (p.grip) s.ball(SKIN, hand[0], hand[1], 2.5, 2.4, { lift: lf, ao: 0.4 });
            return hand;
        };
        const hb = p.hb || [11, 11.6, -1], hf = p.hf || [-11, 11.6], hands = {};
        if (!p.armBOver) hands.b = arm(shB, hb, false);
        if (!p.armFOver) hands.f = arm(shF, hf, true);

        // ---- 다리: 줄무늬 양말 / 골지 양말과 반창고 ----
        const leg = (ox, f, near, lf) => {
            const a = [hipX + ox, hipY], foot = [f[0], f[1] - 4], n = (HIP - 4) * 0.52, k = joint(a[0], a[1], foot[0], foot[1], n, n, -1);
            s.limb(PANTS, k[0], k[1], 3.9, foot[0], foot[1] - 0.4, 3.7, { lift: lf, ao: 0.3 });
            const vx = foot[0] - k[0], vy = foot[1] - k[1], l = Math.hypot(vx, vy) || 1;
            if (near) s.limb(STRIPE, k[0], k[1], 3.9, foot[0], foot[1] - 0.4, 3.7, { lift: lf, ao: 0, cut: (x, y) => { const q = ((x - k[0]) * vx + (y - k[1]) * vy) / l; return ((q % 3) + 3) % 3 < 1.5; } });
            else for (const q of [-2, 0.4, 2.6]) s.tone(-0.8, k[0] + q, k[1] + 1, foot[0] + q, foot[1] - 1, { onRamp: PANTS });
            s.limb(PANTS, a[0], a[1], 4.7, k[0], k[1] - 0.6, 4.4, { lift: lf + 0.2, ao: 1 });       // 무릎까지 오는 흰 바지
            if (near) { const ax = k[0] - a[0], ay = k[1] - 0.6 - a[1], al = Math.hypot(ax, ay) || 1; s.limb(STRIPE, a[0], a[1], 4.7, k[0], k[1] - 0.6, 4.4, { lift: lf + 0.2, ao: 0, cut: (x, y) => { const q = ((x - a[0]) * ax + (y - a[1]) * ay) / al; const w = q - al * 0.42; return w > 0 && w % 3.2 < 1.6; } }); }
            else { const bx = (a[0] + k[0]) / 2 + 0.4, b = (a[1] + k[1]) / 2 + 2.6; s.limb(BLUSH, bx - 1.8, b, 1.1, bx + 2, b, 1.1, { onRamp: PANTS, ao: 0, lift: 0.8 }); s.dot(INK, 0, bx - 0.6, b); s.dot(INK, 0, bx + 1.6, b); }
            // 끈 운동화
            const r = f[2] || 0, c = Math.cos(r), m = Math.sin(r), q = (x, y, z) => [foot[0] + x * c - y * m, foot[1] + x * m + y * c, z], fw = T * 1.6;
            s.blob(SHOE, [q(-4.6, 3.6, 1), q(-4.6, -0.4), q(-3, -1.8), q(3, -1.8), q(4.8 + fw * 0.4, 0.2), q(5 + fw, 3.6, 1)], { inflate: 3, lift: lf + 0.2, ao: 0.7 });
            s.limb(WHITE, ...q(-4.2, 3).slice(0, 2), 0.95, ...q(4.8 + fw, 3).slice(0, 2), 0.95, { lift: lf, ao: 0.3 });
            s.ball(WHITE, ...q(3.6 + fw, 2).slice(0, 2), 1.7, 1.5, { lift: lf, ao: 0 });
            const lace = (x0, y0, x1, y1) => { const A = q(x0 + fw * 0.6, y0), B = q(x1 + fw * 0.6, y1); fine ? s.limb(WHITE, A[0], A[1], 0.42, B[0], B[1], 0.42, { ao: 0.3, lift: lf + 0.5 }) : s.line(WHITE, 5 + (lf < -0.5 ? -1 : 0), A[0], A[1], B[0], B[1]); };
            if (fine) { lace(-1.9, 0.6, 1.6, 1.8); lace(1.6, 0.6, -1.9, 1.8); for (const w of [-1, 1]) { lace(0, -0.6, w * 2.2, -1.8); lace(w * 2.2, -1.8, w * 2.7, -0.6); lace(w * 2.7, -0.6, 0, -0.6); } }
            else { lace(-2, -1, -1, 0); lace(2, -1, 1, 0); }
        };
        if (!p.seat) { leg(3.9, p.fb || [4.6, 0], false, -0.5); leg(-3.9, p.ff || [-4.6, 0], true, 0); }

        // ---- 분홍 줄무늬 티, 흰 깃, 까만 멜빵바지 ----
        const m0 = (chX + hipX) / 2, tx = T * 0.8;
        s.blob(TEE, [[chX - 8, chY - 1], [chX + 8, chY - 1], [chX + 9.4, chY + 4], [m0 + 9, chY + 10], [m0 - 9, chY + 10], [chX - 9.4, chY + 4]], { inflate: 5, ao: 0.4 });
        for (let y = 2; y < 10; y += 3) s.limb(WHITE, chX - 11, chY + y, 0.7, chX + 11, chY + y, 0.7, { onRamp: TEE, ao: 0 });
        s.blob(DENIM, [[hipX - 8.6, hipY - 3.6, 1], [hipX + 8.6, hipY - 3.6, 1], [hipX + 9, hipY + 1.8, 1], [hipX + 0.6, hipY + 2.2, 1], [hipX, hipY + 1], [hipX - 0.6, hipY + 2.2, 1], [hipX - 9, hipY + 1.8, 1]], { inflate: 4, ao: 1 });
        for (const m of [-1, 1]) for (let i = 1; i < 9; i += 2) s.dot(WHITE, 2, hipX + m * i, hipY + 1, { onRamp: DENIM });
        s.blob(WHITE, [[chX - 6.4 + tx, chY - 1, 1], [chX + 6.4 + tx, chY - 1, 1], [chX + 4.6 + tx, chY + 4.6, 1], [chX + tx, chY + 2.8, 1], [chX - 4.6 + tx, chY + 4.6, 1]], { sharp: 1, inflate: 3, ao: 0.8 });
        const bt = chY + 4.2;                                                      // 가슴판 윗선
        for (const m of [-1, 1]) s.limb(DENIM, chX + m * 7.4 + tx, chY - 1, 1.4, chX + m * 7.2 + tx, bt + 1, 1.4, { ao: 0.6, lift: 0.4 });
        s.blob(DENIM, [[chX - 8 + tx, bt, 1], [chX + 8 + tx, bt, 1], [m0 + 9.4 + tx * 0.5, hipY - 0.6, 1], [m0 - 9.4 + tx * 0.5, hipY - 0.6, 1]], { sharp: 1, inflate: 3, bulge: 0.6, ao: 0.8, lift: 0.2 });
        for (const m of [-1, 1]) { s.ball(WHITE, chX + m * 7 + tx, bt + 0.8, 1.3, 1.3, { ao: 0.6 }); }
        s.tone(-1.4, hipX - 9, hipY - 0.4, hipX + 9, hipY - 0.4, { onRamp: DENIM }); s.tone(1.1, hipX - 9, hipY + 0.6, hipX + 9, hipY + 0.6, { onRamp: DENIM });
        if (p.seat) leg(-1, p.ff, true, 0);
        // 가슴의 "귀요미"
        const X = m0 + tx, Y = bt + 1.4;
        if (fine) {
            const st = (x0, y0, x1, y1) => s.limb(WHITE, X + (p.mir ? -1 : 1) * x0, Y + y0, 0.4, X + (p.mir ? -1 : 1) * x1, Y + y1, 0.4, { ao: 0.5, glow: 1, lift: 0.8 });
            st(-7.4, 0.4, -4.6, 0.4); st(-4.6, 0.4, -5, 2.4); st(-7.8, 3.6, -4, 3.6); st(-6, 3.6, -6, 6); st(-3, 0, -3, 6.2);
            for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, b = (i + 1) / 10 * TAU; st(Math.cos(a) * 1.6, 1.6 + Math.sin(a) * 1.5, Math.cos(b) * 1.6, 1.6 + Math.sin(b) * 1.5); }
            st(-0.8, 4.2, -0.8, 5.8); st(0.8, 4.2, 0.8, 5.8); st(-2.1, 5.9, 2.1, 5.9);
            st(3.4, 0.8, 5.8, 0.8); st(3.4, 4.8, 5.8, 4.8); st(3.4, 0.8, 3.4, 4.8); st(5.8, 0.8, 5.8, 4.8); st(7.4, 0, 7.4, 6.2);
        } else s.map(p.mir ? mirror(TEXT[0]) : TEXT[0], Math.round(m0) - 8, Math.round(Y), { '#': [WHITE, 5] });

        // ---- 앞으로 내려온 긴 옆머리 ----
        const lock = m => {
            const b = m < 0 ? 0.1 : -0.35, w = sw * 1.2, o = T * 0.6;
            s.blob(HAIR, at([[m * 9.8 + o, 8], [m * 14.6 + o, 8], [m * 15.4 + w * 0.5, 14], [m * 15.4 + w, HL - 5, 1], [m * 13 + w, HL - 3.6], [m * 11.8 + w, HL - 5, 1], [m * 11.2 + w * 0.5, 14]]), { inflate: 3, lift: b, ao: 0.9 });
            s.tone(-1.3, hx + m * 12.4 + o, hy + 12, hx + m * 12.2 + w, hy + HL - 6, { onRamp: HAIR }); s.tone(1, hx + m * 13.8 + o, hy + 14, hx + m * 13.8 + w * 0.8, hy + HL - 12, { onRamp: HAIR });
            s.limb(HAIR, hx + m * 9.4 + o, hy + 10, 0.7, hx + m * 11 + w, hy + HL - 7, 0.5, { ao: 0.5, lift: b });
        };
        lock(1); lock(-1);
        s.stampOn(head(p.eye || 'squeeze', p.mouth || 'tongue', T, K, p.hat || 'n'), hx * K, hy * K);
        // 모자 귀덮개: 끝이 꼬리지느러미처럼 갈라진다
        for (const m of [-1, 1]) {
            const w = sw * 0.8, o = T * 0.8, l = m < 0 ? 0 : -0.6;
            const tex = (x, y) => (y / K - hy < 11 ? -0.6 : 0.2);
            s.blob(HAT, at([[m * 21.4, -1], [m * 19.4, 6], [m * 16.4 + o + w * 0.4, 11], [m * 16.2 + o + w, 14.5], [m * 17 + o + w, 17.6, 1], [m * 14.6 + o + w, 16], [m * 12.6 + o + w, 18, 1], [m * 11.4 + o + w, 14.5], [m * 12.4 + o + w * 0.4, 10.5], [m * 14.8 + o, 6], [m * 16.8 + o, -1]]), { inflate: 3.4, lift: l, ao: 0.7, tex });
            s.tone(-1.1, hx + m * 15 + o, hy + 6, hx + m * 12.8 + o + w * 0.4, hy + 12, { onRamp: HAT });
        }
        if (p.armBOver) hands.b = arm(shB, hb, false);
        if (p.armFOver) hands.f = arm(shF, hf, true);
        if (p.pencil !== undefined) { pencil(s, hands.b, p.pencil * D); s.ball(SKIN, hands.b[0], hands.b[1], 2.6, 2.5, { ao: 0.5 }); }
        if (p.itemFront) p.itemFront(s, hands, hx, hy);
        s.hands = hands; s.headAt = [hx, hy];
        return s;
    }

    // ---------- 동작표 ----------
    const off = (p, dx) => [p[0] + dx, p[1], p[2]];
    // 연필 휘두르기: 뒤로 감기 3장, 휘두름 2장, 마무리 2장. [손x, 손y, 연필각, 기울기]
    const SWING = [[13, -2, -66, -0.6], [13, -6, -88, -1.8], [12, -9, -104, -2.6], [11, -6, -38, 1.6], [13, 2, 8, 3], [12, 5, 24, 2.6], [10, 5, -8, 1.2]];
    const ACT = {
        pose: { n: 1, f: () => ({ turn: 0, hf: [-12, 9], hb: [14, -9, -1], armBOver: true, ff: [-6, 0], fb: [6, 0], hat: 'happy' }) },
        front: { n: 6, f: (t, i) => { const b = Math.sin(t * TAU); return { turn: 0, by: b * 0.3, head: [0, b > 0.3 ? 1 : 0], sway: b * 0.3, hat: i === 5 ? 'blink' : 'n' }; } },
        idle: { n: 6, f: (t, i) => { const b = Math.sin(t * TAU); return { by: b * 0.3, head: [0, b > 0.3 ? 1 : 0], hf: [-11, 11.4 + b * 0.5], hb: [10.6, 11.4 + b * 0.5, -1], sway: b * 0.5, hat: i === 5 ? 'blink' : 'n' }; } },
        walk: { n: 8, S: 5, f: t => { const c = Math.cos(t * TAU), b = Math.abs(Math.sin(t * TAU)); return { ff: off(step(t, 5, 3.4), -1.8), fb: off(step(t + 0.5, 5, 3.4), 2.6), by: -b * 1.2 + 0.4, lean: 0.8, hf: [-9 - c * 4, 12 - Math.abs(c) * 1.4], hb: [9 + c * 4, 12 - Math.abs(c) * 1.4, -1], sway: -1 - Math.sin(t * TAU * 2) * 0.8, hairUp: b * 0.6 }; } },
        run: { n: 8, S: 7, f: t => { const c = Math.cos(t * TAU), b = Math.abs(Math.sin(t * TAU)); return { ff: off(step(t, 7, 5), -1.6), fb: off(step(t + 0.5, 7, 5), 2.4), by: -b * 2 + 0.6, lean: 2.2, hf: [-9 - c * 5.4, 9 - Math.abs(c)], hb: [10 + c * 5, 9 - Math.abs(c), -1], sway: -2.6 - Math.sin(t * TAU * 2), hairUp: 1.4 + b, mouth: 'open' }; } },
        jump: { n: 3, f: (t, i) => [
            { by: -1, ff: [-6, -2, 0.6], fb: [4, -4, 0.1], hf: [-9, 4], hb: [10, 0, -1], armBOver: true, sway: -0.8, mouth: 'open' },
            { by: -1, ff: [-6, -5, 0.4], fb: [6, -5, -0.2], hf: [-11, -4], hb: [11, -5, -1], armBOver: true, armFOver: true, hairUp: 1.6, eye: 'happy', mouth: 'big', hat: 'happy' },
            { by: -0.6, ff: [-5, -2, 0.1], fb: [5, -2, -0.3], hf: [-10, -8], hb: [10, -8, -1], armBOver: true, armFOver: true, hairUp: 4, eye: 'wow', mouth: 'o', hat: 'wow' }][i] },
        attack: { n: 7, f: (t, i) => { const [x, y, a, l] = SWING[i]; return { ff: i < 3 ? [-5, 0] : [-8, 0, 0.3], fb: i < 3 ? [4, i ? -2 : 0] : [8.6, 0], lean: l, by: i === 2 ? -0.6 : i > 3 ? 1.2 : 0.3, hb: [x, y, -1], hf: i < 3 ? [-8, 8] : [-11, 3], armBOver: true, eye: i > 1 && i < 6 ? 'angry' : 'squeeze', mouth: i > 2 && i < 6 ? 'big' : 'grit', hat: i > 1 && i < 6 ? 'angry' : 'n', sway: i < 3 ? 1.4 : -2.4, hairUp: i > 2 ? 1.6 : 0, pencil: a }; } },
        hurt: { n: 3, f: (t, i) => ({ by: [0, 0.8, 0.4][i], lean: [-2, -3, -2][i], head: [-1, 0], ff: [-6, 0], fb: [[6, -5, -0.5], [6.6, -3, -0.4], [5, -1, -0.2]][i], hf: [-11, [-4, 0, 4][i]], hb: [11, [-6, -2, 3][i], -1], armBOver: true, eye: ['wow', 'squeeze', 'sad'][i], mouth: ['o', 'wave', 'wave'][i], hat: ['wow', 'blink', 'blink'][i], sway: [2.4, 1.4, 0.4][i], hairUp: [2, 1, 0][i] }) },
        joy: { n: 6, f: t => { const j = Math.abs(Math.sin(t * Math.PI)), w = Math.sin(t * TAU); return { turn: 0, by: -j * 1.4, ff: [-4.6 - j, -j * 6, j * 0.3], fb: [4.6 + j, -j * 6, -j * 0.3], hf: [-14 + w, -7 - j * 3], hb: [14 + w, -7 - j * 3, -1], armBOver: true, armFOver: true, eye: 'happy', mouth: 'big', hat: 'happy', hairUp: j * 2.4, sway: w * 0.6 }; } },
        surprise: { n: 2, f: (t, i) => ({ by: -i, hf: [-10, -4], hb: [10, -4, -1], armBOver: true, armFOver: true, eye: 'wow', mouth: 'o', hat: 'wow', hairUp: 3 }) },
        // ---- 이야기 장면용 ----
        talk: { n: 4, f: (t, i) => ({ hb: [13, -4 - (i & 1) * 2, -1], armBOver: true, mouth: i & 1 ? 'open' : 'tongue', head: [0, i & 1] }) },
        snack: { n: 6, f: (t, i) => { const c = i % 2; return { hb: [10, -3 + c, -1], armBOver: true, eye: 'happy', mouth: c ? 'open' : 'smile', hat: 'happy', head: [0, c], itemFront: (s, h) => { const C = ramp('#DE9E52'), [x, y] = h.b; s.ball(C, x - 1, y - 4, 4.4, 4.4, { flat: 0.4 }); for (const [a, b] of [[-3, -5], [0, -6], [-1, -3], [1, -3]]) s.dot(BROWN, 1, x + a, y + b); } }; } },
        mad: { n: 4, f: (t, i) => ({ by: i & 1 ? 0.8 : 0, ff: [-6, 0], fb: [6, 0], lean: 1.2, hf: [-12, 4], hb: [13, -5 - (i & 1), -1], armBOver: true, eye: 'angry', mouth: 'big', hat: 'angry', hairUp: 1.4 + (i & 1) }) },
        sad: { n: 4, f: (t, i) => ({ by: 1.2, head: [1, 1 + (i > 1 ? 1 : 0)], hf: [-7, 12], hb: [8, 12, -1], eye: 'sad', mouth: 'wave', hat: 'blink' }) },
        smile: { n: 2, f: (t, i) => ({ turn: 0, eye: 'open', mouth: i ? 'open' : 'smile' }) }
    };

    ACT.cheer = ACT.joy; ACT.stand = ACT.idle; ACT.shock = ACT.surprise;

    // ---------- 키위와 화이트하우스에 탄 모습 ----------
    function rider(act, i, seated) {
        if (act === 'run') act = 'walk';
        const A = ACT[act] || ACT.idle, n = wrap(i, A.n), o = { ...A.f(n / A.n, n), by: 0, head: [0, 0], hipX: 0 };
        o.lean = clamp(o.lean || 0, -2, 2);
        if (seated) Object.assign(o, { seat: true, ff: [5, -1.6, 0.1] });
        if (act === 'walk') Object.assign(o, { hf: seated ? [6, 11, -1] : [-10, 10], hb: seated ? [11, 7, -1] : [11, 9, -1], lean: seated ? 1 : 0.6 });
        if (act === 'idle' && seated) Object.assign(o, { hf: [6, 11.4, -1], hb: [11, 7.4, -1] });
        return o;
    }
    const canvasFor = (w, h, ox, oy) => new Sculpt(w, h, ox, oy);
    Heroes.register('shark', ACT, p => draw(p));
    Heroes.register('shark+kiwi', Heroes.KIWI, (p, act, i) => {
        if (act === 'attack') p = { ...p, tongue: 0, head: [-2, i > 2 ? 5 : 2] };
        const s = Heroes.kiwi({ ...p, saddle: true }, 136, 134, 60, 124), R = draw(rider(act, i, true)), up = Math.round(p.by || 0);
        s.stampOn(R, -9, -10 + up);
        return s;
    });
    // 집은 키가 커서 난간 안쪽에 허리까지 들어가 선다
    Heroes.register('shark+house', Heroes.HOUSE, (p, act, i) => Heroes.house({ ...p, rider: rider(act, i, false), riderDraw: draw, riderX: 0, riderY: -46 }, canvasFor(136, 156, 66, 146)));

    // 대화창 초상화
    const portraits = new Map();
    function portrait(eye = 'squeeze', mouth = 'tongue', hat = 'n') {
        if (eye === 'blink') eye = 'squeeze'; const key = [eye, mouth, hat].join();
        if (!portraits.has(key)) { const [c, g] = GFX.makeCanvas(80, 80), k = 1.28, s = draw({ turn: 0, eye, mouth, hat }, k).bake(); g.drawImage(s, 40 - Math.round(58 * k), 80 - Math.round((106 - 21) * k)); portraits.set(key, c); }
        return portraits.get(key);
    }

    // 갈아타기 단추에 들어가는 작은 얼굴
    let small = null;
    function badge() { if (!small) { const [c, g] = GFX.makeCanvas(28, 25); GFX.spr(g, frame('front', 0), 14, 53); small = c; } return small; }
    const cache = new Map();
    // 구워진 프레임. mir: 왼쪽을 볼 때(뒤집어 그릴 때) 가슴 글씨가 바로 보이는 판
    function frame(act, i = 0, K = 1, mir = false) {
        const A = ACT[act] || ACT.idle, n = wrap(i, A.n), key = [act, n, K, mir].join();
        if (!cache.has(key)) cache.set(key, draw({ ...A.f(n / A.n, n), mir }, K).bake());
        return cache.get(key);
    }
    const frames = act => (ACT[act] || ACT.idle).n;
    // 이동 거리(px)에 맞는 걷기 프레임
    const stride = (dist, act = 'walk') => { const A = ACT[act]; return Math.floor(((dist / (4 * A.S)) % 1 + 1) % 1 * A.n); };

    // 변신했을 때 쏘는 별
    const stars = [];
    const star = i => { i = wrap(i, 4); if (!stars[i]) { const s = new Sculpt(24, 24, 12, 12), P = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5 + i * Math.PI / 10, r = k % 2 ? 4.4 : 9; P.push([Math.cos(a) * r, Math.sin(a) * r, 1]); } s.blob(ramp('#FFD65A'), P, { sharp: 1, inflate: 3, ao: 0 }); stars[i] = s.bake(); } return stars[i]; };
    return { frame, frames, stride, draw, portrait, badge, star };
})();
