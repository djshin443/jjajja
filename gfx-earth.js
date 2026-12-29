// ============================================================
// gfx-earth.js - 진짜 세계지도로 그리는 도트 지구
//  지도: 가로 144칸 × 세로 72칸(한 칸 2.5도). 같은 글자가 이어지면 "글자+개수"로 줄여 적었다 (원본: Natural Earth, 퍼블릭 도메인)
//   o 바다  c 얕은 바다  g 풀밭  w 숲  s 사막  t 툰드라  i 얼음
//  Earth.draw(g, x, y, r, { lon: 가운데에 보일 경도, tone: 'day' | 'night' | 'fire', cloud, glow })
// ============================================================
'use strict';

const Earth = (() => {
    const { ramp, rampAt, bayer, clamp, hash, makeCanvas, light } = GFX, TW = 144, TH = 72, KOREA = 127;
    const MAP =
        'i144i144i144i144o27io2io4i7o2i20o13i5o28i2o32o24i3oio3ioi6o5i19o47i6o10io16o22t4o6totot4o10i13o31to10t14o2t2o5to15o9to13tot5o4tot8o6i13o30to5t34oto9o2t47i16t13o2t5o3to2to' +
        '7t2o2t33o5t2oo3t7i4t35i13t15o9t2o56o6w3i6w21o2wo4w3o6i4o7w2o10w5ow63o6w3i6w20o6w3o8i3o19w5ow55ow5o3o7cw2c2o4cw18o6w6o23co3w5cocw47c5ocwco6o7cwo9w19co3w7o21cgco3g3cog4w43c' +
        'o6w3o7o19cw19cw9co18g4o2cg9w44c2o4w2co7o21w29o18cog14w45co4co9o21cg24cog3o19cg57c2o14o22g24c2o23g4i2g7cg7cg34co16o22g22c3o21cg6cgcg6o3cg3og3s2g8s10g11cog2o14o22g21co24g5o' +
        '2cog2cg12os7g4s12g8o4co15o22cg19o26g4o5c2ogcg9sos8g3s12g3c2ogco3cgo15o23g3s5g11o27gc2g4co4cogcg6s10g4i3s4g8cocgocg2co15o24cs6g10o27cg8o9g6s8g2i9g9co3g2co17o25s7g8o28g4s6g' +
        'cg9s4g9i9g10o23o26cs4g3c2o2cgo27s17g3s4cs2g5s3g19o23o26c2sg4o6go26s26oc2g4s3g18o24o27cog4o6co25cs20cs8co3s2g18cgo23o29cg3o3go3cgo23s22cs8o3cg7c2g8o27o30g4cg2o5cgco20s20g2' +
        'cs7o6g5o3cg4c3o3co23o32cg4co27g3s14g6os4co7g4o4cg5co4go23o35cgw2o26g26co10g2o7g5o4gco22o37w2o3g3c2o18cg23scgco9g2o7cog2co5co22o38w2cg7o18cg22s3o10c2go6go2co6gco21o41g9co1' +
        '6cg20s4o12co7go5wc4o21o41g5w2g4o22c2g2w6g5s2o19w4o3w2o25o40g3w8go23cgw8g4so21w3ocw3c2o2co20o39cg2w10g2o21cgw8g4o22cw2o2w3cwo3cgoco16o39cg2w10g5o19g2w6g4o24cwcoc4wo4g5o14o' +
        '39cg2w10g6o19g11o26c3o10g4c2oco9o40g2w10g6o19g11o28c7o4cgcg2o4co7o41g2w8g6co19g11co36c2o17o41g5w2g9o20g11co2go30c2g2cocgo14o42g2sg11co19cg11o2g2o29g6cg2co13o43csg11o21g2s' +
        '2g6o2cg2o28cgs5g4o13o44s2g10o21gs4g4o3g2co26gs10g3o6co5o43cs2g8co22cs4g4co2g2o26gs12g3o11o43cs2g7o25s4g3o32gs12g3co10o43s2g7co25gs2g4o33gs10g4co10o43gsg7o27g5o34g4s5g6co1' +
        '0o43g8o28g4o35g3co4g7o11o43g6o78cg4o9co2o42cgsg4o79cgco10cgco42gs3go83gco8c3oo42cs3o84co8g2o3o42gs2co92cgo4o41cgs2co98o42g2co3co95o42cg2co98o144o144o144o144o46io45i2o18i3' +
        'oi2o4ioi3o17o43ioi2o41i12o3i31o10i144i144i144i144i144i144i144i144';
    const KIND = 'ocgwsti', tex = new Uint8Array(TW * TH), sky = new Uint8Array(TW * TH);
    { let p = 0; for (const [, k, n] of MAP.matchAll(/([a-z])(\d*)/g)) for (let i = n ? +n : 1; i > 0; i--) tex[p++] = KIND.indexOf(k); }
    // 구름: 적도와 중위도에 몰리고 사막 위에는 드문, 바람에 비스듬히 늘어진 띠
    {
        const N = (x, y, w, s) => { const x0 = Math.floor(x), y0 = Math.floor(y), f = x - x0, h = y - y0, u = f * f * (3 - 2 * f), v = h * h * (3 - 2 * h), q = (a, b) => hash(((a % w) + w) % w + s * 57, b + s * 131); return (q(x0, y0) * (1 - u) + q(x0 + 1, y0) * u) * (1 - v) + (q(x0, y0 + 1) * (1 - u) + q(x0 + 1, y0 + 1) * u) * v; };
        for (let r = 0; r < TH; r++) for (let c = 0; c < TW; c++) {
            const lat = 88.75 - r * 2.5, a = Math.abs(lat), bend = c + Math.sin(r * 0.42) * 5 + (lat > 0 ? r : -r) * 0.7;
            const n = N(bend / 9, r / 3.2, 16, 1) * 0.62 + N(bend / 4, r / 1.7, 36, 2) * 0.38, belt = Math.exp(-((a - 3) ** 2) / 60) * 0.1 + Math.exp(-((a - 50) ** 2) / 220) * 0.14 - Math.exp(-((a - 23) ** 2) / 90) * 0.08;
            sky[r * TW + c] = n + belt > 0.735 ? 2 : n + belt > 0.69 ? 1 : 0;
        }
    }
    const TONE = {
        day: [['#1F62C8', 1.15], ['#3E9BE0', 1], ['#5DB648', 1.05], ['#2F8A46', 1.05], ['#DDB568', 0.95], ['#8FA878', 0.9], ['#E4F0FF', 0.9], ['#F2F7FF', 0.85]],
        night: [['#2A2E66', 0.9], ['#343A78', 0.9], ['#4A5488', 0.9], ['#414A80', 0.9], ['#5C5E90', 0.9], ['#555C8E', 0.9], ['#7478A8', 0.8], ['#7C80B0', 0.8]],
        fire: [['#8A1430', 1.1], ['#B02038', 1], ['#F0703A', 1], ['#D84A30', 1], ['#FFB04A', 0.9], ['#E88A4A', 0.9], ['#FFD27A', 0.8], ['#FFB08A', 0.8]]
    }, RIM = { day: ['#BFE8FF', '#5AB0F8'], night: ['#6C70B8', '#4A4E90'], fire: ['#FFC08A', '#F0583A'] };
    const pal = {}, palette = tone => pal[tone] || (pal[tone] = TONE[tone].map(([hex, k], j) => { const R = ramp(hex, { contrast: k }), W = [[52, 58, 112], [84, 98, 158], [126, 148, 200], [172, 194, 230], [214, 230, 248], [240, 247, 255], [255, 255, 255]]; return [0, 1, 2, 3, 4, 5, 6].map(i => tone === 'day' && j > 5 ? W[i] : rampAt(R, i)); }));

    // 공 모양: 점마다 위도와 경도, 밝기를 한 번만 계산해 둔다. 지구축은 23.4도 기울어 있다
    const shapes = new Map(), TILT = 23.4 * Math.PI / 180, LOOK = 14 * Math.PI / 180;       // LOOK: 북반구가 잘 보이게 살짝 위에서 본다
    function shape(r) {
        if (shapes.has(r)) return shapes.get(r);
        const L = [], ct = Math.cos(TILT), st = Math.sin(TILT), cl = Math.cos(LOOK), sl = Math.sin(LOOK), n = Math.ceil(r) + 1;
        for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) {
            const nx = x / (r + 0.4), ny = y / (r + 0.4), d = nx * nx + ny * ny; if (d > 1) continue;
            const nz = Math.sqrt(1 - d), ux = nx * ct + ny * st, u0 = -nx * st + ny * ct, uy = u0 * cl - nz * sl, uz = nz * cl + u0 * sl;                       // 북극이 오른쪽으로 기운다
            const lit = nx * -0.5 + ny * -0.52 + nz * 0.69, row = clamp(Math.floor((Math.asin(clamp(uy, -1, 1)) / Math.PI + 0.5) * TH), 0, TH - 1);
            L.push({ x: x + n, y: y + n, row, lon: Math.atan2(ux, uz) * 180 / Math.PI, v: lit * 5.6 + 1.15 + (bayer(x + n, y + n) - 0.5) * 0.9, rim: d > ((r - 1.25) / r) ** 2, lit });
        }
        const S = { L, size: n * 2 + 1, n }; shapes.set(r, S); return S;
    }
    function paint(g, r, lon, tone, cloud, drift) {
        const S = shape(r), C = palette(tone), im = g.createImageData(S.size, S.size), D = im.data, col = a => ((Math.floor((a + 180) / 2.5) % TW) + TW) % TW, H = RIM[tone].map(GFX.hexToRgb), big = r >= 20;
        for (const p of S.L) {
            const i = p.row * TW + col(lon + p.lon), k = tex[i]; let v = p.v, c;
            const w = cloud ? sky[p.row * TW + col(lon + drift + p.lon)] : 0;
            if (w === 2 || (w === 1 && ((p.x + p.y) & 1))) c = C[7][clamp(Math.round(v + 0.5), 0, 6)];
            else c = C[k][clamp(Math.round(k > 1 && k < 6 ? v - 0.3 : v), 0, k < 2 ? 5 : 6)];
            if (p.rim && p.lit > 0.05) { const h = H[p.lit > 0.42 ? 0 : 1]; c = [0, 1, 2].map(j => c[j] * 0.35 + h[j] * 0.65); }     // 햇빛 받는 가장자리의 얇은 대기
            else if (big && tone === 'day' && k > 1 && k < 5 && p.lit < -0.12 && !w && hash(i, 7) > 0.8) c = [255, 214, 120];           // 밤인 곳의 도시 불빛
            const o = (p.y * S.size + p.x) * 4; D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255;
        }
        g.putImageData(im, 0, 0);
    }
    const live = new Map(), still = new Map();
    // 움직이지 않는 지구 (작은 공, 아이콘)
    function ball(r, lon = KOREA, tone = 'day', cloud = r >= 14) {
        const key = [r, Math.round(lon / 2.5), tone, cloud].join(); if (!still.has(key)) { const S = shape(r), [c, g] = makeCanvas(S.size, S.size); paint(g, r, lon, tone, cloud, 0); still.set(key, c); }
        return still.get(key);
    }
    function draw(g, x, y, r, o = {}) {
        const c = ball(r, o.lon, o.tone, o.cloud); g.drawImage(c, Math.round(x) - (c.width >> 1), Math.round(y) - (c.height >> 1));
    }
    // 천천히 도는 지구. 처음에는 우리나라가 가운데에 보이고, 구름은 땅보다 조금 빨리 흐른다
    function spin(g, x, y, r, t) {
        const step = Math.floor(t / 14); let q = live.get(r); if (!q) { const S = shape(r), [c, cg] = makeCanvas(S.size, S.size); q = { c, cg, step: -1 }; live.set(r, q); }
        if (q.step !== step) { q.step = step; paint(q.cg, r, KOREA - step * 2.5, 'day', true, -Math.floor(step / 3) * 2.5); }
        light(g, Math.round(x - r * 0.12), Math.round(y - r * 0.12), Math.round(r * 1.75), '#4A9AF8', 0.55);
        g.drawImage(q.c, Math.round(x) - (q.c.width >> 1), Math.round(y) - (q.c.height >> 1));
    }
    return { draw, ball, spin, KOREA };
})();
