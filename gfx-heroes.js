// ============================================================
// gfx-heroes.js - 크림이, 키위, 화이트하우스 스프라이트
//  관절(골반/어깨/손/발) 위치만 정하면 팔다리를 자동으로 굽혀 연속 동작을 만든다.
//  탈것에 탄 모습은 탈것과 크림이를 한 장에 조각해서 그늘과 겹침이 이어진다.
//  기준점은 항상 발밑(0,0). 위쪽이 음수. 모두 오른쪽을 본다.
// ============================================================
'use strict';

const Heroes = (() => {
    const { ramp, Sculpt, lerp, clamp } = GFX;
    const TAU = Math.PI * 2, D = Math.PI / 180;
    const SKIN = ramp('#FFD8B6', { contrast: 0.84 });
    const WHITE = ramp('#F6F3FA', { contrast: 0.8 });
    const INK = ramp('#2A1A2E');
    const PINK = ramp('#FF93A8', { contrast: 0.7 });
    const GOLD = ramp('#FFC72E', { contrast: 1.1 });
    const LIP = ramp('#C8505E');
    const HAIR = ramp('#3A2E40', { contrast: 1.2 }), STREAK = ramp('#B98A54');
    const EYE = ramp('#7A52D0', { contrast: 1.15 });
    const TOP = ramp('#2E3D80', { contrast: 1.1 }), TRIM = ramp('#4A5AA8'), PANTS = ramp('#4A5078', { contrast: 1.1 });
    const VEST = ramp('#D3BEF4', { contrast: 0.95 }), SHOE = ramp('#F6F4FC'), SOLE = ramp('#FF8FB0'), MARK = ramp('#F0404E');
    const BAND = ramp('#34323F', { contrast: 1.2 }), EARIN = ramp('#FF8FB2', { contrast: 0.8 });
    const MOUTH = ramp('#8E2A3C'), TONGUE = ramp('#FF7E8C');

    // 두 관절 팔다리: 뿌리(a)와 끝(b) 사이 꺾인 지점
    function joint(ax, ay, bx, by, l1, l2, bend) {
        const dx = bx - ax, dy = by - ay;
        const d = clamp(Math.hypot(dx, dy), 0.5, l1 + l2 - 0.05);
        const c = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
        const t = Math.atan2(dy, dx) + Math.acos(c) * bend;
        return [ax + Math.cos(t) * l1, ay + Math.sin(t) * l1];
    }
    // 걸음: 디딘 발은 이동 속도와 똑같이 뒤로 밀리고(미끄러짐 없음), 뜬 발은 앞으로 넘어간다. 한 주기 이동 거리 = 4S
    function step(t, S, H) {
        t = ((t % 1) + 1) % 1;
        if (t < 0.5) return [S - 4 * S * t, 0, 0];
        const u = (t - 0.5) * 2, e = u * u * (3 - 2 * u);
        return [-S + 2 * S * e, -Math.sin(u * Math.PI) * H, u < 0.5 ? 0.5 * (1 - u) : -0.3 * u];
    }
    const wrap = (i, n) => ((Math.floor(i) % n) + n) % n;

    // ============================================================
    // 크림이
    // ============================================================
    // K 속눈썹  D 눈동자 진한색  M 중간  L 밝은색  W 반짝임  w 흰자
    const EYES = {
        n: [['.KKKK.', 'KKDDDK', 'KDWWDK', '.DWWMD', '.DDMMD', '.wMLWD', '..LLL.'], ['KKK.', 'DDDK', 'WWDK', 'WWMD', 'DMMD', 'MLW.', '.LL.']],
        blink: [['', '', '', '', 'K....K', '.KKKK.'], ['', '', '', '', 'K..K', '.KK.']],
        happy: [['', '', '..KK..', '.KKKK.', 'KK..KK', 'K....K'], ['', '', '.KK.', 'KKKK', 'K..K']],
        angry: [['KK....', '.KKKK.', '.DDDKK', '.DWWMD', '.DWMMD', '.wMLWD', '..LLL.'], ['...K', 'KKKK', 'DDDK', 'WWMD', 'WMMD', 'MLW.', '.LL.']],
        wow: [['.KKKK.', 'KwwwwK', 'wwDDww', 'wDWMDw', 'wDMLDw', 'wwDDww', '.wwww.'], ['.KKK', 'KwwK', 'wDDw', 'wWDw', 'wMDw', 'wwww', '.ww.']],
        sad: [['...KK.', '.KKKKK', 'KDWWDK', '.DWWMD', '.DDMMD', '.WMLWW', '..WWW.'], ['KK..', 'KKKK', 'WWDK', 'WWMD', 'DMMD', 'WLWW', '.WW.']]
    };
    const MOUTHS = {
        n: ['s..s', '.ss.'], smile: ['s...s', '.sss.'], open: ['ssss', 'srrs', '.pp.'], big: ['sssss', 'srrrs', 'srpps', '.ppp.'],
        o: ['.ss.', 'srrs', '.ss.'], grit: ['sssss', 'swwws', 'sssss'], sad: ['.ss.', 's..s'], wave: ['s.s.s', '.s.s.']
    };

    // 초상화용 큰 얼굴 (2배 해상도)
    function bigFace(s, eye, mouth) {
        const o = { ao: 0, on: 1, glow: 1 };
        const one = (cx, cy, rx, ry, far) => {
            if (eye === 'happy') { s.limb(INK, cx - rx, cy + 1.6, 0.55, cx, cy - 1.2, 0.7, o); s.limb(INK, cx, cy - 1.2, 0.7, cx + rx, cy + 1.6, 0.55, o); return; }
            if (eye === 'blink') { s.limb(INK, cx - rx, cy + 1, 0.5, cx, cy + 2.2, 0.6, o); s.limb(INK, cx, cy + 2.2, 0.6, cx + rx, cy + 1, 0.5, o); return; }
            const wow = eye === 'wow', ir = wow ? 0.62 : 0.9, ix = cx + 0.2;
            s._fill(WHITE, cx - rx - 1, cy - ry - 1, cx + rx + 1, cy + ry + 1, (x, y) => { const u = (x - cx) / (rx + 0.5), v = (y - cy) / ry; return u * u + v * v > 1 ? null : (v < -0.4 ? 3 : 5); }, o);
            s._fill(EYE, cx - rx, cy - ry, cx + rx, cy + ry, (x, y) => {
                const u = (x - ix) / (rx * ir), v = (y - cy - 0.1) / (ry * (wow ? 0.7 : 0.96));
                if (u * u + v * v > 1) return null;
                if (u * u * 3 + v * v * 2.6 < 0.4) return 0;
                return v < -0.25 ? 1 : v < 0.2 ? 2 : v < 0.6 ? 4 : 5;
            }, o);
            s.ball(WHITE, ix - rx * 0.32, cy - ry * 0.4, rx * 0.36, ry * 0.28, { ...o, lift: 3 });
            s.ball(WHITE, ix + rx * 0.36, cy + ry * 0.42, rx * 0.17, ry * 0.13, { ...o, lift: 3 });
            if (eye === 'sad') s.ball(WHITE, ix, cy + ry * 0.66, rx * 0.5, ry * 0.2, { ...o, lift: 3 });
            const a = eye === 'angry' ? (far ? -0.7 : 1.1) : eye === 'sad' ? (far ? 0.9 : -0.6) : 0;
            s.limb(INK, cx - rx - 0.4, cy - ry * 0.45 - a, 0.6, cx, cy - ry - 0.1, 0.9, o);
            s.limb(INK, cx, cy - ry - 0.1, 0.9, cx + rx + 0.4, cy - ry * 0.45 + a, 0.6, o);
            if (!far) s.limb(INK, cx - rx - 0.4, cy - ry * 0.45, 0.5, cx - rx - 1.6, cy - ry * 0.8, 0.3, o);
        };
        one(0.6, 2, 3, 4, false); one(8.6, 1.8, 2.2, 3.7, true);
        const mx = 5, my = 8.8, L = (x0, y0, x1, y1) => s.limb(MOUTH, x0, y0, 0.42, x1, y1, 0.42, { ...o, lift: -2.4 });
        if (mouth === 'open' || mouth === 'big') {
            const w = mouth === 'big' ? 2.7 : 2, h = mouth === 'big' ? 2.8 : 2, cut = (x, y) => y > my - 0.5;
            s.ball(MOUTH, mx, my - 0.4, w, h, { ...o, lift: -2.5, cut }); s.ball(TONGUE, mx, my + h * 0.62 - 0.4, w * 0.6, h * 0.36, { ...o, cut });
        } else if (mouth === 'o') s.ball(MOUTH, mx, my, 1.1, 1.4, { ...o, lift: -2.4 });
        else if (mouth === 'grit') { s.ball(MOUTH, mx, my, 2.6, 1.3, { ...o, lift: -2.4 }); s.limb(WHITE, mx - 1.8, my, 0.55, mx + 1.8, my, 0.55, { ...o, lift: 2 }); }
        else if (mouth === 'sad' || mouth === 'wave') { L(mx - 1.6, my + 0.8, mx, my); L(mx, my, mx + 1.6, my + 0.8); }
        else { const w = mouth === 'smile' ? 2.4 : 1.7; L(mx - w, my - 0.5, mx, my + 0.5); L(mx, my + 0.5, mx + w, my - 0.5); }
    }

    const headCache = new Map();
    // 머리는 표정별로 한 번만 조각해 정수 위치에 붙인다(프레임마다 얼굴이 흔들려 보이지 않게)
    function head(eye, mouth, K = 1) {
        const key = [eye, mouth, K].join();
        if (headCache.has(key)) return headCache.get(key);
        const H = HAIR, s = K === 1 ? new Sculpt(56, 56, 26, 30) : K < 2 ? new Sculpt(72, 80, 36, 50, K) : new Sculpt(40 * K, 46 * K, 20 * K, 27 * K, K);
        s.blob(SKIN, [[-10, -6], [-10.4, 2], [-7.4, 8.6], [-1, 11.8], [3.6, 12], [8.6, 9.6], [11.8, 4], [12, -4], [8, -11], [-4, -12]], { inflate: 10, bulge: 0.5, lift: 0.5 });
        for (const [x, y, n] of [[-5, 7, 4], [9, 6, 3]]) for (let i = 0; i < n; i++) { s.dot(PINK, i === 1 ? 5 : 4, x + i, y, { on: 1 }); if (i < n - 1) s.dot(PINK, 4, x + i, y + 1, { on: 1 }); }
        const key2 = { K: [INK, 0], D: [EYE, 1], M: [EYE, 3], L: [EYE, 5], W: [WHITE, 6], w: [WHITE, 5], s: [LIP, 1], r: [MOUTH, 2], p: [TONGUE, 4] };
        if (K > 1) bigFace(s, eye, mouth);
        else {
            const [near, far] = EYES[eye] || EYES.n;
            s.map(near, -3, -2, key2, { on: 1 }); s.map(far, 6, -2, key2, { on: 1 });
            s.dot(SKIN, 2, 5, 5);
            const mo = MOUTHS[mouth] || MOUTHS.n;
            s.map(mo, mo[0].length > 4 ? 2 : 3, 7, key2, { on: 1 });
        }
        // ---- 긴 머리: 정수리 덩어리, 눈썹을 덮는 앞머리, 갈색 브릿지, 가슴까지 오는 옆머리 ----
        const strand = (pts, o = {}) => s.blob(H, pts, { inflate: 3.4, bulge: 0.9, ao: 0.75, ...o });
        s.blob(H, [[-12.6, 6], [-14, -3], [-11.5, -12], [-4, -17], [5, -16.6], [11.6, -12], [13.4, -5], [12.6, -1, 1], [10.6, -6], [4, -9.4], [-3, -8], [-6.4, -2], [-6.6, 5], [-8.4, 9.4, 1]], { inflate: 8 });
        strand([[-8, -10], [2, -12.4], [12, -9], [13, -2.6, 1], [10.6, -3.4], [9, -2.4, 1], [6.4, -3.8], [4, -2.6, 1], [1.6, -3.8], [-1, -2.4, 1], [-4, -3.6], [-6.6, -1.8, 1]], { inflate: 4 });
        strand([[-11, -4], [-6, -4], [-5.8, 6], [-6.4, 16], [-10.6, 17, 1], [-11.8, 6]], { lift: 0.35 });
        strand([[11.4, -4], [14, -3], [14, 8], [12.8, 14, 1], [11.6, 5]], { ao: 0.3 });
        for (const [x0, y0, x1, y1] of [[-3, -11, -3.6, -4], [2.4, -11, 2.2, -4], [7.4, -9, 7.6, -5], [-9, 0, -9, 8]]) s.line(STREAK, 4, x0, y0, x1, y1, { onRamp: H });
        s.line(STREAK, 3, -2, -11, -2.4, -7, { onRamp: H });
        // 머리카락 결과 광택 띠
        for (const [a, b, c, d2] of [[-5, -9, -5, -5], [0.4, -10, 0.2, -5], [5, -10, 5.2, -5], [-10.6, 2, -10.4, 14], [-7.4, 6, -7.6, 14]]) s.tone(-0.95, a, b, c, d2, { onRamp: H });
        s.tone(1.6, -8, 1, -7.4, 6, { onRamp: H }); s.tone(1.4, -5, -10.4, 1, -11.4, { onRamp: H }); s.tone(1.3, 4, -11.4, 9, -9.4, { onRamp: H });
        // 까만 고양이 귀 머리띠
        s.limb(BAND, -12.6, -9, 1.8, -7, -15.6, 1.9); s.limb(BAND, -7, -15.6, 1.9, 6, -16.4, 1.9); s.limb(BAND, 6, -16.4, 1.9, 12.4, -10, 1.8);
        s.tone(1.2, -9, -13.6, 5, -17.4, { onRamp: BAND });
        const ear = (x, y, k) => {
            s.blob(BAND, [[x - 6, y + 4], [x - 6.4, y - 2], [x - 2.4 + k * 1.6, y - 8.4], [x + 2.4 + k * 1.6, y - 7.4], [x + 6.2, y - 1], [x + 5.8, y + 4]], { inflate: 4, ao: 1 });
            s.blob(EARIN, [[x - 3, y + 2.8, 1], [x - 2.8, y - 1], [x + k * 1.2, y - 4.6], [x + 3, y - 0.6], [x + 3.2, y + 2.8, 1]], { inflate: 2, ao: 0.6 });
            s.tone(1.6, x - 4.6, y - 2, x - 2.4 + k, y - 6, { onRamp: BAND });
        };
        ear(-8.4, -17, -0.6); ear(8.4, -18, 0.6);
        headCache.set(key, s);
        return s;
    }

    // 손 위치(h)를 축으로 각도 a(0=오른쪽, -90도=위)만큼 돌려 그리는 소품
    const turn = (h, a, k = 1) => { const c = Math.cos(a), n = Math.sin(a); return (x, y, q) => [h[0] + (x * c - y * n) * k, h[1] + (x * n + y * c) * k, q]; };
    const ITEM = {
        paddle(s, h, a, squash = 1) {                                    // 빨간 러버 탁구채
            const t = turn(h, a), R = ramp('#E8353C', { contrast: 1.1 }), W = ramp('#E0A45E'), at = (x, y) => t(x, y).slice(0, 2);
            s.limb(W, ...at(-3.4, 0), 1.5, ...at(3.6, 0), 1.7, { ao: 0.3 });
            const g = at(-2, 0), g2 = at(2, 0); s.line(ramp('#8A4A2A'), 3, g[0], g[1], g2[0], g2[1], { on: 1 });
            const c = at(9.6, 0);
            s.ball(W, c[0], c[1], 7.2, 6.6 * squash, { rot: a, ao: 0.6, flat: 0.8 }); s.ball(R, c[0], c[1], 6.2, 5.6 * squash, { rot: a, ao: 0, flat: 0.7 });
            const l0 = at(4.6, -3.8 * squash), l1 = at(4.6, 3.8 * squash); s.line(W, 5, l0[0], l0[1], l1[0], l1[1], { onRamp: R });
            const p = [c[0] - 3, c[1] - 3 * squash]; s.dot(R, 6, p[0], p[1], { onRamp: R }); s.dot(R, 6, p[0] + 1, p[1], { onRamp: R }); s.dot(R, 5, p[0] - 1, p[1] + 1, { onRamp: R });
        },
        // 머리띠에 꽂은 낚싯대와 파란 물고기 (a: 흔들림, low: 초상화용 짧은 대)
        fishRod(s, x, y, a, low) {
            const F = ramp('#6CB0F6', { contrast: 1.05 }), top = low ? -21.5 : -34;
            s.limb(BAND, x, y - 16, 1, x, y + top + 6, 0.9, { ao: 0.3 }); s.limb(BAND, x, y + top + 6, 0.9, x + 5.6, y + top, 0.6, { ao: 0 }); if (!low) s.line(BAND, 6, x - 0.6, y - 18, x - 0.6, y + top + 8, { onRamp: BAND });
            const px = x + 6, py = y + top + 0.6, L = low ? 2.4 : 3.4, fx = px + Math.sin(a) * L, fy = py + Math.cos(a) * L, u = [Math.sin(a), Math.cos(a)], n = [u[1], -u[0]];
            const at = (p, q) => [fx + u[0] * p + n[0] * q, fy + u[1] * p + n[1] * q];
            s.line(WHITE, 5, px, py, fx, fy);
            s.blob(F, [[...at(6, 0)], [...at(10, -3), 1], [...at(8.6, 0)], [...at(10, 3), 1]], { inflate: 1.6, ao: 0.4 });
            s.ball(F, ...at(3.4, 0), 2.8, 4, { rot: -a, ao: 0.7 });
            const e = at(1.8, -1), h = at(3.4, 1), f0 = at(4.6, -1.4); s.dot(INK, 0, e[0], e[1]); s.dot(F, 6, h[0], h[1]); s.dot(F, 6, h[0], h[1] + 1); s.dot(F, 2, f0[0], f0[1]);
        },
        ball(s, x, y) { s.ball(ramp('#FFF6E6', { contrast: 0.8 }), x, y, 2.6, 2.6, { ao: 0 }); }
    };

    // 자세 p: by 몸 높이, lean 기울기, head [x,y], ff/fb 가까운/먼 발, hf/hb 가까운/먼 손(어깨 기준), sway 머리카락, skirt 조끼자락
    const LEG = 13, TOR = 11;
    function cream(p, K = 1) {                                          // K=2: 변신, 타이틀용 큰 그림
        const s = new Sculpt(104 * K, 104 * K, 46 * K, 96 * K, K);
        const H = HAIR, by = p.by || 0, lean = p.lean || 0, sw = p.sway || 0, up = p.hairUp || 0;
        const hipX = p.hipX || 0, hipY = -LEG + by, chX = hipX + lean, chY = hipY - TOR + 2.6;
        const hx = Math.round(chX + 1 + (p.head ? p.head[0] : 0)), hy = Math.round(chY - 12.4 + (p.head ? p.head[1] : 0));
        // 뒷머리: 허리까지 내려오는 긴 생머리
        const HL = p.seat ? 22 : 25;
        s.blob(H, [[5, -8], [-6, -14], [-13.4, -6], [-14.4 + sw * 0.4, 6], [-14.6 + sw * 0.9, 16 - up * 0.6], [-15 + sw * 1.4, HL - up * 2, 1], [-9 + sw * 1.4, HL + 1.6 - up * 2], [-3 + sw, HL - 0.6 - up * 2, 1], [2, 14], [7, 6]].map(q => [q[0] + hx, q[1] + hy, q[2]]), { inflate: 6, lift: -0.55 });
        for (const k of [-11.5, -8, -4.5]) s.tone(-0.9, hx + k, hy + 6, hx + k + sw * 1.1 - 0.6, hy + HL - 5 - up * 1.6, { onRamp: H });
        s.tone(1.1, hx - 13 + sw * 0.4, hy + 7, hx - 12.4 + sw * 0.8, hy + 15, { onRamp: H });

        const shF = [chX - 3.6, chY + 2.4], shB = [chX + 4.4, chY + 2], U = 5.1, L = 5.1;
        const arm = (sh, h, front) => {
            const hand = [sh[0] + h[0], sh[1] + h[1]], dist = Math.hypot(h[0], h[1]), mx = U + L - 0.1;
            if (dist > mx) { hand[0] = sh[0] + h[0] / dist * mx; hand[1] = sh[1] + h[1] / dist * mx; }
            const e = joint(sh[0], sh[1], hand[0], hand[1], U, L, h[2] || 1), lf = front ? 0 : -0.8;
            s.limb(TOP, e[0], e[1], 2.4, hand[0], hand[1], 2.3, { lift: lf, ao: 0.7 });
            s.limb(TOP, sh[0], sh[1], 3.1, e[0], e[1], 2.8, { lift: lf, ao: 0.8 });
            s.dot(TRIM, 5, lerp(e[0], hand[0], 0.7), lerp(e[1], hand[1], 0.7), { onRamp: TOP });
            s.ball(SKIN, hand[0], hand[1], 2.5, 2.4, { lift: lf * 0.7, ao: 0.4 });
            return hand;
        };
        const hb = p.hb || [3, 9], hf = p.hf || [-3, 9], hands = {};
        const at = (sh, h) => { const d = Math.hypot(h[0], h[1]), m = U + L - 0.1, k = d > m ? m / d : 1; return [sh[0] + h[0] * k, sh[1] + h[1] * k]; };
        if (p.itemBack) p.itemBack(s, at(shB, hb), hx, hy);
        if (!p.armBOver) hands.b = arm(shB, hb, false);
        if (p.itemMid) p.itemMid(s, hands.b || at(shB, hb), hx, hy);

        const leg = (ox, f, lf) => {
            const a = [hipX + ox, hipY + 0.6], foot = [f[0], f[1] - 2.6], n = (LEG - 3.1) * 0.52;
            const k = joint(a[0], a[1], foot[0], foot[1], n, n, -1);
            s.limb(PANTS, a[0], a[1], 3.8, k[0], k[1], 3.5, { lift: lf, ao: 0.4 });
            s.limb(PANTS, k[0], k[1], 3.5, foot[0], foot[1] - 0.6, 3.1, { lift: lf, ao: 0 });
            s.tone(-1, k[0] - 1.6, k[1] + 0.6, k[0] + 1.6, k[1] + 1.4, { onRamp: PANTS });
            const t = f[2] || 0, c = Math.cos(t), m = Math.sin(t), rot = q => [foot[0] + q[0] * c - q[1] * m, foot[1] + q[0] * m + q[1] * c, q[2]];
            s.blob(SHOE, [[-3.4, 2.6, 1], [-3.7, -1.2], [-1, -2.8], [2, -1.6], [5.4, 0], [6, 2.6, 1]].map(rot), { inflate: 3, lift: lf, ao: 0.4 });
            const a0 = rot([-3, 2]), a1 = rot([5.4, 2]); s.line(SOLE, lf < 0 ? 3 : 4, a0[0], a0[1], a1[0], a1[1], { onRamp: SHOE });
        };
        const ff = p.ff || [-2, 0], fb = p.fb || [3, 0];
        if (!p.noBackLeg) leg(2.2, fb, -1.0);
        if (!p.seat) leg(-1.6, ff, 0);

        // 바지 허리, 남색 긴팔, 목
        const sk = p.skirt || 0, m0 = lerp(chX, hipX, 0.8);
        s.blob(PANTS, [[hipX - 5.6, hipY - 2.4], [hipX + 5.6, hipY - 2.4], [hipX + 5.4, hipY + 2.4], [hipX, hipY + 3.6], [hipX - 5.4, hipY + 2.4]], { inflate: 4, ao: 0.4 });
        if (p.seat) leg(-1.6, ff, 0);
        s.blob(TOP, [[chX - 5, chY - 0.6], [chX + 5.4, chY - 0.8], [chX + 6.6, chY + 3.4], [m0 + 6, hipY - 0.6, 1], [m0 - 5.8, hipY - 0.6, 1], [chX - 6.4, chY + 3.4]], { inflate: 5.5, ao: 0.9 });
        for (let i = -2; i <= 4; i++) s.dot(TRIM, 5, chX + i, chY + (Math.abs(i - 1) < 3 ? 1.6 : 0.6), { onRamp: TOP });
        s.map(['aaa', 'a.a', 'aa.'], chX + 1, chY + 4, { a: [MARK, 4] });
        // 라벤더 롱 패딩 조끼: 앞이 열려 있고 걸으면 자락이 흔들린다
        const vb = hipY + (p.seat ? 2.6 : 4.8);
        s.blob(VEST, [[chX - 5.7, chY - 0.8], [chX - 0.6, chY - 0.4], [m0 - 0.2 + sk * 0.3, vb, 1], [m0 - 8.2 + sk, vb - 0.4 - Math.abs(sk) * 0.5, 1], [chX - 7.5, chY + 4]], { inflate: 4.5, ao: 0.8 });
        s.blob(VEST, [[chX + 4.4, chY - 0.6], [chX + 5.9, chY - 0.4], [chX + 7.3, chY + 4], [m0 + 8 + sk * 0.6, vb - 0.4, 1], [m0 + 4.2 + sk * 0.4, vb, 1]], { inflate: 3.4, ao: 0.8 });
        for (let y = chY + 3; y < vb - 1; y += 3.4) { s.tone(-1.15, chX - 10, y, chX + 10, y, { onRamp: VEST }); s.tone(0.7, chX - 10, y + 1, chX + 10, y + 1, { onRamp: VEST }); }
        s.line(VEST, 6, chX - 0.8, chY + 0.4, m0 - 0.6 + sk * 0.3, vb - 1, { onRamp: VEST }); s.line(VEST, 6, chX + 4.6, chY + 0.4, m0 + 4.4 + sk * 0.4, vb - 1, { onRamp: VEST });
        s.limb(SKIN, chX + 0.8, chY - 0.8, 2.2, chX + 1, chY - 3, 2.2, { lift: -1.1, ao: 0.4 });

        if (p.armBOver) hands.b = arm(shB, hb, false);
        if (!p.armFOver) hands.f = arm(shF, hf, true);
        s.stampOn(head(p.eye || 'n', p.mouth || 'n', K), hx * K, hy * K);
        ITEM.fishRod(s, hx, hy, -sw * 0.16 - lean * 0.05, 0);
        if (p.armFOver) hands.f = arm(shF, hf, true);
        if (p.itemFront) p.itemFront(s, hands.f, hx, hy);
        s.hands = hands; s.headAt = [hx, hy];
        return s;
    }

    const portCache = new Map();
    function portrait(eye = 'n', mouth = 'n') {
        const key = eye + mouth;
        if (portCache.has(key)) return portCache.get(key);
        const s = new Sculpt(72, 80, 36, 50, 2);
        const V = VEST;
        s.blob(HAIR, [[8, -8], [-6, -14], [-13.6, -6], [-14.6, 6], [-15, 22], [-4, 22], [4, 14], [9, 8]], { inflate: 6, lift: -0.6 });
        for (const k of [-11.5, -8.6]) s.tone(-0.9, k, 6, k - 0.8, 20, { onRamp: HAIR });
        s.blob(TOP, [[-9.5, 14.6], [-3, 12.4], [5, 12.4], [11, 14.6], [13, 24], [-12, 24]], { inflate: 5 });
        s.limb(SKIN, 0.8, 9, 2.8, 1, 13, 2.8, { lift: -1 });
        s.limb(TRIM, -3.4, 13, 0.7, 1, 14.8, 0.7, { ao: 0 }); s.limb(TRIM, 1, 14.8, 0.7, 5.4, 13, 0.7, { ao: 0 });
        s.blob(V, [[-10, 14], [-3, 11.6], [-1.4, 14], [-0.8, 24], [-13, 24]], { inflate: 4 }); s.blob(V, [[4.6, 11.8], [11, 14], [14, 24], [4.4, 24], [3.8, 14]], { inflate: 4 });
        s.line(V, 6, -1.4, 13, -0.8, 24, { onRamp: V }); s.line(V, 6, 4, 13, 4.6, 24, { onRamp: V }); s.tone(-1.1, -12, 18, 13, 18, { onRamp: V }); s.tone(-1.1, -12, 22, 13, 22, { onRamp: V });
        s.stampOn(head(eye, mouth, 2), 0, 0);
        ITEM.fishRod(s, 0, 0, 0.12, 1);
        const c = s.bake(); portCache.set(key, c);
        return c;
    }

    // ============================================================
    // 키위: 주황색 볏도마뱀
    // ============================================================
    const OR = ramp('#FF8C22', { contrast: 1.12 }), CREST = ramp('#C2461E', { contrast: 1.05 }), BELLY = ramp('#FFE6B4', { contrast: 0.8 }), IRIS = ramp('#F7CE4A');
    // p: by, feet [가까운앞, 먼앞, 가까운뒤, 먼뒤], head [x,y], tail 꼬리 흔들림, eye, mouth, saddle, tongue 혀 길이
    function kiwi(p, W = 128, H = 116, OX = 56, OY = 106, K = 1) {
        const s = new Sculpt(W, H, OX, OY, K);
        const by = p.by || 0, tw = p.tail || 0, F = p.feet || [[0, 0], [0, 0], [0, 0], [0, 0]];
        const hd = p.head || [0, 0], hx = Math.round(hd[0]), hy = Math.round(by + hd[1]);
        const spike = (x, y, a, k, o) => { const t = turn([x, y], a, k); s.blob(CREST, [t(-1, -2.4, 1), t(5, 0, 1), t(-1, 2.4, 1)], { inflate: 1.8, ao: 0.3, ...o }); };
        // 꼬리: 마디를 이어 붙여 끝이 말려 올라간다
        let x = -16, y = -13 + by, a = Math.PI * 0.97, r = 5.4; const T = [[x, y, r]];
        for (let i = 0; i < 11; i++) { a += (i < 4 ? -0.07 : 0.34) + tw * 0.075 * Math.cos(i * 0.55); x += Math.cos(a) * 3.5; y += Math.sin(a) * 3.5; y = Math.min(y, -2.4); r = Math.max(1.5, r - 0.36); T.push([x, y, r]); }
        for (let i = T.length - 1; i > 0; i--) s.limb(OR, ...T[i - 1], ...T[i], { ao: 0, lift: -0.15, tex: i % 3 === 0 ? () => -1 : null });
        const leg = (hip, f, front, near) => {
            const foot = [hip[0] + f[0] + (front ? 2 : -1), f[1] - 1.6], lf = near ? 0.1 : -1.1;
            const k = joint(hip[0], hip[1], foot[0] - 1, foot[1] - 0.6, 5.6, 5.2, front ? 1 : -1);
            s.limb(OR, hip[0], hip[1], front ? 3.6 : 4.8, k[0], k[1], 3, { lift: lf, ao: near ? 0.8 : 0.3 });
            s.limb(OR, k[0], k[1], 2.9, foot[0] - 1, foot[1] - 0.8, 2.3, { lift: lf, ao: 0 });
            for (const [dx, dy, q] of [[-1.6, 0.1, 1.5], [4.2, 0.2, 1.6], [1.4, 0.1, 1.8]]) s.ball(BELLY, foot[0] + dx, foot[1] + dy, q + 0.3, q - 0.1, { lift: lf - 0.2, ao: 0.4 });
        };
        leg([9.5, -10.6 + by], F[1], true, false); leg([-10, -10.4 + by], F[3], false, false);
        // 몸통, 배, 등 무늬
        s.blob(OR, [[-20, -15], [-13, -22.6], [-2, -23.4], [9, -24.4], [17, -20], [16, -10.6], [7, -6.4], [-7, -6], [-18, -8.6]].map(q => [q[0], q[1] + by]), { inflate: 9, ao: 0.6 });
        s._fill(BELLY, -20, -14 + by, 18, -4 + by, (X, Y) => { const u = X / 17, v = (Y - by + 4.6) / 6; return u * u + v * v > 1 ? null : 3.3 + (Y - by < -8 ? 0.9 : 0); }, { onRamp: OR, ao: 0 });
        for (const [X, Y, q] of [[-14, -18, 2], [-8.6, -20, 1.6], [7, -20, 2], [2, -18, 1.5], [-11, -14, 1.4]]) s.ball(CREST, X, Y + by, q * 1.2, q, { onRamp: OR, ao: 0, lift: 1.4, flat: 0.8 });
        for (const [X, Y] of [[-17, -20], [-12.4, -23.4], [-7, -24.6], [-1, -25], [5, -25.4]]) if (!p.saddle || X < -15) spike(X, Y + by, -1.85, 0.78);
        // 안장 담요
        if (p.saddle) {
            const B = ramp('#22A38C', { contrast: 1.15 }), q = (X, Y, z) => [X, Y + by, z];
            s.limb(ramp('#8A4A2A'), -5, -14 + by, 1, -5, -6 + by, 1, { onRamp: BELLY, ao: 0 });
            s.blob(B, [q(-16, -23, 1), q(-9, -25), q(0, -25.4), q(4.4, -24.4, 1), q(3.6, -13.6, 1), q(-5, -12.4), q(-15, -13.4, 1)], { inflate: 4, ao: 0.8 });
            for (let i = 0; i < 9; i++) { s.dot(GOLD, i % 2 ? 5 : 4, -14 + i * 2, -13 + by + (i > 1 && i < 7 ? 0.8 : 0)); s.dot(GOLD, i % 2 ? 6 : 3, -13 + i * 2, -14 + by + (i > 1 && i < 7 ? 0.8 : 0)); }
            s.map(['.a.', 'aba', '.a.'], -8, -19 + by, { a: [GOLD, 5], b: [GOLD, 6] });
        }
        leg([-11, -10.6 + by], F[2], false, true); leg([8, -10.4 + by], F[0], true, true);
        // 머리
        const h = (X, Y, z) => [X + hx, Y + hy, z];
        s.limb(OR, 10, -18 + by, 7, 17 + hx, -24 + hy, 7.4, { ao: 0.3 });
        for (const [X, Y, A] of [[7, -30, -2.7], [9, -35.4, -2.3], [13.6, -39.4, -1.9], [19, -41, -1.6]]) { const q = h(X, Y); spike(q[0], q[1], A, 1.05, { under: 0 }); }
        if (p.tongue) { const TG = ramp('#FF6E90'), q = h(33, -21); s.limb(TG, q[0] - 3, q[1], 1.5, q[0] + p.tongue, q[1] - p.tongue * 0.12, 1.2, { ao: 0 }); s.ball(TG, q[0] + p.tongue, q[1] - p.tongue * 0.12, 2.8, 2.4); }
        if (p.mouth === 'big' || p.tongue) { s.blob(MOUTH, [h(20, -20), h(34, -20.4), h(30, -13.4), h(21, -13.6)], { inflate: 2, ao: 0.4, lift: -1 }); s.ball(TONGUE, ...h(26, -14.6), 4, 1.8, { ao: 0 }); s.blob(OR, [h(18, -17), h(22, -13.8), h(31, -14.6), h(30, -11.8), h(20, -11)], { inflate: 2, ao: 0.4 }); }
        s.blob(OR, [h(8.6, -25), h(10, -33.6), h(16.6, -38.6), h(24.6, -38), h(30, -32.6), h(35.6, -27.4), h(36.4, -22), h(31.6, -18.2), h(21, -16.4), h(12, -18.4)], { inflate: 10, ao: 0.7 });
        if (p.mouth !== 'big' && !p.tongue) s._fill(BELLY, 14 + hx, -24 + hy, 36 + hx, -15 + hy, (X, Y) => (Y - hy) > -20.4 - Math.max(0, X - hx - 30) * 0.5 ? 3.9 : null, { onRamp: OR, ao: 0 });
        for (const [X, Y, q] of [[12.6, -30, 1.7], [15.4, -35, 1.4], [13, -25, 1.3]]) s.ball(CREST, ...h(X, Y), q * 1.1, q, { onRamp: OR, ao: 0, lift: 1.4, flat: 0.8 });
        s.line(CREST, 1, ...h(21, -20.6), ...h(30, -20.4), { on: 1 }); s.line(CREST, 1, ...h(30, -20.4), ...h(35, -22.6), { on: 1 }); s.dot(CREST, 1, ...h(20, -21.6), { on: 1 });
        s.dot(CREST, 0, ...h(33.4, -27), { on: 1 });
        for (let i = 0; i < 4; i++) { s.dot(PINK, i ? 5 : 4, ...h(17 + i, -22), { on: 1 }); if (i < 3) s.dot(PINK, 4, ...h(17 + i, -21), { on: 1 }); }
        // 눈
        const e = h(23.4, -29), o = { ao: 0, on: 1 };
        if (p.eye === 'happy') { s.limb(INK, e[0] - 4, e[1] + 1.6, 0.8, e[0], e[1] - 2, 0.9, { ...o, lift: -3 }); s.limb(INK, e[0], e[1] - 2, 0.9, e[0] + 4, e[1] + 1.6, 0.8, { ...o, lift: -3 }); }
        else if (p.eye === 'blink') { s.limb(OR, e[0] - 3, e[1], 4, e[0] + 1, e[1], 4, { ao: 0.5, lift: 0.4 }); s.limb(INK, e[0] - 4, e[1] + 1.4, 0.7, e[0] + 4, e[1] + 1.4, 0.7, { ...o, lift: -3 }); }
        else {
            s.ball(CREST, e[0], e[1], 6.4, 6.4, { ao: 0.5 }); s.ball(IRIS, e[0], e[1], 5.4, 5.4, { ao: 0, flat: 0.5 });
            const w = p.eye === 'wow' || p.eye === 'sad' ? 2.2 : 3.8;
            s._fill(INK, e[0] - 5, e[1] - 5, e[0] + 6, e[1] + 6, (X, Y) => { const u = (X - e[0] - 0.9) / w, v = (Y - e[1]) / (w + 0.9); return u * u + v * v > 1 ? null : 0.4; }, { ao: 0, glow: 1 });
            s.map(['WW', 'WW'], e[0] - 1, e[1] - 3, { W: [WHITE, 6] }); s.dot(WHITE, 5, e[0] + 3, e[1] + 2);
            if (p.eye === 'angry') { s.limb(OR, e[0] - 6, e[1] - 6, 2, e[0] + 5, e[1] - 3, 2, { ao: 0.8 }); }
            if (p.eye === 'sad') s.limb(OR, e[0] - 5, e[1] - 3.6, 2, e[0] + 5, e[1] - 6, 2, { ao: 0.6 });
        }
        // 눈썹처럼 난 볏
        for (const [X, Y, A] of [[17.6, -35.4, -2.1], [21.6, -37, -1.7], [26, -36.4, -1.3]]) { const q = h(X, Y); spike(q[0], q[1], A, 0.8); }
        s.reinAt = h(28, -19);
        return s;
    }

    // ============================================================
    // 화이트하우스: 창문이 눈, 현관문이 입인 걷는 집
    // ============================================================
    const WALL = ramp('#F1F0F8', { contrast: 0.72 }), ROOF = ramp('#C9D2EA', { contrast: 0.95 }), WOOD = ramp('#A05A30', { contrast: 1.05 }), BRICK = ramp('#C8573E'), GRASS = ramp('#5CB848'), GLASS = ramp('#8FD4F8', { contrast: 0.8 }), FRAME = ramp('#4A78D8'), BOOT = ramp('#8A4B28', { contrast: 1.1 });
    const box = (s, r, x0, y0, x1, y1, lev, o = {}) => s._fill(r, x0, y0, x1, y1, (x, y) => x < x0 || x > x1 || y < y0 || y > y1 ? null : typeof lev === 'function' ? lev(x, y) : lev, { ao: 0.8, ...o });
    // p: by, feet [가까운, 먼], roof 지붕 출렁임, eye, door 0~1 열림, look 눈동자, rider 크림이 자세
    function house(p, S) {
        const s = S || new Sculpt(120, 144, 58, 134), by = Math.round(p.by || 0), ry = Math.round(by + (p.roof || 0));
        const F = p.feet || [[0, 0], [0, 0]], lx = p.look === undefined ? 1 : p.look, door = p.door || 0;
        const leg = (x, f, lf) => {
            const foot = [x + f[0], f[1] - 3], k = joint(x, -11 + by, foot[0], foot[1], 5, 5, -1);
            s.limb(WOOD, x, -11 + by, 3, k[0], k[1], 2.8, { lift: lf, ao: 0.4 }); s.limb(WOOD, k[0], k[1], 2.8, foot[0], foot[1], 2.8, { lift: lf, ao: 0 });
            const t = f[2] || 0, c = Math.cos(t), n = Math.sin(t), q = (a, b, z) => [foot[0] + a * c - b * n, foot[1] + a * n + b * c, z];
            s.blob(BOOT, [q(-4.6, 3, 1), q(-5, -1.6), q(-2, -3.6), q(2.4, -2.6), q(7, -0.6), q(8, 3, 1)], { inflate: 3.4, lift: lf, ao: 0.6 });
            const a0 = q(-4, 2.4), a1 = q(7.4, 2.4); s.line(BOOT, 0, a0[0], a0[1], a1[0], a1[1], { onRamp: BOOT });
        };
        leg(10, F[1], -0.9); leg(-10, F[0], 0);
        // 굴뚝
        const bricks = (x, y) => { const yy = Math.floor(y - ry), xx = Math.floor(x); return ((yy % 3) + 3) % 3 === 0 ? 2 : (((xx + (Math.floor(yy / 3) & 1) * 2) % 5) + 5) % 5 === 0 ? 2 : 4.4 - (x + 20) * 0.12; };
        box(s, BRICK, -20, -62 + ry, -13, -42 + ry, bricks); box(s, BRICK, -21.4, -65 + ry, -11.6, -62 + ry, (x, y) => y < -64 + ry ? 5.4 : 3.6);
        // 크림이는 난간 안쪽에 서 있고 허리 아래는 난간과 지붕에 가린다
        if (p.rider) { const R = (p.riderDraw || creamSwing)(p.rider); s.stampOn(R, p.riderX === undefined ? 2 : p.riderX, (p.riderY || -46) + ry); s.riderHands = R.hands; }
        // 지붕: 기와 줄무늬 사다리꼴 + 처마
        const rTop = -52 + ry, rBot = -37 + ry;
        s._fill(ROOF, -30, rTop, 30, rBot, (x, y) => {
            const t = (y - rTop) / (rBot - rTop), hw = lerp(18, 27.4, t);
            if (y < rTop || Math.abs(x) > hw) return null;
            const row = Math.floor((y - rTop) / 3.8), fy = (y - rTop) / 3.8 - row, seam = ((((Math.floor(x) + (row & 1) * 3) % 6) + 6) % 6);
            return 4.9 - (x + 24) * 0.042 + (fy > 0.74 ? -1.5 : fy < 0.3 ? 0.8 : 0) - (seam === 0 ? 0.9 : 0);
        }, { ao: 1 });
        s.limb(WHITE, -28.4, rBot + 0.6, 1.7, 28.4, rBot + 0.6, 1.7, { ao: 1 });
        // 옥상 난간
        for (let i = 0; i < 8; i++) box(s, WHITE, -16.6 + i * 4.6, -57 + ry, -15 + i * 4.6, -52 + ry, 4.6 - i * 0.12, { ao: 0.3 });
        s.limb(WHITE, -18, -52.4 + ry, 1.2, 18, -52.4 + ry, 1.2, { ao: 0.7, lift: -0.2 }); s.limb(WHITE, -18.6, -57.6 + ry, 1.3, 18.6, -57.6 + ry, 1.3, { ao: 0.7 });
        for (const x of [-18, 18]) { box(s, WHITE, x - 1.6, -58 + ry, x + 1.6, -51.4 + ry, 4.4); s.ball(GOLD, x, -60 + ry, 1.9, 1.9, { ao: 0.5 }); }
        // 벽: 가로 판자
        const wt = -36 + by, wb = -10 + by;
        box(s, WALL, -23, wt, 23, wb, (x, y) => { const n = ((Math.floor(y - by) % 4) + 4) % 4; return 5 - (x + 23) * 0.034 - (x > 18 ? 1.3 : 0) + (n === 0 ? -1 : n === 1 ? 0.35 : 0) - (y < wt + 2 ? 1.6 : y < wt + 3 ? 0.8 : 0); });
        for (const x of [-22, 21.6]) box(s, WHITE, x - 1, wt + 1, x + 1.4, wb, x < 0 ? 5.6 : 3.4, { ao: 0.2 });
        // 창문 눈
        const eye = (cx, far) => {
            const cy = -26.4 + by, w = far ? 5.2 : 5.8, h = 6;
            box(s, FRAME, cx - w - 1.4, cy - h - 1.4, cx + w + 1.4, cy + h + 1.4, (x, y) => x < cx - w || y < cy - h ? 5 : 2.6);
            const E = p.eye || 'n';
            if (E === 'blink' || E === 'happy') {                          // 커튼을 내린다
                box(s, BELLY, cx - w, cy - h, cx + w, cy + h, (x, y) => ((Math.floor(y - by) % 3) + 3) % 3 ? 4.8 : 3.6, { ao: 0 });
                const o = { ao: 0, lift: -3, on: 1 }, k = E === 'happy' ? -1 : 1;
                s.limb(INK, cx - w + 1.4, cy + 1.4 * -k, 0.75, cx, cy + 1.6 * k, 0.8, o); s.limb(INK, cx, cy + 1.6 * k, 0.8, cx + w - 1.4, cy + 1.4 * -k, 0.75, o);
            } else {
                box(s, GLASS, cx - w, cy - h, cx + w, cy + h, (x, y) => (x - cx + y - cy > -3 && x - cx + y - cy < -0.6) ? 6 : y < cy - h + 1.4 ? 3 : 4.8, { ao: 0 });
                const wow = E === 'wow' || E === 'sad', a = wow ? 2.3 : 3.3, b = wow ? 2.6 : 4.3, px = cx + lx * 1.5;
                s._fill(INK, px - 4, cy - 5, px + 4, cy + 5, (x, y) => { const u = (x - px) / a, v = (y - cy - 0.4) / b; return u * u + v * v > 1 ? null : v > 0.35 ? 2 : 0.6; }, { ao: 0, glow: 1 });
                s.map(['WW', 'WW'], px - 2, cy - 3, { W: [WHITE, 6] }); s.dot(WHITE, 6, px + 1, cy + 2);
                if (E === 'angry') s.limb(FRAME, cx - 7, cy - 6 + (far ? 2.4 : -2), 1.6, cx + 7, cy - 6 + (far ? -2 : 2.4), 1.6, { ao: 1 });
                if (E === 'sad') s.limb(FRAME, cx - 7, cy - 6 + (far ? -1.6 : 1.6), 1.5, cx + 7, cy - 6 + (far ? 1.6 : -1.6), 1.5, { ao: 1 });
            }
            box(s, WHITE, cx - w - 2.4, cy + h + 1, cx + w + 2.4, cy + h + 2.8, 5, { ao: 0.7 });
        };
        eye(-10.6); eye(13, true);
        for (const x of [-20, 19]) { s.map(['.pp.', 'pppp'], x - 1, -17 + by, { p: [PINK, 4] }); }
        // 현관문 입: 열리면 빨간 양탄자가 혀처럼 나온다
        const dx = 2, dw = 5.2, dt = -21 + by, arch = (x, y) => y > dt + 3 || Math.hypot((x - dx) / dw, (y - dt - 3.4) / 3.6) < 1;
        box(s, FRAME, dx - dw - 1.2, dt - 1.4, dx + dw + 1.2, wb, 3, { cut: 0 });
        s._fill(INK, dx - dw, dt, dx + dw, wb, (x, y) => Math.abs(x - dx) > dw || y > wb ? null : 1, { ao: 0 });
        if (door < 0.5) {
            box(s, WOOD, dx - dw, dt, dx + dw, wb, (x, y) => { const u = Math.floor(x - dx + dw), v = Math.floor(y - dt); return (u === 5) ? 2 : (v === 4 || v === 8) && u > 0 && u < 10 ? 2.4 : 4.4 - u * 0.08; }, { ao: 0 });
            s.dot(GOLD, 6, dx + 3, dt + 6); s.dot(GOLD, 4, dx + 3, dt + 7);
        } else {
            box(s, WOOD, dx - dw - 3.4, dt + 0.4, dx - dw - 0.2, wb, (x) => 3.6 + (x - dx) * 0.1, { ao: 0.5 });
            for (let i = 0; i < 4; i++) box(s, WHITE, dx - 4 + i * 2.1, dt, dx - 2.6 + i * 2.1, dt + 1.8, 5, { ao: 0 });
            s.blob(TONGUE, [[dx - 2.6, wb - 5], [dx + 2.6, wb - 5], [dx + 3.6, wb + 2.4], [dx, wb + 4], [dx - 3.6, wb + 2.4]], { inflate: 2.6, ao: 0.5 });
        }
        // 잔디 치마
        s._fill(GRASS, -25, -12 + by, 25, -7 + by, (x, y) => { const k = GFX.hash(Math.floor(x), 7) * 2.6; if (Math.abs(x) > 24.4 || y < -10.4 + by - k + 1.6 || y > -7.4 + by || (door >= 0.5 && Math.abs(x - dx) < 4)) return null; return 4.8 - (x + 24) * 0.03 - (y > -8.6 + by ? 1.6 : 0) + (GFX.hash(Math.floor(x), 3) > 0.7 ? 1 : 0); }, { ao: 0.8 });
        for (const [x, c] of [[-19, '#FFE36B'], [-14, '#FF9AC8'], [13, '#FFFFFF'], [18, '#FFE36B']]) { const C = ramp(c, { contrast: 0.7 }); s.map(['.a.', 'aba', '.a.'], x - 1, -12 + by, { a: [C, 5], b: [GOLD, 3] }); }
        s.smokeAt = [-16.5, -66 + ry];
        return s;
    }

    // ============================================================
    // 동작표
    // ============================================================
    const paddleAt = a => (s, h) => ITEM.paddle(s, h, a * D);
    // 스매시: 몸 뒤로 감기 3장 -> 휘두름 2장 -> 마무리 2장.  [손x, 손y, 라켓각, 기울기]
    const SWING = [[-2, 6, 146, -0.6], [-6, 5, 166, -2], [-7, 4, 178, -3], [8, -1, -34, 1.4], [10, 0.4, -4, 2.8], [9, 3, 14, 2.4], [8, 4.4, -24, 1.2]];
    const CREAM = {
        idle: { n: 6, f: (t, i) => { const b = Math.sin(t * TAU); return { by: b * 0.35, head: [0, b > 0.3 ? 1 : 0], hf: [-3, 8.6 + b * 0.4], hb: [6.4, 6 + b * 0.5, -1], sway: b * 0.5, skirt: b * 0.3, eye: i === 5 ? 'blink' : 'n', mouth: 'smile', itemMid: paddleAt(-58) }; } },
        walk: { n: 8, S: 5.6, f: t => { const c = Math.cos(t * TAU), b = Math.abs(Math.sin(t * TAU)); return { ff: off(step(t, 5.6, 4), -1), fb: off(step(t + 0.5, 5.6, 4), 1.6), by: -b * 1.2 + 0.5, lean: 0.8, hf: [-1 - c * 4.6, 8 - Math.abs(c) * 1.2], hb: [5.4 + c * 2.6, 6 - Math.abs(c), -1], sway: -1 - Math.sin(t * TAU * 2) * 0.8, hairUp: b * 0.8, skirt: Math.sin(t * TAU * 2) * 1.1, mouth: 'smile', itemMid: paddleAt(-50 + c * 8) }; } },
        run: { n: 8, S: 8, f: t => { const c = Math.cos(t * TAU), b = Math.abs(Math.sin(t * TAU)); return { ff: off(step(t, 8, 6), -1), fb: off(step(t + 0.5, 8, 6), 1.6), by: -b * 2 + 0.6, lean: 2.4, hipX: -1, hf: [1 - c * 6.4, 5.4 - Math.abs(c), -1], hb: [6 + c * 4, 4.6 - Math.abs(c), -1], sway: -2.8 - Math.sin(t * TAU * 2), hairUp: 1.6, skirt: -1.8 + Math.sin(t * TAU * 2), mouth: 'open', itemMid: paddleAt(-42 + c * 14) }; } },
        jump: { n: 3, f: (t, i) => [
            { by: -1, ff: [-5, -2, 0.7], fb: [4, -4, 0.1], hf: [-6, 3], hb: [9, -1, -1], sway: -1, hairUp: 0, skirt: -0.6, mouth: 'open', itemMid: paddleAt(-56) },
            { by: -1, ff: [-5, -4, 0.4], fb: [6, -5, -0.2], hf: [-8, -2], hb: [9.4, -3, -1], sway: 0, hairUp: 2.4, skirt: 0.8, eye: 'happy', mouth: 'big', itemMid: paddleAt(-62) },
            { by: -0.6, ff: [-3, -2, 0.1], fb: [5, -2, -0.3], hf: [-7, -6], hb: [9.4, -4.6, -1], sway: 0.6, hairUp: 5, skirt: 2.4, eye: 'wow', mouth: 'o', itemMid: paddleAt(-70) }][i] },
        attack: { n: 7, f: (t, i) => { const [x, y, a, l] = SWING[i]; return { ff: i < 3 ? [-4, 0] : [-6, 0, 0.3], fb: i < 3 ? [3, -1.4] : [7, 0], lean: l, by: i === 2 ? -0.6 : i > 3 ? 1.2 : 0.3, hb: [x, y, -1], hf: i < 3 ? [8, 1 - i, -1] : [-7, 4], armBOver: true, eye: i > 1 ? 'angry' : 'n', mouth: i > 2 ? 'big' : 'grit', sway: i < 3 ? 1.6 : -2.6, hairUp: i > 2 ? 1.6 : 0, skirt: i < 3 ? 0.8 : -1.8, swing: a }; } },
        hurt: { n: 3, f: (t, i) => ({ by: [0, 0.8, 0.4][i], lean: [-2, -3.2, -2.4][i], ff: [-5, 0], fb: [[5, -4, -0.5], [6, -3, -0.4], [4.6, -1, -0.2]][i], hf: [-7, [-2, 1, 3][i]], hb: [8, [-3, 0, 2][i], -1], eye: i === 0 ? 'wow' : 'sad', mouth: i === 0 ? 'o' : 'wave', sway: [2.6, 1.4, 0.4][i], hairUp: [2.4, 1, 0][i], skirt: 1.6, head: [-1, 0], itemMid: paddleAt([-20, 0, 10][i]) }) },
        // ---- 이야기 장면용 ----
        stand: { n: 6, f: (t, i) => { const b = Math.sin(t * TAU); return { by: b * 0.35, head: [0, b > 0.3 ? 1 : 0], hf: [-3, 8.8 + b * 0.4], hb: [3.6, 8.8 + b * 0.4, -1], sway: b * 0.5, skirt: b * 0.3, eye: i === 5 ? 'blink' : 'n', mouth: 'smile' }; } },
        talk: { n: 4, f: (t, i) => ({ hf: [-3, 8.8], hb: [8.6, 1 - (i & 1) * 2, -1], armBOver: true, mouth: i & 1 ? 'open' : 'smile', head: [0, i & 1] }) },
        snack: { n: 6, f: (t, i) => { const c = i % 2; return { hf: [-3, 8.8], hb: [6, -4 + c, 1], armBOver: false, eye: 'happy', mouth: c ? 'open' : 'smile', head: [0, c], itemFront: (s, h, hx, hy) => { const C = ramp('#DE9E52'), x = hx + 11, y = hy + 9 + c; s.ball(SKIN, x + 1, y + 3, 2.6, 2.4); s.ball(C, x, y, 4.4, 4.4, { flat: 0.4 }); for (const [a, b] of [[-2, -1], [1, -2], [0, 1], [2, 1]]) s.dot(ramp('#5E3424'), 1, x + a, y + b); } }; } },
        mad: { n: 4, f: (t, i) => ({ by: i & 1 ? 0.8 : 0, ff: [-4, 0], fb: [4, 0], lean: 1.2, hf: [-6, 4], hb: [10, -2 - (i & 1), -1], armBOver: true, eye: 'angry', mouth: 'big', hairUp: 1.6 + (i & 1), sway: -1.6 - (i & 1), skirt: -0.8 }) },
        shock: { n: 2, f: (t, i) => ({ by: -1 - i, ff: [-4, -2 * i], fb: [4, -2 * i], hf: [-8, -5], hb: [9, -5, -1], eye: 'wow', mouth: 'o', hairUp: 5, sway: 1, armBOver: true, armFOver: true }) },
        sad: { n: 4, f: (t, i) => ({ by: 1.4, lean: 1.6, head: [1, 2 + (i > 1 ? 1 : 0)], hf: [2, 8.4], hb: [4, 8.6, -1], eye: 'sad', mouth: 'wave', sway: 0.6 }) },
        teach: { n: 6, f: (t, i) => { const b = Math.sin(t * TAU); return { by: b * 0.3, hf: [-6, 5], hb: [9.4, -3 + b, -1], armBOver: true, mouth: i & 1 ? 'open' : 'smile', head: [0, i > 3 ? 1 : 0], wand: -46 + b * 9 }; } },
        cheer: { n: 6, f: t => { const j = Math.abs(Math.sin(t * Math.PI)); return { by: -j * 1.2, ff: [-2.4, -j * 6, j * 0.3], fb: [3.6, -j * 6, -j * 0.2], hf: [-9, -6 - j * 2], hb: [9.4, -4 - j, -1], eye: 'happy', mouth: 'big', hairUp: j * 2.4, skirt: j * 1.6, armFOver: true, armBOver: true, swing: -58 + Math.sin(t * TAU) * 14 }; } }
    };
    const off = (p, dx) => [p[0] + dx, p[1], p[2]];

    const trot = (t, S, H) => [step(t, S, H), step(t + 0.5, S, H), step(t + 0.5, S, H), step(t, S, H)];
    const KIWI = {
        idle: { n: 6, f: (t, i) => { const b = Math.sin(t * TAU); return { by: b * 0.4, head: [0, b > 0.2 ? 1 : 0], tail: b * 1.2, eye: i === 5 ? 'blink' : 'n' }; } },
        walk: { n: 8, S: 6, f: t => ({ feet: trot(t, 6, 3.6), by: -Math.abs(Math.sin(t * TAU)) * 1.2 + 0.4, head: [Math.cos(t * TAU * 2) * 0.6, Math.sin(t * TAU * 2 + 0.6) * 0.8], tail: Math.sin(t * TAU) * 2.2 }) },
        run: { n: 8, S: 9, f: t => ({ feet: trot(t, 9, 6), by: -Math.abs(Math.sin(t * TAU)) * 2.4 + 0.4, head: [1 + Math.cos(t * TAU * 2), Math.sin(t * TAU * 2 + 0.6) * 1.2], tail: Math.sin(t * TAU) * 3.2 }) },
        jump: { n: 3, f: (t, i) => [{ by: -1, feet: [[4, -5, 0], [4, -6, 0], [-5, -1, 0], [-5, -1, 0]], head: [0, -2], tail: -2 }, { by: -1, feet: [[5, -5], [6, -6], [-6, -5], [-6, -6]], head: [0, -1], tail: 1, eye: 'happy', mouth: 'big' }, { by: -1, feet: [[4, -2], [5, -3], [-2, -5], [-2, -6]], head: [0, 1], tail: 3, eye: 'wow' }][i] },
        attack: { n: 7, f: (t, i) => ({ by: [0.6, 1, 1, 0, 0, 0.2, 0.2][i], head: [[-1, 1], [-3, 2], [-3, 2], [2, 0], [2, 0], [1, 0], [0, 0]][i], tail: [0, 2, 2.6, -2, -2, -1, 0][i], eye: i > 0 && i < 6 ? 'angry' : 'n', tongue: [0, 0, 0, 14, 24, 12, 0][i] }) },
        hurt: { n: 3, f: (t, i) => ({ by: [-1, 0.6, 0.4][i], head: [[-3, -2], [-2, 1], [-1, 1]][i], tail: [3, 2, 0][i], feet: [[3, -2], [3, 0], [-3, 0], [-3, 0]], eye: i ? 'sad' : 'wow', mouth: i ? 'n' : 'big' }) },
        cheer: { n: 6, f: t => { const j = Math.abs(Math.sin(t * Math.PI)); return { by: -j * 5, feet: [[2, -j * 7], [3, -j * 7], [-1, -j * 4], [-1, -j * 4]], head: [0, -j], tail: Math.sin(t * TAU) * 3, eye: 'happy', mouth: 'big' }; } }
    };
    const HOUSE = {
        idle: { n: 6, f: (t, i) => { const b = Math.sin(t * TAU); return { by: b > 0.3 ? 1 : 0, roof: Math.cos(t * TAU) > 0.5 ? 1 : 0, eye: i === 5 ? 'blink' : 'n' }; } },
        walk: { n: 8, S: 5.4, f: t => { const b = Math.abs(Math.sin(t * TAU)); return { feet: [step(t, 5.4, 4), step(t + 0.5, 5.4, 4)], by: b > 0.5 ? -1 : 0, roof: Math.abs(Math.sin(t * TAU - 0.8)) > 0.6 ? -1 : 0 }; } },
        run: { n: 8, S: 8, f: t => { const b = Math.abs(Math.sin(t * TAU)); return { feet: [step(t, 8, 5.4), step(t + 0.5, 8, 5.4)], by: Math.round(-b * 2), roof: Math.abs(Math.sin(t * TAU - 0.8)) > 0.6 ? -1 : 0 }; } },
        jump: { n: 3, f: (t, i) => [{ by: -2, feet: [[-2, -1, 0.4], [1, -1, 0.4]], roof: 1 }, { by: -2, feet: [[-3, -4, 0.2], [3, -4, -0.2]], roof: 0, eye: 'happy', door: 1 }, { by: -1, feet: [[-1, -2], [2, -2]], roof: -3, eye: 'wow' }][i] },
        attack: { n: 7, f: (t, i) => ({ by: [0, 1, 1, -1, -1, 0, 0][i], roof: [0, 1, 1, -2, -1, 0, 0][i], eye: i > 0 && i < 6 ? 'angry' : 'n', door: i > 2 && i < 6 ? 1 : 0 }) },
        hurt: { n: 3, f: (t, i) => ({ by: [-1, 1, 0][i], roof: [-4, 1, 0][i], eye: i ? 'sad' : 'wow', door: i ? 0 : 1, look: -0.6, feet: [[-1, 0], [2, i ? 0 : -2]] }) },
        cheer: { n: 6, f: t => { const j = Math.abs(Math.sin(t * Math.PI)); return { by: -j * 4, roof: j > 0.6 ? -2 : 0, feet: [[-1, -j * 5], [1, -j * 5]], eye: 'happy', door: 1 }; } }
    };
    // 탈것 위의 크림이: 서 있는 동작에서 팔과 표정만 가져오고 다리는 앉은 자세로 바꾼다
    function rider(act, i, seated) {
        if (act === 'run') act = 'walk';
        const A = CREAM[act], n = wrap(i, A.n), q = A.f(n / A.n, n);
        const o = { ...q, by: 0, lean: clamp(q.lean || 0, -2, 2), head: [0, 0], hipX: 0 };
        if (seated) Object.assign(o, { seat: true, noBackLeg: true, ff: [4, -LEG + 11.4, 0.1], skirt: clamp(q.skirt || 0, -1, 1) });
        if (act === 'attack' && seated && n > 2) Object.assign(o, { hb: [9, [-5, -5, -4, -2][n - 3], -1], swing: [-62, -34, -24, -40][n - 3] });   // 키위 머리 위로 휘두른다
        if (act === 'walk') Object.assign(o, seated ? { hf: [6, 5, -1], hb: [7, 4, -1], lean: 1 } : { hf: [-4, 6], lean: 0.6 });
        if (act === 'idle' && seated) Object.assign(o, { hf: [6, 5.4, -1], hb: [7, 4.6, -1] });
        if (seated && act !== 'attack' && act !== 'cheer') o.itemMid = null;                // 고삐를 잡는 동안 라켓은 넣어 둔다
        return o;
    }
    const SETS = {
        cream: { A: CREAM, make: p => creamSwing(p) },
        kiwi: { A: KIWI, make: p => kiwi(p) },
        house: { A: HOUSE, make: p => house(p) },
        'cream+kiwi': {
            A: KIWI, make: (p, act, i) => {
                if (act === 'attack') p = { ...p, tongue: 0, head: [-2, i > 2 ? 5 : 2] };                 // 크림이가 휘두를 때 키위는 고개를 숙인다
                const s = kiwi({ ...p, saddle: true }), R = creamSwing(rider(act, i, true)), up = Math.round(p.by || 0);
                s.stampOn(R, -7, -10 + up);
                if (act !== 'attack' && act !== 'cheer' && act !== 'hurt' && act !== 'jump') {   // 고삐
                    const h = R.hands.f, a = [h[0] - 7, h[1] - 10 + up], b = s.reinAt, m = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 2], RN = ramp('#8A3A2A');
                    s.line(RN, 3, a[0], a[1], m[0], m[1]); s.line(RN, 3, m[0], m[1], b[0] - 4, b[1]);
                    s.ball(SKIN, a[0], a[1], 2.4, 2.3, { ao: 0.3 });
                }
                return s;
            }
        },
        'cream+house': { A: HOUSE, make: (p, act, i) => house({ ...p, rider: rider(act, i, false) }) }
    };
    // 치켜들거나 휘두르는 라켓(swing: 각도)은 머리카락보다 앞에 온다
    function creamSwing(p, K = 1) {
        const s = cream(p, K);
        if (p.wand !== undefined) { const h = s.hands.b, a = p.wand * D, c = Math.cos(a), n = Math.sin(a); s.limb(ramp('#C98A4A'), h[0] - c * 3, h[1] - n * 3, 1.1, h[0] + c * 17, h[1] + n * 17, 0.8); s.ball(ramp('#E8485A'), h[0] + c * 18, h[1] + n * 18, 1.7); s.ball(SKIN, h[0], h[1], 2.5, 2.4, { ao: 0.4 }); }
        if (p.swing === undefined) return s;
        ITEM.paddle(s, s.hands.b, p.swing * D); s.ball(SKIN, s.hands.b[0], s.hands.b[1], 2.5, 2.4, { ao: 0.4 });
        return s;
    }

    // 대화창 초상화
    const kiwiFace = (eye, mouth) => { const k = 'kf' + eye + mouth; if (!portCache.has(k)) portCache.set(k, kiwi({ eye, mouth }, 78, 80, -4, 98, 1.75).bake()); return portCache.get(k); };
    const houseFace = (eye, door) => { const k = 'hf' + eye + door; if (!portCache.has(k)) portCache.set(k, house({ eye, door }, new Sculpt(78, 84, 38, 82, 1.28)).bake()); return portCache.get(k); };

    const cache = new Map();
    // frame(누구, 동작, 프레임번호) -> 구워진 스프라이트.  누구: cream | kiwi | house | cream+kiwi | cream+house
    function frame(id, act, i = 0) {
        const S = SETS[id], A = S.A[act] || S.A.idle, n = wrap(i, A.n), key = id + act + n;
        let c = cache.get(key);
        if (!c) {
            const s = S.make({ ...A.f(n / A.n, n) }, act, n);
            c = s.bake(); c.smokeAt = s.smokeAt;
            cache.set(key, c);
        }
        return c;
    }
    // 큰 크림이 (K배로 세밀하게 조각)
    function big(act, i = 0, K = 2) {
        const A = CREAM[act], n = wrap(i, A.n), key = 'big' + act + n + K;
        if (!cache.has(key)) cache.set(key, creamSwing({ ...A.f(n / A.n, n), itemMid: null }, K).bake());
        return cache.get(key);
    }
    const frames = (id, act) => (SETS[id].A[act] || SETS[id].A.idle).n;
    // 이동 거리(px)에 맞는 걷기 프레임. 발이 미끄러지지 않는다
    const stride = (id, dist, act = 'walk') => { const A = SETS[id].A[act]; return Math.floor(((dist / (4 * A.S)) % 1 + 1) % 1 * A.n); };

    // 상태창 아래 버튼에 들어가는 작은 얼굴
    function badge(id) {
        const k = 'bg' + id; if (portCache.has(k)) return portCache.get(k); let c;
        if (id === 'kiwi') c = kiwi({ eye: 'n', mouth: 'n' }, 30, 26, -4, 38, 0.72).bake();
        else if (id === 'house') c = house({ eye: 'n', door: 0 }, new Sculpt(28, 25, 13, 31, 0.45)).bake();
        else { const s = new Sculpt(28, 25, 14, 17, 0.58); s.stampOn(head('n', 'smile', 0.58), 0, 0); c = s.bake(); }
        portCache.set(k, c); return c;
    }

    const register = (id, A, make) => { SETS[id] = { A, make }; };
    return { register, KIWI, HOUSE, frame, big, frames, stride, badge, portrait, kiwiFace, houseFace, cream, kiwi, house, ITEM, step, joint, SKIN, WHITE, INK, GOLD };
})();
