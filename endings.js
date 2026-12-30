// ============================================================
// endings.js - 멀티 엔딩: 어떻게 모험했는지에 따라 달라지는 결말
//  기본 여섯 개는 '대마왕을 이길 때 누구를 탔나' × '도둑을 풀었나, 피했나'로 갈린다.
//  특별 엔딩은 플레이 기록으로 열리고, 열쇠 세 개(알파벳 26개, 빈 오답 노트, 다른 엔딩 세 개)를 모으면 진엔딩이다.
//  조건을 여러 개 채웠으면 아직 안 본 엔딩이 기본, 특별 순서로 나온다. 다 봤으면 이번 모험에 맞는 기본 엔딩이 다시 나온다.
//  이야기의 뼈대: 알파벳 도둑들이 줄을 서서 단어가 되면 그게 진짜로 나타난다. 철자를 틀리면 엉뚱한 게 나온다.
// ============================================================
'use strict';

const Endings = (() => {
    const { hash, ramp, Sculpt, clamp, lerp } = GFX, { scene, me, party, heroId, prop, chalk, sleepHouse } = Scenes.kit;
    const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', DODGE = 12, FALLS = 3, GRADS = 10, SEEN = 3;
    // [이름, 조건, 제목, 마지막 한 줄]
    const LIST = [
        ['fb', '걸어서 용감하게', '발바닥 대참사', 'FOOD는 음식, FOOT은 발!'], ['kb', '키위 타고 용감하게', '키위가 세 마리', 'KIWI는 과일도 되고 새도 돼요'], ['hb', '집 타고 용감하게', '진짜 간식 도둑', '모두 함께 오래오래 공부하고 먹었답니다'],
        ['fd', '걸어서 요리조리', '양이 너무 많아', 'SLEEP은 잠자다, SHEEP은 양!'], ['kd', '키위 타고 요리조리', '점보 키위', 'JUMP는 점프, JUMBO는 엄청 큰!'], ['hd', '집 타고 요리조리', '찍찍하우스', 'HOUSE는 집, MOUSE는 쥐!'],
        ['shark', '변신한 채 이기기', '상어 엄마의 막내', 'SHARK는 상어, SHARP는 뾰족한!'], ['again', '세 번 넘어져도 다시', '쟁반은 이제 그만', 'TRY는 도전하다, TRAY는 쟁반!'], ['grad', '오답 10개 졸업', '끝나지 않는 축사', '틀렸던 단어들아, 졸업 축하해!'],
        ['az', '알파벳 26개 모으기', '밀까, 당길까', 'PUSH는 밀다, PULL은 당기다!'], ['cake', '안 틀리고 안 피하기', '만점 케이크', '정답률 100%, 크림이는 진짜 영어 천재'], ['true', '열쇠 세 개 모으기', '끝 속에 숨은 친구', 'END 앞에 FRI가 서면 FRIEND!']
    ];
    const info = id => LIST.find(e => e[0] === id), label = id => id === 'true' ? '진엔딩' : info(id)[1] + ' 엔딩';

    // ---------- 조건 ----------
    // r: 이번 모험의 기록. abc: 문제를 맞혀 물리친 도둑 글자, wrong: 오답 노트, falls: 다시 일어난 횟수, grads: 오답 노트에서 졸업한 단어 수
    // seen: 지금까지 본 엔딩
    const keys = (r, seen) => [['알파벳 모으기', r.abc.length >= 26, `${r.abc.length}/26`], ['오답 노트 비우기', !r.wrong.length, `${r.wrong.length}개 남음`], ['다른 엔딩 세 개 보기', seen.filter(id => id !== 'true').length >= SEEN, `${seen.length}/${SEEN}`]];
    const missing = (r, seen) => keys(r, seen).filter(k => !k[1]).map(k => k[0]);
    const base = r => ({ kiwi: 'k', house: 'h' }[r.ride] || 'f') + (r.dodged >= DODGE ? 'd' : 'b');
    const options = (r, seen) => [!missing(r, seen).length && 'true', r.falls >= FALLS && 'again', base(r), r.shark && 'shark', r.grads >= GRADS && 'grad', r.abc.length >= 26 && 'az'].filter(Boolean);
    const pick = (r, seen) => options(r, seen).find(id => !seen.includes(id)) || base(r);

    // ============================================================
    // 엔딩에만 나오는 소품
    // ============================================================
    const FOOTSKIN = '#FFC9A0', WHITE = '#FFFDF6';
    // 하늘에서 떨어지는 커다란 발
    const foot = () => prop('foot', () => {
        const s = new Sculpt(136, 128, 74, 122), R = ramp(FOOTSKIN, { contrast: 1.1 }), P = ramp('#5A6ACF'), N = ramp('#FFF0E4', { contrast: 0.6 });
        s.limb(R, 26, -104, 21, 26, -40, 20); s.blob(R, [[6, -52], [46, -52], [54, -22], [50, -3], [20, 0], [-28, 0], [-48, -4], [-50, -16], [-30, -26], [-8, -40]], { inflate: 13 });
        s.ball(R, 47, -36, 5, 6); s._fill(P, 0, -122, 54, -92, (x, y) => Math.abs(x - 26) > 25 + (y > -98 ? 3 : 0) ? null : 5.2 - Math.abs(x - 18) * 0.09 - (y > -98 ? 1 : 0), { ao: 1 });
        for (const [x, y, q] of [[-56, -13, 11], [-46, -25, 7], [-37, -30, 6.2], [-28, -34, 5.6], [-20, -38, 5]]) { s.ball(R, x, y, q, q * 0.92, { ao: 0.7 }); s.ball(N, x - q * 0.45, y - q * 0.42, q * 0.42, q * 0.34, { ao: 0.4 }); }
        for (const [x, y] of [[8, -20], [16, -14], [28, -22]]) s.tone(-0.8, x, y, x + 7, y + 1, { onRamp: R }); return s.bake();
    });
    const fruit = () => prop('fruit', () => { const s = new Sculpt(48, 42, 24, 36), B = ramp('#8A6236', { contrast: 1.1 }), G = ramp('#8ED23C'), W = ramp('#F4FFD0', { contrast: 0.5 }); s.ball(B, 2, -16, 18, 16); s.ball(ramp('#C8A070'), -3, -16, 14, 14.4, { flat: 0.7 }); s.ball(G, -3.6, -16, 12.4, 12.8, { flat: 0.8, ao: 0.3 }); s.ball(W, -3.6, -16, 4.2, 5, { flat: 0.8, ao: 0 }); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; s.dot(ramp('#2A2018'), 1, -3.6 + Math.cos(a) * 7.4, -16 + Math.sin(a) * 8); s.dot(ramp('#2A2018'), 1, -3.6 + Math.cos(a) * 7.4, -15 + Math.sin(a) * 8); } return s.bake(); });
    // 키위새. 오른쪽을 본다
    const birdDraw = (s, i) => { const B = ramp('#8A5A34', { contrast: 1.15 }), L = ramp('#D8A060'), f = i % 4, st = [[-3, 0, 5, -3], [0, 0, 1, 0], [3, -3, -4, 0], [0, 0, 1, 0]][f], by = f & 1 ? -1 : 0; for (const [x, y] of [[st[0], st[1]], [st[2], st[3]]]) { s.limb(L, x * 0.4 - 1, -14, 1.7, x, -2 + y, 1.5); s.limb(L, x, -1 + y, 1.4, x + 5, -1 + y, 1.2); } s.ball(B, -3, -20 + by, 15, 12, { rot: -0.25 }); s.limb(B, 7, -25 + by, 7, 12, -33 + by, 6); s.ball(B, 13, -35 + by, 8, 7.4); for (let k = 0; k < 9; k++) s.tone(k & 1 ? 0.9 : -0.9, -14 + k * 2.6, -22 + by + (k % 3) * 4, -16 + k * 2.6, -17 + by + (k % 3) * 4, { onRamp: B }); s.limb(ramp('#F0D8A8'), 19, -34 + by, 2.2, 34, -28 + by, 0.9); s.ball(ramp('#1A1420'), 15, -37 + by, 1.8, 2.2, { ao: 0 }); s.dot(ramp(WHITE), 6, 15, -38 + by); };
    const bird = a => { const i = a.mv ? Math.floor(a.dist / 5) % 4 : (a.at >> 4) & 1 ? 1 : 1; return prop('bird' + i, () => { const s = new Sculpt(64, 56, 26, 50); birdDraw(s, i); return s.bake(); }); };
    // 양. 왼쪽을 본다
    const sheepDraw = (s, i, zz) => { const W = ramp('#FFF8F0', { contrast: 0.9 }), F = ramp('#3A3048'), j = i === 2, by = i === 1 ? -1 : 0; for (const [x, d] of [[-9, -1], [-4, 1], [7, -1], [12, 1]]) s.limb(F, x, -12 + by, 2, x + (j ? (x < 0 ? -5 : 5) : i ? d * 2.4 : 0), j ? -5 : -1, 1.8); for (const [x, y, q] of [[10, -20, 9], [-6, -21, 9.4], [2, -26, 9], [2, -16, 9.6], [13, -14, 6], [-9, -14, 6]]) s.ball(W, x, y + by, q, q * 0.92, { ao: 0.35 }); s.ball(W, 20, -20 + by, 4, 4); s.ball(F, -16, -23 + by, 6.6, 7.6, { rot: 0.3 }); s.ball(F, -9.4, -27 + by, 4, 2.2, { rot: 0.5 }); s.ball(W, -14, -30 + by, 5.4, 3.8); for (const x of [-19, -14]) if (zz) s.line(ramp('#FFFFFF'), 5, x - 1.4, -23 + by, x + 1.4, -23 + by); else { s.ball(ramp('#FFFFFF'), x, -24 + by, 1.9, 2.2, { ao: 0 }); s.dot(ramp('#1A1020'), 0, x - 0.6, -24 + by); } s.ball(ramp('#F090A8'), -18.6, -18.6 + by, 1.6, 1.1, { ao: 0 }); };
    const sheep = a => { const i = a.air ? 2 : a.mv ? Math.floor(a.dist / 7) % 2 : 0; return prop('sheep' + i, () => { const s = new Sculpt(56, 46, 28, 40); sheepDraw(s, i); return s.bake(); }); };
    const sheepZ = () => prop('sheepz', () => { const s = new Sculpt(56, 46, 28, 40); sheepDraw(s, 0, 1); return s.bake(); });
    // 앞치마를 두른 상어 엄마. 왼쪽을 본다
    const sharkDraw = (s, i, face) => {
        const B = ramp('#6C9CC8', { contrast: 1.15 }), W = ramp('#F4FAFF', { contrast: 0.7 }), P = ramp('#FF8FB4'), K = ramp('#1E2238'), by = i & 1 ? -1 : 0, hug = face === 'love';
        s.blob(B, [[10, -4, 1], [34, 0, 1], [24, -14], [12, -18]], { inflate: 5 }); s.blob(B, [[-20, 0], [-28, -34 + by], [-24, -74 + by], [-6, -106 + by], [8, -112 + by, 1], [18, -86 + by], [28, -48 + by], [24, -12], [16, 0]], { inflate: 17 });
        s.blob(B, [[20, -84 + by], [44, -78 + by, 1], [30, -58 + by]], { inflate: 5 }); s.blob(W, [[-17, -2], [-24, -34 + by], [-21, -62 + by], [-10, -66 + by], [2, -40 + by], [2, -4]], { inflate: 9, ao: 0.3 });
        s.blob(P, [[-22, -8], [-26, -40 + by], [-8, -46 + by], [10, -40 + by], [12, -8]], { inflate: 6 }); s.ball(W, -7, -22 + by, 7, 5.4, { flat: 0.6, ao: 0.4 }); s.line(P, 2, -21, -46 + by, 14, -45 + by); s.ball(ramp('#FF5A8A'), -7, -23 + by, 2, 2, { ao: 0.2 });
        // 이빨이 가지런한 커다란 입
        const o = face === 'open' || hug; s.blob(ramp('#8A2A4A'), [[-25, -70 + by, 1], [-4, -72 + by, 1], [-7, -62 + by - (o ? -2 : 4)], [-18, -59 + by - (o ? -3 : 5)]], { inflate: 2, ao: 0.4 }); for (let k = 0; k < 5; k++) s.blob(ramp(WHITE, { contrast: 0.4 }), [[-24 + k * 4, -70.4 + by, 1], [-20.4 + k * 4, -70.8 + by, 1], [-22 + k * 4, -66.4 + by, 1]], { inflate: 1, ao: 0, sharp: 1 });
        if (hug) for (const x of [-18, -6]) { s.line(K, 0, x - 3, -80 + by, x, -83 + by); s.line(K, 0, x, -83 + by, x + 3, -80 + by); s.line(K, 0, x - 3, -79 + by, x, -82 + by); s.line(K, 0, x, -82 + by, x + 3, -79 + by); } else for (const x of [-18, -6]) { s.ball(ramp('#FFFFFF', { contrast: 0.4 }), x, -82 + by, 4.2, 4.8, { ao: 0.3 }); s.ball(K, x - 1, -81.4 + by, 2.4, 3, { ao: 0 }); s.dot(ramp('#FFFFFF'), 6, x - 2, -83 + by); }
        for (const x of [-21, -2]) s.ball(ramp('#FF9AB0'), x, -75 + by, 2.6, 1.6, { flat: 0.8, ao: 0 }); s.ball(ramp('#FF5A8A'), 6, -100 + by, 4, 3); s.ball(ramp('#FF5A8A'), -1, -103 + by, 4, 3); s.ball(ramp('#FFE36B'), 2.6, -101 + by, 1.8, 1.8);
        s.limb(B, 6, -56 + by, 7, hug ? -26 : -14, hug ? -46 + by : -32 + by, 4.6); for (let k = 0; k < 3; k++) s.tone(-1.3, 12, -70 + k * 5 + by, 15, -67 + k * 5 + by, { onRamp: B });
    };
    const mom = face => a => { const i = (a.at >> 4) & 1; return prop('sm' + face + i, () => { const s = new Sculpt(98, 124, 48, 118); sharkDraw(s, i, face); return s.bake(); }); };
    const pencilDraw = (s, talk) => { const Y = ramp('#FFC42E'), W = ramp('#F2D0A0'), K = ramp('#2A2438'), P = ramp('#FF8FA8'), M = ramp('#B8C4D8'); s._fill(P, 40, -26, 52, 0, (x, y) => 5 - (y + 26) * 0.12 - (x > 49 ? 1 : 0)); s._fill(M, 33, -26, 41, 0, x => (Math.floor(x) % 3 ? 5 : 2.6)); s._fill(Y, -30, -26, 34, 0, (x, y) => y < -18 ? 5.6 : y < -8 ? 4.4 : 3); s.blob(W, [[-30, -26, 1], [-30, 0, 1], [-52, -13, 1]], { inflate: 6, sharp: 1 }); s.blob(K, [[-46, -16.6, 1], [-46, -9.4, 1], [-54, -13, 1]], { inflate: 2, sharp: 1 }); for (const x of [-14, 0]) { s.ball(ramp('#FFFFFF', { contrast: 0.4 }), x, -16, 4.2, 4.8, { ao: 0.3 }); s.ball(K, x - 1, -15.4, 2.4, 3, { ao: 0 }); } s.ball(ramp('#8A2A4A'), -7, -6, 5, talk ? 3 : 1.4, { ao: 0.3 }); for (const x of [-20, 6]) s.ball(ramp('#FF9AB0'), x, -9, 2.6, 1.6, { flat: 0.8, ao: 0 }); };
    const pencil = () => prop('bigpencil', () => { const s = new Sculpt(116, 36, 58, 32); pencilDraw(s, 0); return s.bake(); });
    const tray = () => prop('tray', () => { const s = new Sculpt(52, 18, 26, 12), M = ramp('#E8B83A', { contrast: 1.3 }); s.ball(M, 0, -4, 23, 5.4); s.ball(ramp('#C8922A'), 0, -5, 18, 3.4, { flat: 0.8 }); s.tone(1.4, -12, -6, 0, -6); return s.bake(); });
    const cap = k => prop('cap' + k, () => { const s = new Sculpt(48 * k, 32 * k, 24 * k, 23 * k, k), K = ramp('#2E2A5A'), G = ramp('#FFC72E'); s._fill(K, -9, -8, 9, 0, (x, y) => 4 - Math.abs(x) * 0.12); s.blob(K, [[0, -16, 1], [18, -10, 1], [0, -4, 1], [-18, -10, 1]], { inflate: 3, sharp: 1 }); s.ball(G, 0, -10.4, 1.8, 1.4); s.line(G, 5, 0, -10, 13, -8); s.line(G, 5, 13, -8, 13, -1); s.ball(G, 13, 0, 1.8, 2.6); return s.bake(); });
    // 진엔딩으로 가는 문. open: 열린 뒤에 보이는 두 번째 문
    const door = (open, sign) => prop('door' + open + sign, () => {
        const s = new Sculpt(112, 136, 56, 130), W = ramp('#B06A3A'), G = ramp('#FFC72E', { contrast: 1.2 }), I = ramp(open ? '#FFF0B0' : '#7A4426', { contrast: 0.6 }), arch = (x, y, r) => y < -86 + r ? Math.hypot(x, y + 86 - r) > 40 - r : Math.abs(x) > 40 - r;
        s._fill(G, -46, -132, 46, 0, (x, y) => (y < -86 ? Math.hypot(x, y + 86) > 45 : Math.abs(x) > 45) ? null : 4.8 - x * 0.03); s._fill(I, -40, -128, 40, 0, (x, y) => arch(x, y, 0) ? null : open ? 5.4 : 3);
        if (open) { s._fill(W, 38, -118, 54, 0, (x, y) => 3.4 - (x - 38) * 0.1); s._fill(ramp('#8A94B8'), -26, -84, 26, 0, (x, y) => (y < -58 ? Math.hypot(x, y + 58) > 26 : false) ? null : 4.6 - x * 0.05 - (Math.abs(Math.abs(x) - 22) < 1 ? 1.4 : 0)); for (const x of [-13, 0, 13]) { s.ball(ramp('#2A2438'), x, -28, 4, 4, { ao: 0.3 }); s._fill(ramp('#2A2438'), x - 2, -27, x + 2, -18, () => 1); s.ball(G, x, -36, 2.4, 2.4); } }
        else { s._fill(W, -38, -126, 38, 0, (x, y) => arch(x, y, 2) ? null : 4.4 - x * 0.02 - (Math.abs(x % 19) < 1 ? 1.6 : 0) + ((y * 7 + Math.floor(x / 19) * 13) % 23 < 1 ? -0.6 : 0)); for (const y of [-92, -30]) s._fill(ramp('#6A6A88'), -38, y, 38, y + 6, (x, q) => 4.6 - (q - y) * 0.4); s.ball(G, 28, -52, 5, 5); s.ball(G, 28, -44, 3.2, 5.4); s.ball(W, 28, -43.6, 1.6, 3); }
        const c = s.bake(), g = c.getContext('2d'), w = Txt.width(sign, 'b') + 12, y = open ? c.oy - 64 : c.oy - 80; g.fillStyle = UI.INK; g.fillRect(c.ox - w / 2 - 1, y - 1, w + 2, 19); g.fillStyle = '#FFF6DC'; g.fillRect(c.ox - w / 2, y, w, 17); Txt.draw(g, sign, c.ox, y + 3, { font: 'b', align: 'center', color: '#C2284A' }); return c;
    });
    const curry = () => prop('curry', () => { const s = new Sculpt(46, 24, 23, 19), W = ramp('#F4F8FF'), C = ramp('#D88A1E', { contrast: 1.2 }); s.ball(W, 0, -5, 21, 6.4); s.ball(ramp('#FFFFFF', { contrast: 0.6 }), -8, -9, 9, 5); s.ball(C, 6, -8, 12, 4.8); for (const [x, y, h] of [[3, -11, '#FF7A2E'], [9, -10, '#FFE08A'], [13, -7, '#FF7A2E'], [6, -7, '#7AC84A']]) s.ball(ramp(h), x, y, 2, 1.6); return s.bake(); });
    // 쥐가 된 화이트하우스
    const mouseHouse = a => { const i = Math.floor(a.at / (a.mv ? 3 : 9)) % 6; return prop('mh' + (a.mv ? 'r' : '') + i, () => { const p = (a.mv ? Heroes.HOUSE.run : Heroes.HOUSE.idle).f(i / 6, i), s = new Sculpt(66, 58, 32, 54, 0.56), G = ramp('#B8B4C8'), P = ramp('#FF9AB4'), by = p.by || 0; for (let k = 0; k < 5; k++) s.limb(P, -28 - k * 5, -8 - Math.sin(k * 1.1 + i) * 5, 2, -33 - k * 5, -8 - Math.sin((k + 1) * 1.1 + i) * 5, 1.8); Heroes.house(p, s); for (const x of [-20, 20]) { s.ball(G, x, -68 + by, 13, 13); s.ball(P, x, -67 + by, 8, 8, { flat: 0.5, ao: 0.4 }); } return s.bake(); }); };
    // 크기가 바뀐 키위. 도트 크기는 그대로 두고 다시 조각한다
    const jumbo = a => { const act = a.air ? 'jump' : a.big || 'idle', n = Heroes.KIWI[act].n, i = a.air ? 1 : Math.floor(a.at / 9) % n; return prop('jumbo' + act + i, () => Heroes.kiwi(Heroes.KIWI[act].f(i / n, i), 260, 214, 112, 198, 1.9).bake()); };
    // 글자 도둑들이 올라서는 구름
    const cloudBar = n => prop('cbar' + n, () => { const s = new Sculpt(n + 40, 34, (n + 40) >> 1, 16), W = ramp('#FFFFFF', { contrast: 0.7 }); for (let x = -n / 2; x <= n / 2; x += 11) s.ball(W, x, 3 + hash(x, 2) * 3, 11 + hash(x, 5) * 4, 7 + hash(x, 7) * 3, { ao: 0.2 }); return s.bake({ outline: false }); });

    // 대화창 얼굴
    const bust = (key, w, h, ox, oy, K, f) => prop('bust' + key, () => { const s = new Sculpt(w, h, ox, oy, K); f(s); return s.bake(); });
    Object.assign(UI.WHO, {
        '엄마 상어': [(o, open) => bust('shark' + (o.love ? 'l' : open), 84, 84, 50, 138, 1.15, s => sharkDraw(s, 0, o.love ? 'love' : open)), 'blue'], '엄마 상어 연필': [(o, open) => bust('pencil' + open, 84, 48, 52, 44, 1.1, s => pencilDraw(s, open)), 'gold'],
        '키위새': [() => bust('bird', 84, 80, 30, 76, 1.6, s => birdDraw(s, 1)), 'gold'], '양': [() => bust('sheep', 84, 72, 46, 68, 1.7, s => sheepDraw(s, 0)), 'steel']
    });

    // ============================================================
    // 대본 도우미
    // ============================================================
    const T_ = (S, ch, text) => S.say(ch + ' 도둑', text, { ch, mood: 'happy' });
    function voices(S) {
        const ME = me(S);
        return { C: (t, eye = 'happy', mouth = 'open') => S.say(ME, t, { eye, mouth }), K: (t, eye = 'happy', mouth = 'n') => S.say('키위', t, { eye, mouth }), H: (t, eye = 'happy') => S.say('화이트하우스', t, { eye }), M: (t, act = 'idle') => S.say('꼬마 대마왕', t, { act }) };
    }
    const fitX = S => x => Math.round(x * Math.min(1.1, (S.W - 14) / 432));              // 좁은 화면에서는 서로 조금 가까이 선다
    // 위쪽 단어판
    function tally(S, y = 44, small) {
        const b = { s: '' }, old = S.over;
        S.over = (g, ox, oy, st) => { if (old) old(g, ox, oy, st); if (!b.s) return; const f = small || Txt.width(b.s, 'b') * 2 > S.W - 60 ? 1 : 2, w = Math.min(S.W - 16, Math.ceil((Txt.width(b.s, 'b') * f + 26) / 12) * 12), h = f > 1 ? 34 : 24, x = Math.round(ox - w / 2), top = S.lift + y; UI.panel(g, x, top, w, h, 'paper', { flat: 1 }); Txt.draw(g, b.s, ox, top + (f > 1 ? 4 : 5), { font: 'b', scale: f, align: 'center', color: '#C2284A' }); };
        return b;
    }
    // 글자 도둑들이 오른쪽에서 달려와 줄을 선다. '_'는 아직 안 온 자리
    function* line(S, word, x0, o = {}) {
        const gap = o.gap || 38, L = []; let x = x0, n = 0;
        for (const ch of word) { if (ch === ' ') { x += 16; continue; } if (ch === '_') { L.push(null); x += gap; continue; } const a = S.add('mob:' + ch, S.edge + 20 + n * 34, { mood: 'happy', z: 1 + n * 0.01, slot: x, ...(o.y ? { y: o.y, base: o.y, shadow: 0 } : {}) }); S.go(a, x, o.v || 4, 'run'); L.push(a); x += gap; n++; }
        yield* S.until(() => L.every(a => !a || a.to === undefined)); for (const a of L) if (a) a.face = -1; return L;
    }
    const hopAll = L => { for (const a of L) if (a) { a.vy = -3; a.air = 1; } };
    const leave = (S, L, v = 4.4) => { for (const a of L) if (a) { a.fly = null; S.go(a, S.edge + 40, v, 'run'); } };
    // 줄 바꾸기: 새 글자가 들어오고 있던 글자는 나간다
    function* swap(S, L, i, ch, slot) { const old = L[i], a = S.add('mob:' + ch, S.edge + 20, { mood: 'happy', z: 1 + i * 0.01 }); if (old) S.go(old, S.edge + 60, 4.2, 'run'); a.slot = slot === undefined ? old.slot : slot; S.go(a, a.slot, 4, 'run'); L[i] = a; yield* S.until(() => a.to === undefined); a.face = -1; }
    // 단어가 진짜가 되는 순간
    function* cast(S, L, T, text) { hopAll(L); Snd.play('magic'); for (const a of L) if (a) S.bits.sparks(a.x, a.y - 40, 6, '#FFE36B', 2); yield* S.wait(26); S.flash(); T.s = text; S.shake(14); }
    const drop = (S, k, x, o = {}) => { const a = S.add(k, x, { y: -250, z: 3, ...o }); a.air = 1; a.vy = 3; return a; };
    const all = (L, act) => { for (const a of L) a.act = a.k === 'mini' ? { cheer: 'happy', stand: 'idle', idle: 'idle', shock: 'shy', sad: 'cry', mad: 'cry' }[act] || act : a.k === 'cream' || a.k === 'shark' ? (act === 'idle' ? 'stand' : act) : act === 'shock' ? 'hurt' : act === 'cheer' ? 'cheer' : 'idle'; };
    const bounce = (S, L, n = 34) => L.forEach((p, i) => { if (p) p.fly = a => { if (!a.air && (S.t + i * 9) % n === 0) { a.vy = -3.2; a.air = 1; } }; });
    const stay = a => { a.to = undefined; a.mv = null; };
    // 눈을 감고 잠든 크림이
    const dozing = S => () => Heroes.frame(heroId(S), S.shark ? 'sad' : 'stand', S.shark ? 1 : 5);
    // 잠든 친구 위로 Z가 떠오른다
    const snooze = (S, L) => { const old = S.over; S.over = (g, ox, oy, st) => { if (old) old(g, ox, oy, st); L.forEach((a, i) => { for (let k = 0; k < 2; k++) { const u = ((S.t + i * 23 + k * 40) % 80) / 80; Txt.draw(g, 'Z', ox + a.x + 10 + u * 12, oy + a.y - (a.tall || 52) - u * 22, { font: u > 0.5 ? 'b' : 'r', color: '#FFFFFF', line: UI.INK, alpha: 1 - u * 0.6 }); } }); }; };
    // 끝나지 않는 추격전
    function* chase(S, L) {
        const E = S.edge + 30, span = E * 2 + 300; for (const a of L) { a.fly = null; S.go(a, E + 40, 3.3, 'run'); yield* S.wait(9); } yield* S.until(() => L.every(a => a.to === undefined), 400);
        L.forEach((a, i) => { a.x = E + i * 60; S.go(a, -1e6, 3.4, 'run'); a.fly = q => { if (q.x < -E - 40) q.x += span; }; }); yield* S.wait(70);
    }
    function* fin(S, id) {
        const e = info(id), gold = id === 'true'; S.over = null; S.cap = null; if (gold) S.party = 1;
        S.banner(e[2], e[3], { low: 1, y: S.H < 265 ? 70 : 78, hex: gold ? undefined : '#8AD0FF', side: gold ? undefined : '#1E3A8A' }); S.caption(label(id), 9999); Snd.play('clear');
        yield* S.wait(70); S.hold = true; yield* S.until(() => !S.hold, 700); yield* S.fade(1); S.party = 0; S.cap = null; for (const a of S.actors) a.fly = null;
    }

    // ============================================================
    // 앞부분: 로봇 옷이 터지고 진짜 대마왕이 나온다
    // ============================================================
    // [왜 그랬는지, 크림이의 한마디, 꼬마 대마왕의 표정]
    const SOB = {
        fb: ['졸개들이 줄을 서서 단어가 되면 그게 진짜로 나타나거든. 그런데 철자를 맨날 틀려서 간식을 못 만들었다구!', '그래서 훔친 거야? 그럼 지금 같이 만들어 보자!'],
        fd: ['밤마다 단어를 외우려고 했는데… 자꾸 졸려서 하나도 못 외웠단 말이야!', '하암… 그 말을 들으니까 나도 졸리다.'],
        kb: ['졸개들이 줄을 서면 단어가 진짜로 나타나거든! 그게 재미있어서 놀기만 했어!', '뭐? 단어가 진짜로 나타난다고?!'],
        kd: ['그래도 점프는 100점이야! 너희가 졸개들을 폴짝폴짝 뛰어넘는 거 다 봤어. 나랑 겨루자!', '…지금 0점 시험지 들고 할 말이야?', 'happy'],
        hb: ['지구 애들은 간식을 먹으면서 단어를 잘만 외우길래… 간식이 비결인 줄 알았다구!', '그래서 온 동네 간식을 훔친 거야…?'],
        hd: ['졸개들이 줄을 서면 단어가 진짜로 나타나는데, 너희가 다 뛰어넘어 버려서 줄이 엉망이란 말이야!', '…그건 조금 미안하네.'],
        shark: ['받아쓰기에 상어가 나왔는데, 상어를 한 번도 못 봐서 틀렸단 말이… 어? 너 상어야?!', '이거? 귀요미로 변신한 거야. 귀엽지?', 'shy'],
        again: ['너는 %d번이나 넘어졌는데 왜 자꾸 다시 오는 거야? 나는 0점 한 번 받고 도망쳤는데!', '넘어지면 어때? 다시 하면 되지!'],
        grad: ['한 번 틀린 단어는 평생 틀리는 줄 알았어! 그런데 너는 왜 틀렸던 걸 자꾸 맞히는 거야?', '오답 노트에 적어 두고 다시 만나면 되거든!'],
        az: ['졸개 스물여섯 명을 너한테 다 뺏겼어! 그 애들이 다 모여야 그 문이 열리는데…', '문? 무슨 문?'],
        true: ['졸개를 스물여섯 명이나 데리고 다녔는데, 단어는 하나도 못 만들었어!', '스물여섯 명? 나 A부터 Z까지 다 만나고 왔는데!']
    };
    function* opening(S, id, o) {
        yield* scene(S, 'throne', 320); const ME = me(S), [n, k] = party(S, o.ride), b = S.add('boss', 112, { mood: 'hurt', shiver: 1 }); yield* S.fade(0);
        yield* S.say('알파벳 대마왕', '말도 안 돼… 내, 내 로봇 옷이… 이러면 안 되는데에에!', { mood: 'hurt' });
        for (let i = 0; i < 9; i++) { S.bits.boom(b.x + (hash(i, 1) - 0.5) * 70, -20 - hash(i, 2) * 90, 'fire', 0.6 + hash(i, 3) * 0.6); Snd.play('boom'); S.shake(8); yield* S.wait(9); }
        S.flash(); Snd.play('bigboom'); S.shake(30); for (let i = 0; i < 5; i++) S.bits.boom(b.x + (i - 2) * 24, -46 - (i % 2) * 26, 'fire', 1.6); S.bits.sparks(b.x, -50, 26, '#FFE36B', 4); S.del(b);
        const m = S.add('mini', b.x, { act: 'shy', face: -1 }); for (let i = 0; i < 12; i++) S.bits.snack(b.x, -50, i, (hash(i, 4) - 0.5) * 6, -3 - hash(i, 5) * 3); yield* S.wait(60);
        const px = b.x - 88, paper = S.add('paper0', px, { y: -200, z: 6, shadow: 0 }); paper.fly = a => { a.y = Math.min(-58, a.y + 1.4); a.x = px + (a.y < -58 ? Math.sin(S.t * 0.06) * 18 * Math.min(1, (-58 - a.y) / 40) : 0); };
        S.emote(n, '...', 90); if (k !== n) S.emote(k, '?', 90); S.emote(m, '...', 90); yield* S.wait(96);
        yield* S.say(ME, '…어? 엄청 작다.', { eye: 'wow', mouth: 'o' });
        S.emote(m, '!'); yield* S.say('꼬마 대마왕', '보, 보지 마! 이건 다 커다란 척하려고 입은 거란 말이야!', { act: 'shy' });
        yield* S.say(ME, '이 종이는 뭐지? 받아쓰기… 0점?', { eye: 'wow' });
        const L = SOB[id], act = L[2] || 'cry'; S.set(m, 'cry'); S.shake(10); yield* S.say('꼬마 대마왕', '으아아앙! 맞아! 나 사실 알파벳도 다 못 외웠어!', { act: 'cry' });
        S.set(m, act); yield* S.say('꼬마 대마왕', L[0].replace('%d', o.falls), { act });
        S.emote(n, '...', 80); yield* S.say(ME, L[1], id === 'hb' || id === 'kd' ? { mouth: 'n' } : { eye: 'happy', mouth: 'open' });
        return { n, k, m, paper };
    }

    // ============================================================
    // 기본 엔딩: 누구를 탔나 × 풀었나, 피했나
    // ============================================================
    const ACTS = {
        // FOOD를 만들려다 FOOT
        *fb(S) {
            yield* scene(S, 'lawn', 330); const { C, K, H, M } = voices(S), X = fitX(S), c = S.add(heroId(S), X(-142)), m = S.add('mini', X(-98), { z: 2 }), k = S.add('kiwi', X(158), { face: -1 }), h = S.add('house', X(-182), { z: -1 }), T = tally(S), at = X(12);
            S.caption('화해 기념 간식 만들기', 120); yield* S.fade(0); S.set(c, 'sad'); yield* S.wait(40);
            yield* C('나는 여기까지 전부 두 발로 걸어왔다구… 배고파서 쓰러질 것 같아.', 'sad', 'wave'); S.set(m, 'happy'); yield* M('맡겨 줘! 이제 훔치지 않고 단어로 만들어 줄게. 음식은 F, O, O… 그리고… T!', 'happy');
            S.set(m, 'write'); S.set(c, 'stand'); let L = yield* line(S, 'FOOT', X(-52)); S.emote(k, 'cookie', 80); yield* C('음식이다! 뭐가 나올까? 피자? 떡볶이?', 'happy', 'big'); yield* cast(S, L, T, 'FOOT');
            // 졸개들이 먼저 눈치채고 도망간다
            yield* S.wait(20); for (const a of L) S.emote(a, '!', 50); yield* S.wait(26); leave(S, L); S.set(c, 'shock'); S.emote(c, '?', 50); yield* S.wait(24); const f = drop(S, 'foot', at, { img: foot, nat: -1, shadow: 54, z: 5 }); f.y = -330; yield* S.until(() => !f.air); S.shake(40); Snd.play('bigboom'); S.bits.dust(at - 40, 0, 12, -1); S.bits.dust(at + 40, 0, 12, 1); for (const a of [c, m, k, h]) { a.vy = -4; a.air = 1; }
            yield* S.wait(20); T.s = 'FOOT 발'; Snd.play('wrong'); all([c, m], 'stand'); for (const a of [c, m, k]) S.emote(a, '...', 90); yield* S.wait(90); yield* C('…발이잖아.', 'n', 'n'); yield* M('음식은 FOOD였구나. T가 아니라 D…', 'shy');
            // 고약한 냄새
            const stink = n => { for (let i = 0; i < n; i++) S.bits.add({ k: 'dust', hex: i & 1 ? '#B8CC4A' : '#90A83A', x: at + (hash(i, S.t) - 0.5) * 110, y: -10 - hash(i, S.t, 2) * 40, vx: (hash(i, S.t, 3) - 0.5) * 1.6, vy: -0.3 - hash(i, 4) * 0.4, life: 60, r: 3 + hash(i, 5) * 3 }); };
            f.fly = () => { if (S.t % 7 === 0) stink(2); }; S.go(k, X(118), 1.4); yield* S.until(() => k.to === undefined); yield* K('킁킁… 라루우욱!! (번역: 세상에서 처음으로 먹기 싫은 게 생겼어!!)', 'wow', 'big'); S.set(k, 'hurt', { once: 1 }); S.go(k, X(170), 3.4, 'run'); k.face = 1;
            yield* H('백과사전에 따르면, 저건 3년 동안 안 씻은 발이야.', 'wow'); S.set(c, 'talk'); yield* C('이상하다. 어디서 많이 맡아 본 냄새인데…', 'n', 'n'); k.face = -1; S.set(k, 'idle', { once: 0 }); yield* K('라룩. (번역: 네 운동화 냄새야.)', 'blink'); S.set(c, 'mad'); S.shake(16); yield* C('아, 아니거든!!', 'angry', 'big');
            // 제대로 된 FOOD
            S.set(c, 'stand'); yield* M('T는 들어가고, D 나와! 이번엔 진짜 음식!', 'happy'); f.fly = null; Snd.play('revert'); S.bits.sparks(at, -40, 24, '#FFFFFF', 4); S.del(f); T.s = ''; L = yield* line(S, 'FOOD', X(-52), { v: 6 }); yield* cast(S, L, T, 'FOOD 음식'); Snd.play('bloom'); S.party = 1; all([c, m, k, h], 'cheer'); bounce(S, L);
            for (let i = 0; i < 46; i++) { S.bits.snack((hash(i, 7) - 0.5) * S.W, -230, i, 0, 1.4 + hash(i, 6)); yield* S.wait(2); } yield* C('우와아! 걸어온 보람이 있다!', 'happy', 'big'); S.party = 0; all([c, m, k, h], 'stand');
            yield* C('그런데 신발에 구멍이 났어. 신발도 만들어 줄래?'); S.set(m, 'write'); yield* M('신발? 그건 확실히 알지! S, H, I, P!', 'happy'); T.s = 'SHIP 배'; Snd.play('ufo'); const sh = S.add('gone', X(-20), { img: tray, shadow: 90, z: -2, y: -900 }); sh.fly = a => { a.y += 5; }; S.set(c, 'shock'); for (const a of [c, k, h]) S.emote(a, '!', 80); yield* S.wait(40);
            yield* C('잠깐, 그건 배잖아아아아!!', 'wow', 'big'); T.s = ''; S.del(sh); leave(S, L); yield* chase(S, [m, c, k, h]);
        },
        // SLEEP을 만들려다 SHEEP
        *fd(S) {
            yield* scene(S, 'city', 300); const { C, K, H, M } = voices(S), X = fitX(S), c = S.add(heroId(S), X(-112), { act: 'sad' }), m = S.add('mini', X(-68), { z: 2 }), k = S.add('kiwi', X(-168), { z: -1 }), h = S.add('house', X(176), { face: -1, z: -1 }), T = tally(S);
            S.caption('그날 밤', 110); yield* S.fade(0); yield* S.wait(50); yield* C('하암… 하루 종일 뛰고, 넘고, 피했더니 다리가 후들후들해. 푹 자고 싶어…', 'sad', 'wave'); S.set(m, 'happy'); yield* M('잠? 내가 재워 줄게! SLEEP! S, L, E, E, P 모여라!', 'happy');
            S.set(m, 'idle'); const L = yield* line(S, 'S_EEP', X(-28)); S.emote(m, '?', 60); yield* M('어? L은 어디 갔어?'); yield* T_(S, 'S', '크림이가 휙 뛰어넘어 버려서, 아직 오는 중이래요!'); S.set(m, 'happy'); yield* M('할 수 없지. 그럼 H, 네가 대신 서!', 'happy'); yield* swap(S, L, 1, 'H', X(-28) + 38);
            yield* cast(S, L, T, 'SHEEP'); yield* C('드디어 폭신폭신한 침대가…', 'happy', 'smile'); leave(S, L); const one = drop(S, 'sheep', X(40), { img: sheep, nat: -1, shadow: 18 }); yield* S.until(() => !one.air); S.shake(10); Snd.play('land'); T.s = 'SHEEP 양'; S.set(c, 'stand'); S.emote(c, '...', 80); yield* S.wait(50);
            yield* S.say('양', '메에에~'); yield* C('…침대가 메에 하고 우는데?', 'wow', 'n'); yield* M('괜찮아! 양을 세면 잠이 온대! 자, 영어로 세어 봐!', 'happy');
            // 이번에는 양들이 크림이를 뛰어넘는다
            const N = ['ONE 하나', 'TWO 둘', 'THREE 셋', 'FOUR 넷', 'FIVE 다섯', 'SIX 여섯', 'SEVEN 일곱', 'EIGHT 여덟', 'NINE 아홉', 'TEN 열']; let n = 0; const over = (a, v) => { a.done = 0; S.go(a, -S.edge - 60, v, 'run'); a.face = -1; a.fly = q => { if (!q.done && q.x < c.x + 26 * v / 2.6 + 8) { q.done = 1; q.vy = -7.2; q.air = 1; Snd.play('jump'); T.s = N[n % 10]; n++; } if (q.to === undefined) S.del(q); }; };
            S.go(m, X(96), 2); S.go(k, X(136), 3, 'run'); yield* S.until(() => m.to === undefined && k.to === undefined); m.face = k.face = -1; over(one, 2.6); for (let i = 0; i < 3; i++) { yield* S.wait(44); over(S.add('sheep', S.edge + 20, { img: sheep, nat: -1, shadow: 18, z: 3 }), 2.8); } yield* S.wait(74);
            S.set(c, 'talk'); yield* C('잠깐, 왜 다들 나를 뛰어넘어?!', 'wow', 'big'); yield* H('하루 종일 도둑들을 뛰어넘은 벌이지. 계산해 보니 이제 352마리 남았어!', 'happy'); S.set(c, 'shock');
            for (let i = 0; i < 9; i++) { over(S.add('sheep', S.edge + 20, { img: sheep, nat: -1, shadow: 18, z: 3 }), 3.6); yield* S.wait(20); } yield* S.wait(96);
            // 결국 모두 잠든다
            yield* S.fade(1, 16); for (const a of S.actors.filter(a => a.k === 'sheep')) S.del(a); T.s = ''; c.img = dozing(S); c.tall = 66; h.img = sleepHouse; h.tall = 64; h.quiet = 1; m.x = X(-64); m.img = a => Mobs.mini('sleep', a.at / 12); k.x = X(112); k.face = -1; const Z = [X(-8), X(40)].map(x => { const a = S.add('sheep', x, { img: sheepZ, nat: -1, shadow: 18 }); a.tall = 34; return a; }); snooze(S, [c, m, h, ...Z]); S.caption('352마리 뒤', 120); yield* S.fade(0, 16); yield* S.wait(70);
            const l = S.add('mob:L', S.edge + 20, { mood: 'happy', z: 4 }); S.go(l, X(76), 3.4, 'run'); yield* S.until(() => l.to === undefined); l.face = -1; yield* T_(S, 'L', '헉헉… 저 왔어요! SLEEP 하실 거죠? …어? 벌써 다들 주무시네.'); T.s = 'SLEEP 잠자다'; S.emote(l, '...', 60); yield* S.wait(50); S.go(l, S.edge + 40, 1.6); yield* S.wait(50);
            yield* K('라룩. (번역: 다들 잘 자. 간식은 내가 잘 지킬게.)', 'happy'); S.emote(k, 'cookie', 90); S.set(k, 'attack'); for (let i = 0; i < 5; i++) { Snd.play('pick'); S.bits.snack(k.x - 30, -24, i * 3, -0.6 + i * 0.3, -2); yield* S.wait(16); } S.set(k, 'cheer'); yield* C('음냐… 메에에… 353마리…', 'blink', 'smile');
        },
        // 선물로 KIWI를 만들었더니
        *kb(S) {
            yield* scene(S, 'forest', 300); const { C, K, H, M } = voices(S), X = fitX(S), c = S.add(heroId(S), X(-104)), k = S.add('kiwi', X(-168), { z: -1 }), m = S.add('mini', X(-60), { z: 2 }), h = S.add('house', X(184), { face: -1, z: -1 }), T = tally(S);
            S.caption('태워 줘서 고마워, 키위야!', 130); yield* S.fade(0); yield* S.wait(50); yield* C('여기까지 태워 준 키위한테 선물을 주자! 키위가 제일 좋아할 걸로!'); S.set(m, 'happy'); yield* M('그럼 당연히 키위지! K, I, W, I!', 'happy'); S.set(m, 'write');
            const L = yield* line(S, 'KIWI', X(-14)); yield* cast(S, L, T, 'KIWI'); leave(S, L); yield* S.wait(20); const f = drop(S, 'fruit', X(20), { img: fruit, nat: -1, shadow: 17 }); yield* S.until(() => !f.air); Snd.play('land'); f.vy = -3; f.air = 1; T.s = 'KIWI 키위'; yield* S.wait(40);
            S.set(c, 'cheer'); yield* C('앗, 새콤달콤 과일 키위다!', 'happy', 'big'); S.set(c, 'stand'); S.emote(k, '?', 70); yield* K('라룩?! (번역: 저게… 내 이름이라고?)', 'wow', 'big'); yield* M('어? 이 키위가 아니야? 그럼 다시! K, I, W, I!', 'happy');
            S.set(m, 'write'); const L2 = yield* line(S, 'KIWI', X(56), { v: 6 }); yield* cast(S, L2, T, 'KIWI'); leave(S, L2); S.set(m, 'idle'); yield* S.wait(20); const b = drop(S, 'bird', X(90), { img: bird, nat: 1, shadow: 16, face: -1 }); yield* S.until(() => !b.air); Snd.play('land'); T.s = 'KIWI 키위새'; yield* S.wait(24);
            yield* S.say('키위새', '키윗! (번역: 누가 내 이름 불렀어?)'); S.emote(c, '!', 50); yield* H('뉴질랜드에 사는 키위새야. KIWI는 과일도 되고, 새도 되는 단어지!', 'happy'); S.set(c, 'talk'); yield* C('그렇구나! 키위야, 이리 와!', 'happy', 'big');
            // 셋이 한꺼번에 달려온다
            S.set(c, 'stand'); S.go(f, c.x + 14, 4.2, 'run'); S.go(b, c.x + 22, 4.6, 'run'); S.go(k, c.x - 10, 3.4, 'run'); yield* S.until(() => [f, b, k].every(a => a.to === undefined)); S.shake(30); Snd.play('boom'); S.bits.dust(c.x, 0, 14, 0); S.bits.sparks(c.x, -30, 14, '#FFFFFF', 3); S.set(c, 'hurt', { once: 1 }); c.vy = -5; c.air = 1; S.go(f, X(66), 5, 'run'); S.go(b, X(118), 5.6, 'run'); S.go(k, X(-168), 3, 'run'); for (const a of [f, b]) { a.vy = -5; a.air = 1; } yield* S.until(() => [f, b, k].every(a => a.to === undefined)); b.face = -1; k.face = 1; yield* S.wait(16);
            S.set(c, 'mad', { once: 0 }); yield* C('아니, 셋 다 말고!!', 'angry', 'big'); S.set(c, 'stand'); S.set(k, 'idle'); S.emote(k, '...', 100); yield* K('라룩… (번역: 과일도 진짜고, 새도 진짜면… 나만 가짜 키위인가…)', 'sad'); c.face = -1; S.emote(c, 'heart', 90); yield* C('무슨 소리야! 나한테는 네가 하나뿐인 진짜 키위야!', 'happy', 'open');
            S.set(k, 'cheer'); S.emote(k, 'heart', 80); yield* S.wait(60); S.go(k, X(6), 3.4, 'run'); k.z = 3; yield* S.until(() => k.to === undefined); S.set(k, 'attack', { once: 1 }); yield* S.wait(18); Snd.play('hit'); f.fly = a => { a.x += (k.x + 30 - a.x) * 0.3; a.y += (-22 - a.y) * 0.3; }; yield* S.wait(14); S.del(f); Snd.play('pick'); S.set(k, 'cheer', { once: 0 }); S.emote(b, '!', 80); S.set(c, 'shock'); c.face = 1; yield* S.wait(30);
            yield* K('라룩! (번역: 새콤해! 이제 키위는 두 마리!)', 'happy', 'big'); yield* S.say('키위새', '키이이윗!! (번역: 다음은 나야?!)'); S.go(b, S.edge + 40, 5, 'run'); yield* S.wait(50); S.set(c, 'talk'); yield* C('헷갈리니까 네 이름을 새로 지어 줄까? 음… 망고 어때?', 'happy', 'open'); T.s = 'MANGO 망고'; S.set(k, 'hurt', { once: 1 }); S.shake(20); yield* K('라루욱!! (번역: 그것도 과일이잖아!!)', 'angry', 'big'); T.s = ''; yield* chase(S, [c, k, m]);
        },
        // JUMP를 하려다 JUMBO
        *kd(S) {
            yield* scene(S, 'park', 300); const { C, K, H, M } = voices(S), X = fitX(S), c = S.add(heroId(S), X(-84)), m = S.add('mini', X(-46), { act: 'happy', z: 2 }), h = S.add('house', X(186), { face: -1, z: -1 }), T = tally(S); let k = S.add('kiwi', X(-152), { z: 0 });
            S.caption('제1회 우주 점프 대회', 130); yield* S.fade(0); yield* S.wait(50); yield* M('도둑들을 폴짝폴짝 다 피한 그 점프! 어디 한번 보여 줘! J, U, M, P!', 'happy'); S.set(k, 'cheer'); yield* K('라룩! (번역: 2단 점프는 내가 우주 최고지!)', 'happy', 'big'); S.set(k, 'idle'); S.set(m, 'write');
            const L = yield* line(S, 'JUM_', X(-8)); S.emote(m, '?', 60); yield* T_(S, 'M', 'P는 키위가 뛰어넘어서 아직 못 왔어요!'); yield* M('그럼 아무나 빨리 들어와!'); const s0 = X(-8); L.length = 3; yield* swap(S, L, 3, 'B', s0 + 114); yield* swap(S, L, 4, 'O', s0 + 152); yield* cast(S, L, T, 'JUMBO'); leave(S, L); yield* H('JUMBO? 그건 엄청나게 크다는 뜻인데…', 'wow');
            // 집보다 커진 키위
            S.shake(40); Snd.play('bloom'); S.bits.sparks(k.x, -20, 20, '#FFE36B', 4); yield* S.wait(20); S.flash(); S.del(k); const J = S.add('jumbo', X(-128), { img: jumbo, nat: 1, face: 1, shadow: 62, z: -1 }); T.s = 'JUMBO 엄청 큰'; Snd.play('bigboom'); S.go(c, X(-24), 2.4); S.go(m, X(20), 2.4); yield* S.until(() => m.to === undefined); c.face = m.face = -1; S.set(c, 'shock'); S.set(m, 'shy'); yield* C('키, 키위가 집보다 커졌어!!', 'wow', 'big'); yield* H('집으로서 자존심이 상하는군.', 'angry');
            S.shake(24); yield* K('라아아루우욱… (번역: 큰일이야. 배도 커져서 엄청 고파.)', 'sad', 'big'); const P = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => { const r = i < 4 ? 0 : i < 7 ? 1 : i < 9 ? 2 : 3, q = i - [0, 4, 7, 9][r]; return drop(S, 'snack:' + i % 8, X(74) + (q - (3 - r) / 2) * 17, { shadow: 0, base: -r * 13, z: 2 + r * 0.1, y: -250 - i * 26 }); }); yield* S.until(() => P.every(a => !a.air)); Snd.play('land');
            S.set(c, 'talk'); yield* C('그럼 이 간식 산에서 딱 한 입만 먹어! 딱! 한! 입!', 'happy', 'big'); yield* K('라룩. (번역: 응. 딱 한 입만.)', 'happy'); J.big = 'attack'; J.at = 0; yield* S.wait(12); Snd.play('hit'); P.forEach((a, i) => { const x0 = a.x, y0 = a.y; let n = -i; a.fly = q => { const u = Math.max(0, Math.min(1, ++n / 22)); q.x = x0 + (J.x + 66 - x0) * u; q.y = y0 + (-62 - y0) * u - Math.sin(u * Math.PI) * 46; if (u === 1) S.del(q); }; }); yield* S.wait(34); S.shake(20); Snd.play('burp'); J.big = 'idle'; for (const a of [c, m, h]) S.emote(a, '...', 90); yield* S.wait(80);
            S.set(c, 'mad'); yield* C('한 입이라며!! 산이 통째로 없어졌잖아!!', 'angry', 'big'); S.emote(J, '...', 60); yield* K('라룩. (번역: 한 입 맞는데.)', 'blink');
            // 늦게 온 P
            const R = yield* line(S, 'JUM', X(54), { gap: 32, v: 6 }), p = S.add('mob:P', S.edge + 20, { mood: 'happy', z: 2 }); S.go(p, X(54) + 96, 3, 'run'); S.emote(m, '!', 60); yield* S.until(() => p.to === undefined); p.face = -1; yield* T_(S, 'P', '헉헉, P 왔어요! JUMP 맞죠?'); S.set(m, 'shy'); yield* M('아, 안 돼! 지금 점프하면…', 'shy'); T.s = 'JUMP 점프'; Snd.play('magic');
            J.vy = -9; J.air = 1; Snd.play('jump2'); yield* S.until(() => !J.air); S.shake(50); Snd.play('bigboom'); S.flash(); S.bits.dust(J.x, 0, 16, 0); for (const a of [c, m, h, p, ...R]) { a.vy = -7 - hash(a.x, 1) * 2; a.air = 1; a.spun = 1; } S.set(c, 'shock'); yield* S.wait(14); J.vy = -12; J.air = 1; J.grav = 0.12; Snd.play('jump2'); yield* S.wait(70); S.del(J); yield* S.wait(40);
            all([c, m], 'stand'); c.face = 1; for (const a of [c, m, h]) S.emote(a, '...', 110); yield* S.wait(110); yield* C('…언제 내려와?', 'wow', 'n'); yield* H('계산해 보니, 저녁 먹을 때쯤!', 'happy'); S.caption('저녁 먹을 때쯤', 110); yield* S.wait(60); T.s = '';
            k = drop(S, 'kiwi', X(-84), { shadow: 26 }); S.emote(c, '!', 40); yield* S.until(() => !k.air); S.shake(16); Snd.play('land'); S.bits.dust(k.x, 0, 8, 0); S.set(k, 'cheer'); S.emote(k, 'cookie', 120); yield* K('라룩! 라루룩! (번역: 달에 갔다 왔어! 거기 간식 진짜 많아!)', 'happy', 'big'); S.set(c, 'cheer'); S.set(m, 'happy'); yield* C('좋아! 그럼 다음 모험은 달나라다!', 'happy', 'big');
        },
        // 크림이 선생님과 진짜 간식 도둑
        *hb(S, o, A) {
            const ME = me(S), { C, K, H, M } = voices(S); let { n, k } = A; const m = A.m;
            S.set(m, 'idle'); S.emote(m, 'sweat', 60); yield* M('드, 들켰다! 이럴 땐… 도망이다!'); S.del(A.paper); S.go(m, 200, 2.2); yield* S.wait(20);
            // 키위의 혀에 붙잡힌다
            S.go(k, 84, 5.4, 'run'); yield* S.until(() => k.to === undefined); S.set(k, 'attack', { once: 1 }); yield* S.wait(18); stay(m); Snd.play('hit'); S.set(m, 'shy'); S.emote(m, '!'); m.fly = a => { a.x += (k.x + 44 - a.x) * 0.2; }; yield* S.wait(24); S.set(k, 'cheer', { once: 0 }); m.fly = null; m.face = -1;
            yield* K('라룩! (번역: 잡았다! 맛은 별로다!)', 'happy', 'big'); yield* C('어딜 가! 넌 오늘부터 나랑 공부야. ABC부터 다시!', 'angry', 'big'); yield* S.wait(10);
            yield* lesson(S);
            // 간식 파티… 인 줄 알았는데
            yield* scene(S, 'village', 330); S.add('mat', 6, { z: -2, shadow: 0 }); const c = S.add(heroId(S), -56, { act: 'cheer' }), h = S.add('house', 104, { face: -1 }), mm = S.add('mini', 26, { act: 'happy', face: 1, z: 1 }); k = S.add('kiwi', -128, { act: 'cheer' });
            yield* S.fade(0); yield* C(`화이트하우스! 맡겨 둔 간식 ${o.snacks}개, 이제 꺼내 줘!`, 'happy', 'big'); S.set(c, 'stand'); S.set(k, 'idle'); S.set(mm, 'idle'); S.emote(h, 'sweat', 120); yield* S.wait(50); yield* H('그, 그게 말이지… 아주아주 안전한 창고에 넣어 뒀는데…', 'wow');
            S.set(h, 'cheer'); Snd.play('burp'); S.shake(22); h.face = -1; for (let i = 0; i < 16; i++) { S.bits.add({ k: 'dust', x: h.x - 18, y: -16, vx: -0.8 - hash(i, 1) * 1.6, vy: -0.3 - hash(i, 2) * 0.7, life: 40, r: 3 + hash(i, 3) * 3 }); yield* S.wait(2); }
            S.caption('꺼어어어억~', 80); yield* S.wait(40); S.set(h, 'idle'); S.set(c, 'shock'); S.emote(c, '!'); S.emote(k, '!'); S.emote(mm, '!'); yield* S.wait(50); yield* C('…설마 다 먹은 거야?', 'wow', 'o'); yield* H('배 속이 제일 안전하더라구. 소화까지 아주 안전하게 됐어!', 'happy');
            S.set(mm, 'shy'); yield* M('뭐야! 진짜 간식 도둑은 내가 아니라 저 집이었잖아!'); S.set(c, 'mad'); S.shake(40); Snd.play('bigboom'); yield* C('화! 이! 트! 하! 우! 스!!!', 'angry', 'big'); yield* chase(S, [h, c, k, mm, ...['A', 'B', 'C'].map(ch => S.add('mob:' + ch, S.edge + 40, { mood: 'happy' }))]);
        },
        // HOUSE를 만들려다 MOUSE
        *hd(S) {
            yield* scene(S, 'lawn', 420); const { C, K, H, M } = voices(S), X = fitX(S), c = S.add(heroId(S), X(-122)), m = S.add('mini', X(-78), { z: 2 }), k = S.add('kiwi', X(-178), { z: -1 }), h = S.add('house', X(172), { face: -1 }), T = tally(S);
            S.caption('화이트하우스에게 주는 선물', 130); yield* S.fade(0); yield* S.wait(50); yield* H('이번 모험에서 벽이 다 긁혔어. 새 집처럼 반짝반짝하게 만들어 줘!', 'sad'); S.set(m, 'happy'); yield* M('맡겨 줘! 집은 H, O, U, S, E!', 'happy'); S.set(m, 'write');
            const L = yield* line(S, '_OUSE', X(-42)); S.emote(m, '?', 60); yield* T_(S, 'O', 'H는 크림이가 뛰어넘어 버려서 아직 오는 중이에요!'); yield* M('음… 그럼 M! 둘이 비슷하게 생겼으니까 네가 대신 서!', 'happy'); yield* swap(S, L, 0, 'M', X(-42)); S.emote(c, '?', 60); yield* cast(S, L, T, 'MOUSE'); yield* C('잠깐만, MOUSE면…', 'wow', 'n'); leave(S, L);
            S.shake(24); Snd.play('revert'); S.bits.sparks(h.x, -40, 24, '#FFFFFF', 4); S.flash(); S.del(h); const r = S.add('mouse', X(70), { img: mouseHouse, nat: 1, face: -1, shadow: 15, z: 3 }); T.s = 'MOUSE 쥐'; r.vy = -4; r.air = 1; yield* S.until(() => !r.air); yield* S.wait(20); yield* H('찍찍! …어? 내 목소리가 왜 이래? 찍!', 'wow'); S.set(c, 'shock'); yield* C('화이트하우스가 쥐가 됐어!!', 'wow', 'big'); S.emote(k, 'cookie', 80); yield* K('라룩! (번역: 딱 한 입 크기다!)', 'happy'); yield* H('먹지 마! 찍!', 'angry');
            // 고양이 귀가 쫑긋거린다
            S.set(c, 'stand'); S.emote(c, '...', 80); yield* S.wait(60); c.shiver = 1; yield* C(S.shark ? '어…? 이상해. 저 찍찍 소리를 들으니까 숨겨 둔 고양이 귀가 쫑긋쫑긋…' : '어…? 이상해. 저 찍찍 소리를 들으니까 귀가 쫑긋쫑긋…', 'n', 'n'); S.set(m, 'shy'); yield* M('그, 그러고 보니… 크림이 너, 고양이 귀였지…?', 'shy'); c.shiver = 0; S.set(c, 'mad'); S.shake(12); yield* C('나도 모르게… 야아아옹!!', 'angry', 'big');
            S.emote(r, '!', 50); r.quiet = 1; const E = S.edge; S.go(m, X(-150), 2.4); for (const [to, v] of [[E, 4.4], [-E, 5], [X(-44), 5]]) { S.go(r, to, v, 'run'); S.go(c, to === X(-44) ? to - 46 : to + Math.sign(to) * 30, v - 0.2, 'run'); let i = 0; yield* S.until(() => { if (i++ % 26 === 0) S.jump(r, 3.4); return r.to === undefined && c.to === undefined; }); }
            r.face = c.face = 1; S.set(r, 'idle'); S.set(c, 'mad'); const R = yield* line(S, 'HOUSE', X(20), { v: 5 }), H1 = R[0]; yield* T_(S, 'H', '헉헉, H 왔어요! 친구들도 다시 불러왔어요! 이제 HOUSE 맞죠?'); hopAll(R); T.s = 'HOUSE 집'; Snd.play('magic'); S.go(c, r.x - 4, 2.4, 'run'); c.vy = -6; c.air = 1; Snd.play('jump'); yield* S.wait(34); S.flash(); S.del(r); const h2 = S.add('house', r.x, { face: -1, z: 4 }); S.shake(40); Snd.play('bigboom'); S.bits.dust(h2.x, 0, 16, 0); stay(c); c.air = 0; c.y = 0; c.hide = true; yield* S.wait(50);
            for (const a of [m, k, H1]) S.emote(a, '...', 90); yield* S.wait(70); yield* H('휴, 돌아왔다! 그런데 방금 누가 나를 쫓아오지 않았어?', 'n'); yield* C('야… 오… 옹…', 'sad', 'wave'); S.emote(h2, '?', 60); yield* H('어디서 고양이 소리가 나는데? 내 밑에서…?', 'wow'); yield* S.hop(h2, 5); c.hide = false; c.x = h2.x - 48; c.z = 5; S.set(c, 'sad'); Snd.play('pop'); S.bits.dust(c.x, 0, 8, -1); yield* C('나, 납작해졌어…', 'sad', 'wave');
            S.emote(h2, 'sweat', 80); yield* H('미안, 미안. 그런데 이상하네. 왜 이렇게 치즈가 먹고 싶지? …찍.', 'happy'); S.set(c, 'shock'); S.emote(c, '!', 60); yield* S.wait(20);
        },

        // ============================================================
        // 특별 엔딩: 플레이 기록으로 열린다
        // ============================================================
        // 변신한 채로 이겼을 때: 진짜 상어가 나타난다
        *shark(S) {
            yield* scene(S, 'beach', 300); const { C, K, H, M } = voices(S), X = fitX(S), c = S.add(heroId(S), X(-96), { act: 'cheer' }), m = S.add('mini', X(-50), { z: 2 }), k = S.add('kiwi', X(-168), { z: -1 }), h = S.add('house', X(186), { face: -1, z: -1 }), T = tally(S), Q = (t, love) => S.say('엄마 상어', t, { love });
            S.caption('변신 기념 바닷가 나들이', 130); yield* S.fade(0); yield* S.wait(50); yield* C('귀요미 크림이, 바닷가 도착! 어때, 진짜 상어 같지?', 'happy', 'big'); S.set(c, 'stand'); S.set(m, 'happy'); yield* M('나도! 나도 상어로 변신할래! S, H, A, R, K!', 'happy'); S.set(m, 'write');
            const L = yield* line(S, 'SHARK', X(-10)); yield* cast(S, L, T, 'SHARK'); S.set(m, 'idle'); yield* S.wait(30); S.emote(m, '?', 60); yield* M('…어? 나는 그대로인데?'); for (const a of L) S.emote(a, '!', 40); yield* S.wait(20); leave(S, L); S.shake(30); Snd.play('ufo'); yield* S.wait(30);
            const q = drop(S, 'mom', X(108), { img: mom(''), nat: -1, shadow: 40 }); yield* S.until(() => !q.air); S.shake(40); Snd.play('bigboom'); S.bits.dust(q.x, 0, 16, 0); T.s = 'SHARK 상어'; S.set(c, 'shock'); S.set(m, 'shy'); S.emote(c, '!', 60); S.emote(k, '!', 60); yield* S.wait(30); yield* C('지, 진짜 상어다아아!!', 'wow', 'big');
            yield* Q('킁킁… 이 냄새는… 막내야? 너 우리 막내 맞지?!'); S.emote(c, '...', 90); yield* S.wait(50); yield* C('네? 저, 저요?!', 'wow', 'o'); q.img = mom('love'); S.go(q, c.x + 34, 3.2, 'run'); S.go(m, X(60), 3); yield* S.until(() => q.to === undefined); m.face = -1; S.shake(16); Snd.play('hit'); S.emote(q, 'heart', 120); S.emote(c, 'sweat', 120);
            yield* Q('얼마나 찾았는데! 이렇게 조그맣게 말라서 어떡하니! 엄마가 밥 먹여 줄게!', 1); yield* C('저 사람이에요! 이거 옷이에요, 옷!', 'wow', 'big'); yield* Q('어머, 말도 배웠어?! 우리 막내, 천재 아니니!', 1); yield* H('백과사전에 따르면, 엄마 상어는 한번 안으면 사흘은 안 놓아줘.', 'happy'); yield* C('빨리 어떻게 좀 해 봐!!', 'wow', 'big');
            // K를 P로 바꾸면
            S.set(m, 'happy'); yield* M('글자 하나만 바꿔 볼까? K가 나가고, P가 들어오면…', 'happy'); const R = yield* line(S, 'SHARP', X(-10), { v: 7 }); q.z = 2; yield* cast(S, R, T, 'SHARP 뾰족한'); leave(S, R); S.bits.sparks(q.x, -50, 24, '#FFFFFF', 4); S.del(q); const p = S.add('pencil', X(-20), { img: pencil, nat: -1, shadow: 46, z: 3, y: -60 }); p.air = 1; yield* S.until(() => !p.air); S.shake(14); Snd.play('land'); S.go(c, X(-112), 2); yield* S.until(() => c.to === undefined); c.face = 1; S.set(c, 'stand');
            yield* M('우와, 상어가 뾰족한 연필이 됐어! 이걸로 받아쓰기 연습해야지!', 'happy'); S.set(c, 'cheer'); yield* C('휴, 살았다… 이제 집에 가자!', 'happy', 'open'); S.set(c, 'stand'); p.shiver = 1; Snd.play('pop'); yield* S.wait(30); p.shiver = 0; S.emote(c, '...', 60); yield* S.wait(40); yield* S.say('엄마 상어 연필', '막내야, 어디 가니? 숙제는 다 했고?'); S.set(c, 'shock'); S.set(m, 'shy'); S.shake(24); yield* C('아직도 엄마야아아아?!', 'wow', 'big'); T.s = ''; for (const a of [h, k]) S.go(a, S.edge + 40, 4, 'run'); yield* chase(S, [m, c, p]);
        },
        // 여러 번 넘어지고도 이겼을 때: TRY에 A가 끼어들면 쟁반이 떨어진다
        *again(S, o) {
            yield* scene(S, 'classroom', 320); const { C, K, H, M } = voices(S), X = fitX(S), c = S.add(heroId(S), X(-128)), m = S.add('mini', X(-66), { z: 2 }), k = S.add('kiwi', X(-184), { z: -1 }), T = tally(S); let L;
            S.caption('다시 도전하는 법', 120); yield* S.fade(0); yield* S.wait(40); S.set(m, 'happy'); yield* M('좋아, 나도 다시 해 볼래! 다시 도전하기는 TRY! T, R, Y!', 'happy'); S.set(m, 'idle'); L = yield* line(S, 'TR_Y', X(-6)); const a = S.add('mob:A', S.edge + 20, { mood: 'happy', z: 1.02 }); S.go(a, X(-6) + 76, 5, 'run'); yield* S.until(() => a.to === undefined); a.face = -1; L[2] = a; S.shake(8); Snd.play('pop'); yield* T_(S, 'A', '저도 끼워 주세요! 심심해요!');
            // 쟁반이 머리 위로
            const clang = function* (who, v = 6) { const h = who === m ? -46 : -64, p = S.add('tray', who.x, { img: tray, nat: -1, y: -230, base: h, z: 6, shadow: 0 }); p.air = 1; p.vy = v; yield* S.until(() => !p.air); Snd.play('hit'); S.shake(16); S.bits.sparks(who.x, h, 10, '#FFE36B', 3); if (who === m) S.set(m, 'shy'); else S.set(who, 'hurt', { once: 1 }); p.base = 0; p.vy = -3; p.air = 1; p.fly = q => { q.x += who.x < 0 ? 1.6 : -1.6; }; yield* S.until(() => !p.air, 60); p.fly = null; Snd.play('land'); yield* S.wait(8); S.del(p); };
            yield* cast(S, L, T, 'TRAY'); yield* clang(m); T.s = 'TRAY 쟁반'; S.emote(m, '...', 70); yield* S.wait(50); yield* C('…TRAY는 쟁반이잖아.', 'wow', 'n'); S.set(m, 'idle'); yield* M('다, 다시!'); for (let i = 2; i < 7; i++) { hopAll(L); T.s = `TRAY 쟁반 × ${i}`; yield* clang(m, 5 + i * 1.6); S.set(m, 'idle'); yield* S.wait(Math.max(4, 14 - i * 2)); }
            S.set(m, 'cry'); S.emote(m, 'sweat', 90); S.set(c, 'sad'); yield* C('벌써 여섯 번째야. 머리 괜찮아…? 그만할까?', 'sad', 'open'); S.set(m, 'idle'); yield* M(`아니! 너는 ${o.falls}번이나 넘어지고도 다시 일어났잖아. 나도 할 거야!`, 'happy'); S.emote(c, 'heart', 90); S.set(c, 'cheer'); yield* C('좋아! 될 때까지 같이 하자!', 'happy', 'big'); S.set(c, 'stand');
            yield* M('A! 너는 TRY 뒤에 서! 네 친구들도 데려오고!', 'happy'); const s0 = X(-66) + 34, gp = Math.min(35, Math.floor((S.edge - 26 - s0) / 7)); S.go(L[0], s0, 3); S.go(L[1], s0 + gp, 3); S.go(L[3], s0 + gp * 2, 3); S.go(a, S.edge + 40, 4, 'run'); yield* S.wait(20); T.s = ''; const G = yield* line(S, 'AGAIN', s0 + gp * 3 + 8, { gap: gp, v: 6 }); for (const q of [L[0], L[1], L[3]]) q.face = -1; const E = [L[0], L[1], L[3], ...G]; yield* S.wait(10); yield* cast(S, E, T, 'TRY AGAIN 다시 해 보기');
            S.set(m, 'shy'); yield* S.wait(50); S.emote(m, '?', 60); yield* M('…어? 쟁반이 안 떨어지네?', 'shy'); S.party = 1; S.set(m, 'happy'); S.set(c, 'cheer'); S.set(k, 'cheer'); bounce(S, E); Snd.play('clear'); yield* M('해냈다! 나 일곱 번 만에 해냈어!!', 'happy'); yield* C('거봐! 넘어져도 다시 하면 되는 거라니까!', 'happy', 'big'); S.party = 0; S.set(k, 'idle'); S.set(c, 'stand'); yield* clang(c, 8); S.emote(c, '...', 80); for (const q of [m, k]) S.emote(q, '!', 60); yield* S.wait(70);
            yield* T_(S, 'A', '앗, 하나 남은 거 깜빡했다!'); S.set(c, 'mad', { once: 0 }); S.shake(40); Snd.play('bigboom'); yield* C('누가 자꾸 쟁반을 떨어뜨려어어어!!', 'angry', 'big'); T.s = ''; for (const q of E) S.del(q); yield* chase(S, [S.add('mob:A', X(150), { mood: 'happy' }), m, c, k]);
        },
        // 틀렸던 단어를 많이 되찾았을 때: 오답 노트 졸업식
        *grad(S, o) {
            let c, m, k, h, P, T, V; const caps = L => { for (const [a, y, dx, z] of L) S.add('cap', a.x + dx, { img: () => cap(a.k === 'house' ? 1.6 : 1), nat: -1, shadow: 0, z: (z || a.z) + 0.05, y }).fly = q => { q.x = a.x + dx; q.y = a.y + y; }; };
            const X = fitX(S), W = o.words.length ? o.words : [['again', '다시']], set = function* (theme, cam) { yield* scene(S, theme, cam); V = voices(S); c = S.add(heroId(S), X(-118), { z: 1 }); m = S.add('mini', X(-76), { z: 2 }); k = S.add('kiwi', X(-176), { z: -1 }); h = S.add('house', X(128), { face: -1 }); P = [...new Set(W.map(w => w[0][0].toUpperCase()))].filter(q => AZ.includes(q)).slice(0, 3).map((ch, i) => S.add('mob:' + ch, X(-34 + i * 40), { z: 0, mood: 'happy' })); T = tally(S); caps([[c, S.shark ? -66 : -58, S.shark ? 0 : -3], [m, -45, 1], [h, -64, 0], ...P.map(p => [p, -46, 0])]); };
            yield* set('classroom', 320); S.caption('제1회 오답 노트 졸업식', 130); yield* S.fade(0); yield* S.wait(50); S.set(c, 'teach'); yield* V.C(`틀렸던 단어 ${o.grads}개가 모두 맞힌 단어가 됐어요! 지금부터 졸업식을 시작합니다!`, 'happy', 'big'); S.set(m, 'happy'); yield* V.M('졸업생, 앞으로!', 'happy');
            bounce(S, P); for (const w of W) { T.s = w[0] + ' ' + w[1]; Snd.play('right'); S.bits.sparks(0, -100, 10, '#FFE36B', 3); yield* S.wait(62); } T.s = ''; for (const p of P) p.fly = null; S.party = 1; Snd.play('clear'); yield* V.C('모두 졸업 축하해!', 'happy', 'big'); S.party = 0; S.set(c, 'stand'); yield* V.C('다음은 교장 선생님 말씀입니다!');
            S.set(h, 'cheer'); yield* V.H('에… 사랑하는 졸업생 여러분! 짧게, 아주 짧게 한마디만 하겠습니다.', 'happy'); S.set(h, 'idle'); S.set(c, 'cheer'); yield* V.M('와! 짧게 한대!', 'happy');
            // 끝나지 않는 축사
            yield* set('city', 300); S.caption('다섯 시간 뒤', 130); snooze(S, P.map(p => { p.tall = 60; return p; })); all([c, m], 'sad'); S.set(m, 'idle'); yield* S.fade(0); yield* S.wait(60); yield* V.H('…끝으로! 마지막으로 한마디만 더 하자면!', 'happy'); S.emote(c, '...', 90); S.emote(m, 'sweat', 90); yield* S.wait(40); yield* V.M('저 마지막으로, 아까부터 서른두 번째야…', 'cry');
            yield* set('snow', 300); S.caption('석 달 뒤', 130); c.tall = m.tall = 72; for (const p of P) p.tall = 60; snooze(S, [c, m, ...P]); const flake = []; for (const [a, y, r] of [[c, -72, 9], [m, -60, 8], [k, -34, 13], ...P.map(p => [p, -62, 8])]) flake.push(S.add('flake', a.x, { img: () => prop('flake' + r, () => { const s = new Sculpt(32, 16, 16, 12), F = ramp('#FFFFFF', { contrast: 0.6 }); s.ball(F, 0, -2, r, 4.4); s.ball(F, -3, -5, r * 0.5, 3.4); return s.bake(); }), nat: -1, shadow: 0, z: a.z + 0.1, y })); c.img = dozing(S); m.img = a => Mobs.mini('sleep', a.at / 12); yield* S.fade(0); yield* S.wait(70);
            yield* V.H('…진짜, 진짜, 진짜 마지막으로 한마디만 더!', 'happy'); S.emote(k, '...', 80); yield* V.K('라룩… (번역: 배고파서 의자를 다 먹었어…)', 'sad'); yield* V.H('이상으로 인사를 마치고… 이제 본 연설을 시작하겠습니다!', 'happy'); yield* S.wait(20); for (const f of flake) { S.bits.sparks(f.x, f.y, 6, '#FFFFFF', 2); S.del(f); } S.over = null; c.img = m.img = null; S.set(c, 'mad'); S.set(m, 'cry'); S.shake(50); Snd.play('bigboom'); for (const p of P) S.emote(p, '!', 80); yield* V.C('우리 졸업은 도대체 언제 해애애애애!!', 'angry', 'big');
        },
        // 알파벳 스물여섯 개를 다 모았을 때: 진엔딩으로 가는 문
        *az(S, o) {
            yield* scene(S, 'cloud', 300); yield* bakeAll(S); const { C, K, H, M } = voices(S), X = fitX(S), at = X(96), d = S.add('door', at, { img: () => door('', d0), nat: -1, shadow: 46, z: -2 }); let d0 = 'PULL';
            S.caption('알파벳 26개, 모두 모였다!', 150); yield* S.fade(0); yield* parade(S); const c = S.add(heroId(S), -S.edge), m = S.add('mini', -S.edge - 30, { z: 2 }), k = S.add('kiwi', -S.edge - 90, { z: -1 }), h = S.add('house', -S.edge - 170, { z: -1 }), T = tally(S); S.go(c, X(-6), 3, 'run'); S.go(m, X(-52), 3, 'run'); S.go(k, X(-104), 3, 'run'); S.go(h, X(-176), 3.2, 'run'); yield* S.until(() => h.to === undefined); S.set(m, 'happy');
            yield* M('이거야! 스물여섯 명이 다 모여야 나타나는 문! 저 너머에 진엔딩이 있대!', 'happy'); S.set(c, 'cheer'); yield* C('좋아, 내가 열게! 밀어! 영차!', 'happy', 'big');
            // 힘껏 민다
            const push = (a, x) => { S.go(a, x, 2.4); return () => a.to === undefined; }, shove = a => { a.mv = 'walk'; a.fly = q => { q.mv = 'walk'; q.dist += 1.5; }; }; const q1 = push(c, at - 54); yield* S.until(q1); shove(c); d.shiver = 1; for (let i = 0; i < 4; i++) { Snd.play('land'); S.shake(6); yield* S.wait(18); } d.shiver = 0; yield* C('끄으으응! 꿈쩍도 안 해! 다 같이 밀어!', 'angry', 'grit');
            const q2 = push(m, at - 78), q3 = push(k, at - 116); yield* S.until(() => q2() && q3()); shove(m); shove(k); d.shiver = 1; for (let i = 0; i < 4; i++) { Snd.play('land'); S.shake(8); yield* S.wait(16); } d.shiver = 0; yield* H('비켜 봐! 몸무게라면 내가 맡지!', 'angry'); for (const a of [c, m, k]) { a.fly = null; stay(a); a.vy = -5; a.air = 1; } S.go(h, at - 62, 6, 'run'); h.z = 4; yield* S.until(() => h.to === undefined); S.shake(50); Snd.play('bigboom'); S.bits.dust(at - 40, 0, 16, -1); S.go(h, X(-20), 3); h.face = 1; yield* S.wait(40);
            yield* S.fade(1, 16); c.x = X(-14); m.x = X(-58); k.x = X(-104); h.x = X(-172); for (const a of [c, m, k, h]) { stay(a); a.air = 0; a.y = 0; a.face = 1; } h.z = -1; all([c], 'sad'); S.set(m, 'cry'); S.set(k, 'hurt'); S.caption('세 시간 뒤', 120); yield* S.fade(0, 16); yield* S.wait(50); yield* C('헉헉… 어? 문에 글씨가 있어. P, U, L, L…?', 'sad', 'wave'); T.s = 'PULL'; yield* M('PULL? 어디서 배웠는데… 그거 당기라는 뜻 아니야?');
            T.s = 'PULL 당기다'; Snd.play('wrong'); S.set(c, 'stand'); S.set(m, 'idle'); S.set(k, 'idle'); for (const a of [c, m, k, h]) S.emote(a, '...', 130); yield* S.wait(130); yield* H('…나는 알고 있었어. 다들 운동하라고 말 안 한 거야.', 'n'); S.set(c, 'mad'); S.shake(20); yield* C('제일 세게 밀었으면서!!', 'angry', 'big'); S.set(c, 'stand');
            // 키위의 혀로 당긴다
            S.go(k, at - 62, 3, 'run'); k.z = 3; S.go(c, X(-60), 2); S.go(m, X(-98), 2); yield* S.until(() => k.to === undefined && m.to === undefined); c.face = m.face = 1; S.set(k, 'attack', { once: 1 }); yield* S.wait(20); Snd.play('hit'); S.go(k, at - 96, 1.4); k.face = 1; yield* S.wait(22); S.set(k, 'cheer', { once: 0 }); d.img = () => door('open', d0); d0 = o.missing.length ? 'LOCKED' : 'CLOSED'; S.flash(); Snd.play('bloom'); T.s = ''; for (let i = 0; i < 24; i++) { if (i % 6 === 0) S.bits.sparks(at, -50, 8, ['#FFE36B', '#FF9AC8', '#8CD8FF'][i / 6 % 3], 3); yield; } S.set(c, 'cheer'); S.set(m, 'happy'); yield* C('열렸다아아! …어? 문 뒤에 또 문이 있어.', 'wow', 'big'); all([c, m, k], 'stand');
            if (o.missing.length) { T.s = 'LOCKED 잠겼어요'; yield* M(`열쇠 구멍이 세 개인데… ${o.missing.join(', ')}! 이 열쇠가 모자라대!`, 'shy'); S.emote(k, 'cookie', 80); yield* K('라룩? (번역: 그냥 문을 먹으면 안 돼?)', 'happy'); S.set(c, 'cheer'); yield* C('안 돼! 다음에는 열쇠를 다 모아서, 꼭 같이 열자!', 'happy', 'big'); }
            else { T.s = 'CLOSED 문 닫음'; S.emote(m, '?', 60); yield* M('열쇠 세 개는 다 있는데… CLOSED? 오늘은 문 여는 날이 아니래.', 'shy'); S.emote(c, '...', 70); yield* S.wait(50); S.set(c, 'mad'); S.shake(30); yield* C('세 시간이나 밀었는데에에에!!', 'angry', 'big'); yield* K('라룩. (번역: 문은 의외로 맛있네.)', 'blink'); }
        },

        // ============================================================
        // 진엔딩: 알파벳 26개, 빈 오답 노트, 다른 엔딩 세 개를 모두 모았을 때
        // ============================================================
        *true(S, o) {
            // 1. 하늘에 쓰는 사과 편지
            yield* scene(S, 'village', 330); yield* bakeAll(S); const { C, K, H, M } = voices(S), X = fitX(S), c = S.add(heroId(S), X(-104)), m = S.add('mini', X(-44), { act: 'happy', z: 2 }), k = S.add('kiwi', X(-170), { z: -1 }), h = S.add('house', X(140), { face: -1, z: -1 }), T = tally(S, 5, 1), SKY = -84; let bar = 0; S.back = (g, ox, oy) => { if (bar) GFX.spr(g, cloudBar(bar), ox, oy + SKY); };
            S.caption('A부터 Z까지, 모두 모여라!', 140); yield* S.fade(0); yield* parade(S); yield* M('스물여섯 명이 다 모였으니, 이제 무슨 말이든 쓸 수 있어! 온 지구에 사과 편지를 쓸래!', 'happy'); S.set(c, 'cheer'); yield* C('좋은 생각이야! 구름 위에 크게 써 보자!', 'happy', 'big'); S.set(c, 'stand'); S.set(m, 'write'); yield* M('미안해요는… I, AM, C, U, R, R, Y!', 'write');
            bar = 300; const w = text => ([...text].reduce((a, ch) => a + (ch === ' ' ? 16 : 34), 0) - 34) / 2, bob = L => L.forEach((a, i) => { a.fly = q => { if (q.to === undefined) q.y = SKY + Math.round(Math.sin(S.t * 0.07 + i) * 1.4); }; }); const sky = function* (text) { const L = yield* line(S, text, -Math.round(w(text)), { gap: 34, y: SKY, v: 7 }); bob(L); return L; }; const L = yield* sky('I AM CURRY');
            Snd.play('magic'); yield* S.wait(30); S.flash(); T.s = 'I AM CURRY'; S.emote(h, '?', 70); yield* H('…꼬마야, 그건 "나는 카레입니다"라는 뜻인데?', 'wow'); T.s = 'CURRY 카레'; S.shake(20); Snd.play('ufo'); const P = [[c, -64], [m, -48], [h, -68]].map(([a, y], i) => { const p = drop(S, 'curry', a.x + 2, { img: curry, nat: -1, shadow: 0, base: y, z: 7 }); p.y = -260 - i * 40; return p; }); for (let i = 0; i < 40; i++) { const x = (hash(i, 3) - 0.5) * S.W; if (i % 4 === 0) { const p = drop(S, 'curry', x, { img: curry, nat: -1, shadow: 0, z: 4 }); p.sky = 1; Snd.play('land'); } yield* S.wait(3); } yield* S.until(() => P.every(p => !p.air));
            S.set(c, 'shock'); for (const a of [c, h]) S.emote(a, '...', 90); yield* S.wait(80); S.go(k, X(-128), 2); S.set(k, 'cheer'); yield* K('라룩! 라룩! (번역: 사과 받아 줄게! 한 그릇 더!)', 'happy', 'big'); S.set(c, 'mad'); yield* C('편지 다시 써!!', 'angry', 'big');
            for (const p of S.actors.filter(a => a.k === 'curry')) { S.bits.sparks(p.x, p.y - 6, 4, '#FFFFFF', 2); S.del(p); } Snd.play('revert'); S.set(c, 'stand'); S.set(k, 'idle'); S.go(k, X(-170), 2.4); S.set(m, 'write'); yield* M('C랑 U가 나가고, S랑 O가 들어오면…', 'write'); for (const [i, ch] of [[3, 'S'], [4, 'O']]) { const old = L[i], a = S.add('mob:' + ch, S.edge + 20, { mood: 'happy', y: SKY, base: SKY, shadow: 0, z: 1.02 }); old.fly = null; old.base = 0; old.air = 1; old.vy = -3; S.go(old, S.edge + 40, 4, 'run'); S.go(a, old.slot, 7, 'run'); L[i] = a; yield* S.until(() => a.to === undefined); a.face = -1; } bob(L); yield* S.until(() => k.to === undefined); k.face = 1; Snd.play('magic'); yield* S.wait(20); S.flash(); T.s = 'I AM SORRY 미안해요'; Snd.play('right'); S.set(c, 'cheer');
            yield* M('간식을 훔쳐서 정말 미안해요! …됐다! 하나도 안 틀렸어!', 'happy'); for (let i = 0; i < 36; i++) { if (i % 6 === 0) S.bits.sparks((hash(i, 2) - 0.5) * S.W, -40 - hash(i, 4) * 60, 8, '#FF9AC8', 2); yield; } T.s = ''; S.caption('온 지구가 사과를 받아 주었어요', 130); Snd.play('clear'); yield* S.wait(90);
            // 2. 믿을 수 없는 일
            for (const a of L) { a.fly = null; a.base = 0; a.air = 1; S.go(a, S.edge + 40, 5, 'run'); } bar = 0; T.s = ''; S.set(c, 'talk'); yield* C(`이제 간식만 돌려주면 돼! 화이트하우스, 맡겨 둔 간식 ${o.snacks}개는… 설마…`, 'n', 'n'); S.set(c, 'stand'); yield* H('왜 그런 눈으로 봐? 여기 있어. 하나도 안 빼고 전부!', 'happy'); S.set(h, 'cheer'); Snd.play('bloom'); for (let i = 0; i < 40; i++) { S.bits.snack(h.x - 18, -16, i, -1 - hash(i, 2) * 4, -2 - hash(i, 3) * 3); if (i % 2) yield; } S.set(h, 'idle');
            S.set(c, 'shock'); S.set(m, 'shy'); S.set(k, 'hurt', { once: 1 }); for (const a of [c, m, k]) S.emote(a, '!', 80); S.shake(30); Snd.play('bigboom'); yield* C('아, 안 먹었어?! 어디 아파?!', 'wow', 'big'); yield* K('라루욱?! (번역: 집에 불났어?! 열나?!)', 'wow', 'big'); yield* H('나도 참을 줄 안다구! …사실 딱 한 개만 핥아 봤어.', 'angry'); S.set(k, 'idle', { once: 0 });
            // 3. 이별, 그리고 END 앞에 서는 세 글자
            yield* scene(S, 'park', 300); const N = 'moon', c2 = S.add(heroId(S), X(-88)), m2 = S.add('mini', X(-36), { z: 2, face: -1 }), k2 = S.add('kiwi', X(-160), { z: -1 }), h2 = S.add('house', X(156), { face: -1, z: -1 }), u = S.add('ufo', X(70), { empty: 1, y: -250, shadow: 0, z: -1 }); u.fly = a => { a.y += (-96 + Math.sin(S.t * 0.06) * 3 - a.y) * 0.03; }; const B = tally(S, 5, 1); S.back = (g, ox, oy) => { if (bar) GFX.spr(g, cloudBar(bar), ox, oy + SKY); };
            S.caption('집으로 돌아갈 시간', 130); yield* S.fade(0); Snd.play('ufo'); yield* S.wait(80); S.set(m2, 'cry'); yield* M('이제 다 끝났네… 더 놀고 싶은데…', 'cry'); u.fly = a => { a.x += 1.6; a.y -= 1; }; bar = 240; const E = yield* sky('THE END'); B.s = 'THE END 끝'; Snd.play('over'); S.set(c2, 'sad'); for (const a of [c2, k2, h2]) S.emote(a, '...', 90); yield* S.wait(90);
            S.set(c2, 'talk'); yield* C('…잠깐! 아직 끝이 아니야! THE는 들어가고, FRI 나와 봐!', 'happy', 'big'); for (const a of E.slice(0, 3)) { a.fly = null; a.base = 0; a.air = 1; S.go(a, -S.edge - 40, 4, 'run'); } B.s = 'END 끝'; yield* S.wait(40); const F = [...'FRI'].map((ch, i) => { const a = S.add('mob:' + ch, -S.edge - 20 - (2 - i) * 34, { mood: 'happy', y: SKY, base: SKY, shadow: 0, z: 1 + i * 0.01 }); S.go(a, -85 + i * 34, 4, 'run'); return a; }), D = E.slice(3); D.forEach((a, i) => S.go(a, 17 + i * 34, 2)); yield* S.until(() => [...F, ...D].every(a => a.to === undefined)); const R = [...F, ...D]; for (const a of R) a.face = -1; bob(R); yield* S.wait(24);
            Snd.play('magic'); S.flash(); B.s = 'FRIEND 친구'; for (const a of R) S.bits.sparks(a.x, a.y - 30, 6, '#FFE36B', 2); S.set(m2, 'idle'); S.emote(m2, '!', 60); yield* S.wait(50); yield* M('F, R, I, E, N, D… 프렌드? 친구!!', 'happy'); S.set(c2, 'cheer'); S.emote(m2, 'heart', 120); yield* C('맞아! 끝(END) 앞에 세 글자만 더 서면, 친구가 되는 거야!', 'happy', 'big');
            S.party = 1; Snd.play('clear'); all([c2, m2, k2, h2], 'cheer'); yield* S.wait(60); yield* H('감동적이야… 흑, 굴뚝에서 눈물이 나.', 'sad'); yield* M('내일 또 올게! 이번엔 훔치러 말고, 공부하러!', 'happy'); yield* K('라룩. (번역: 카레도 가져와.)', 'happy'); S.party = 0;
            yield* S.fade(1, 16); bar = 0; B.s = ''; S.del(c2); S.del(k2); const q = S.add(heroId(S) + '+kiwi', X(-158), { act: 'cheer' }), gp = Math.min(35, Math.floor((X(158) - 50 - X(-70)) / 5)); m2.x = X(-104); m2.face = 1; h2.x = X(162); R.forEach((a, i) => { a.fly = null; a.base = 0; a.y = 0; a.air = 0; a.shadow = 15; a.x = X(-104) + 36 + i * gp; });
            S.caption('다 같이 기념사진! 하나, 둘…', 90); yield* S.fade(0, 16); all([m2, h2], 'cheer'); yield* S.wait(70); S.flash(); Snd.play('pop'); bounce(S, R, 40); q.act = 'cheer'; S.party = 1; yield* S.wait(16);
        }
    };

    // ---------- 함께 쓰는 장면 ----------
    // 스물여섯 글자를 어두운 동안 조금씩 구워 둔다
    function* bakeAll(S) { let t = performance.now(); for (const ch of AZ) for (let i = 0; i < 8; i++) { Mobs.letter(ch, i, 'happy'); if (performance.now() - t > 10) { yield; t = performance.now(); } } }
    // A부터 Z까지 줄지어 지나간다
    function* parade(S) { const L = [...AZ].map((ch, i) => { const a = S.add('mob:' + ch, S.edge + 20 + i * 38, { mood: 'happy', z: 3 }); S.go(a, -S.edge - 30, 5.4, 'run'); return a; }); L.forEach((a, i) => { a.fly = q => { if (q.to !== undefined && !q.air && (S.t + i * 7) % 60 === 0) { q.vy = -2.6; q.air = 1; } }; }); yield* S.until(() => L.every(a => a.to === undefined), 700); for (const a of L) S.del(a); }
    // 크림이 선생님
    function* lesson(S) {
        yield* scene(S, 'classroom', 320); const { C, K, M } = voices(S), board = { s: 'ABC' }; S.back = (g, ox, oy) => { for (let i = 0; i < board.s.length; i++) GFX.spr(g, chalk(board.s[i]), ox - 40 + i * 40, oy - 104); };
        const T = S.add(heroId(S), -78, { act: 'teach' }), P = ['A', 'B', 'C'].map((ch, i) => S.add('mob:' + ch, S.W * 0.5 - 122 + i * 40, { z: -1, mood: 'happy' })), d = S.add('mini', 20, { act: 'write', face: -1, z: 1 }), k = S.add('kiwi', -150, { z: 0 }); S.add('desk', 4, { z: 2, shadow: 0 });
        S.caption('그리고 세 시간 뒤…', 150); yield* S.fade(0); yield* S.wait(80); yield* C('자, 큰 소리로 따라 해 봐! 에이, 비, 씨!'); yield* M('에이… 비… 씨! 수박씨!'); S.set(T, 'mad'); S.shake(12); S.emote(P[2], '!'); yield* C('수박은 빼고!!', 'angry', 'big'); S.set(T, 'teach'); S.emote(k, '...', 70); yield* K('라룩. (번역: 나도 그건 알겠다.)', 'blink');
        yield* S.fade(1, 16); board.s = ''; yield* S.wait(16); S.caption('그날 저녁, 두 번째 받아쓰기', 130); yield* S.fade(0, 16); yield* S.wait(40); const p = S.add('paper1', 0, { y: -200, z: 6, shadow: 0 }); p.fly = a => { a.y += (-96 - a.y) * 0.08; }; yield* S.wait(50); S.set(d, 'happy'); S.party = 1; Snd.play('clear'); bounce(S, P);
        yield* M('배, 백 점이다! 나 태어나서 백 점 처음 받아 봐!', 'happy'); S.set(T, 'cheer'); yield* C('해냈구나! 그럼 다 같이 간식 파티 하러 가자!', 'happy', 'big'); S.party = 0;
    }
    // 덤: 한 문제도 틀리지 않았을 때 만점 케이크
    function* perfect(S) {
        yield* scene(S, 'cloud', 300); const { C, H } = voices(S), h = S.add('house', 122, { face: -1 }), c = S.add(heroId(S), -78, { act: 'stand' }), k = S.add('kiwi', -140, {}), m = S.add('mini', -40, { act: 'idle', z: 1 }); S.caption('한 문제도 안 틀린 크림이에게', 130); yield* S.fade(0); yield* S.wait(40);
        S.emote(h, 'sweat'); yield* H('자, 잠깐! 이것만은 정말 안 먹고 남겨 뒀어!', 'wow');
        S.set(h, 'cheer'); const cake = S.add('cake', 78, { y: -10, z: 3, shadow: 0 }); cake.air = 1; cake.vy = -5; cake.fly = a => { if (a.air) a.x += (30 - a.x) * 0.05; }; Snd.play('pop'); yield* S.until(() => !cake.air); cake.x = Math.round(cake.x); S.shake(14); Snd.play('land'); S.bits.dust(cake.x, 0, 10, 0.2); S.set(h, 'idle');
        S.set(c, 'shock'); S.emote(c, 'heart', 80); yield* S.wait(40); yield* H('한 문제도 안 틀린 크림이를 위한 만점 케이크! 이걸 지키느라 얼마나 배고팠는지 알아?', 'happy');
        S.party = 1; all([c, k, m, h], 'cheer'); Snd.play('clear'); yield* C('화이트하우스, 최고야!', 'happy', 'big');
        S.banner('PERFECT!', info('cake')[3], { low: 1, y: 30 }); Snd.play('clear'); yield* S.wait(80); S.hold = true; yield* S.until(() => !S.hold, 600); yield* S.fade(1); S.party = 0;
    }

    // o: { id, snacks, perfect, ride, falls, grads, words: [[영어, 뜻]], missing: [모자란 열쇠] }
    function* play(S, o) {
        if (o.id === 'cake') return yield* perfect(S);                   // 앨범에서 만점 케이크만 다시 볼 때
        if (o.perfect) S.more = () => perfect(S);                       // 엔딩을 건너뛰어도 만점 케이크는 보여 준다
        const A = yield* opening(S, o.id, o); yield* S.wait(6); yield* ACTS[o.id](S, o, A); yield* fin(S, o.id); S.more = null; if (o.perfect) yield* perfect(S);
    }
    // 앨범: 사진에 붙일 이름과 조건, 그리고 다시 볼 때 쓸 그때의 기록. 기록이 없으면(앨범이 생기기 전에 본 엔딩) 그 엔딩에 어울리게 채운다
    const cards = seen => LIST.map(([id, how, name]) => ({ id, how, name, got: seen.includes(id), gold: id === 'true' }));
    const replay = (id, kept) => ({ snacks: 100, ride: { k: 'kiwi', f: '' }[id.length === 2 ? id[0] : ''] ?? 'house', shark: id === 'shark', falls: FALLS, grads: GRADS, words: [], missing: [], ...kept, id, perfect: false });
    return { LIST, AZ, info, label, keys, missing, pick, play, cards, replay };
})();
Scenes.ending = Endings.play;
