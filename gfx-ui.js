// ============================================================
// gfx-ui.js - 화면 요소: 패널, 버튼, 상태바, 문제창, 대화창, 로고
//  전부 저해상도 화면(Display)에 직접 그리므로 도트 크기가 게임과 똑같다.
// ============================================================
'use strict';

const UI = (() => {
    const { ramp, rampAt, css, clamp, makeCanvas, hash } = GFX;
    const INK = '#120C22';
    const STYLES = {
        navy: { top: '#322C68', bot: '#1B1640', edge: '#FFC83A', hi: '#FFF0A8', lo: '#B4680E' },
        steel: { top: '#3E4668', bot: '#23283E', edge: '#8E9CC4', hi: '#D6E0F8', lo: '#525E86' },
        red: { top: '#E8485A', bot: '#A8213C', edge: '#FFC0B0', hi: '#FFF0E4', lo: '#7A1430' },
        green: { top: '#5AC24E', bot: '#23803E', edge: '#D2FF9A', hi: '#F6FFDC', lo: '#145A34' },
        poison: { top: '#2C5A2E', bot: '#143020', edge: '#9BF04A', hi: '#E6FFB0', lo: '#3E8A2A' },
        fire: { top: '#7A2030', bot: '#3E0F24', edge: '#FF9A3A', hi: '#FFE2A0', lo: '#B83A1A' },
        pink: { top: '#FF8FC0', bot: '#D24A8E', edge: '#FFE0EE', hi: '#FFFFFF', lo: '#9A2E6A' },
        blue: { top: '#4C9AF0', bot: '#2456B8', edge: '#CBE8FF', hi: '#FFFFFF', lo: '#173A80' },
        gold: { top: '#FFD95A', bot: '#EE9420', edge: '#FFF6C8', hi: '#FFFFFF', lo: '#A8560C' },
        violet: { top: '#9A6AF0', bot: '#5A34B0', edge: '#E4D2FF', hi: '#FFFFFF', lo: '#36207A' },
        paper: { top: '#FFFDF4', bot: '#F2E6CC', edge: '#C99A5A', hi: '#FFFFFF', lo: '#8A5A2C' }
    };
    const panels = new Map();

    // 모서리를 깎은 도트 패널 (세로 디더 그라데이션 + 이중 테두리 + 그림자)
    function panelCanvas(w, h, style, o) {
        const key = [w, h, style, o.flat ? 1 : 0].join();
        const hit = panels.get(key);
        if (hit) return hit;
        const S = STYLES[style], [c, g] = makeCanvas(w + 2, h + 3);
        const cut = [3, 2, 1, 1].slice(0, h < 16 ? 2 : 4);
        const inset = (y, n) => { const d = Math.min(y, h - 1 - y); return d < cut.length ? Math.max(0, cut[d] - n) : 0; };
        const fill = (n, col) => { g.fillStyle = col; for (let y = n; y < h - n; y++) { const q = n + inset(y - 0, n); g.fillRect(q, y, w - q * 2, 1); } };
        g.globalAlpha = 0.35; g.translate(1, 3); fill(0, '#000'); g.translate(-1, -3); g.globalAlpha = 1;
        fill(0, INK); fill(1, S.edge);
        // 테두리 명암
        g.fillStyle = S.hi; g.fillRect(4, 1, w - 8, 1); g.fillRect(1, 4, 1, h - 8);
        g.fillStyle = S.lo; g.fillRect(4, h - 2, w - 8, 1); g.fillRect(w - 2, 4, 1, h - 8);
        fill(2, INK);
        const body = GFX.gradCanvas(w, h, [[0, S.top], [1, S.bot]], { steps: 7 });
        for (let y = 3; y < h - 3; y++) { const q = 3 + inset(y, 3); g.drawImage(body, q, y, w - q * 2, 1, q, y, w - q * 2, 1); }
        if (!o.flat && h > 26) {
            g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(5, 4, w - 10, 1);
            for (const [x, y] of [[5, 5], [w - 7, 5], [5, h - 7], [w - 7, h - 7]]) { g.fillStyle = S.lo; g.fillRect(x, y, 2, 2); g.fillStyle = S.hi; g.fillRect(x, y, 1, 1); }
        }
        if (panels.size > 160) panels.clear();
        panels.set(key, c);
        return c;
    }
    function panel(g, x, y, w, h, style = 'navy', o = {}) {
        x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
        if (o.alpha !== undefined) { g.save(); g.globalAlpha *= o.alpha; g.drawImage(panelCanvas(w, h, style, o), x, y); g.restore(); }
        else g.drawImage(panelCanvas(w, h, style, o), x, y);
    }

    // 중간 크기 제목: 획이 뭉개지지 않게 글자를 정확히 2배로만 키우고 두꺼운 외곽선과 옆면을 두른다
    const PALS = { '#FF9AC8': ['#FFFFFF', '#FFE8F4', '#FFB4DA', '#FF82BE', '#E0559E'], '#6AB8FF': Txt.ICE, '#8AD0FF': Txt.ICE, '#7AE04A': Txt.POISON, '#FF6A4A': Txt.FIRE, '#FF7A6A': Txt.FIRE };
    function smallLogo(str, o) {
        const m = Txt.make(str, { font: 'L', scale: 2, color: PALS[o.hex] || Txt.GOLD }), w = m.c.width + 10, h = m.c.height + 13, [c, g] = makeCanvas(w, h), sil = hex => { const [q, k] = makeCanvas(m.c.width, m.c.height); k.drawImage(m.c, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = hex; k.fillRect(0, 0, q.width, q.height); return q; };
        const ring = (q, r, dy) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + 1) g.drawImage(q, 5 + x, 5 + y + dy); }, ink = sil('#1A0E26'), side = sil(o.side || '#8A1E3A');
        for (let k = 0; k < 4; k++) ring(ink, 4, k); for (let k = 4; k > 0; k--) ring(side, 2, k); ring(ink, 2, 0); g.drawImage(m.c, 5, 5);
        c.ox = w >> 1; c.oy = h >> 1; return c;
    }

    // ---------- 큰 로고 글자 ----------
    // 글자를 EPX 방식으로 키워 계단을 다듬고, 금속 명암과 두꺼운 외곽선, 옆면을 입힌다
    const logos = new Map();
    function logo(str, o = {}) {
        const key = [str, o.font, o.up, o.hex].join('|');
        if (logos.has(key)) return logos.get(key);
        if (o.up === 1) { const c = smallLogo(str, o); logos.set(key, c); return c; }
        const font = o.font || 'l', up = o.up || 2;
        const base = Txt.make(str, { font, color: '#fff' });
        let w = base.c.width, h = base.c.height;
        const d = base.c.getContext('2d').getImageData(0, 0, w, h).data;
        let m = new Uint8Array(w * h);
        for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 100 ? 1 : 0;
        for (let k = 0; k < up; k++) {
            const n = new Uint8Array(w * 2 * h * 2), at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : m[y * w + x];
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                const p = at(x, y), a = at(x, y - 1), b = at(x + 1, y), c = at(x - 1, y), e = at(x, y + 1);
                let q = [p, p, p, p];
                if (c === a && c !== e && a !== b) q[0] = a;
                if (a === b && a !== c && b !== e) q[1] = b;
                if (e === c && e !== b && c !== a) q[2] = c;
                if (b === e && b !== a && e !== c) q[3] = e;
                const W = w * 2; n[y * 2 * W + x * 2] = q[0]; n[y * 2 * W + x * 2 + 1] = q[1]; n[(y * 2 + 1) * W + x * 2] = q[2]; n[(y * 2 + 1) * W + x * 2 + 1] = q[3];
            }
            m = n; w *= 2; h *= 2;
        }
        // 굵게
        const grow = (src, r) => { const n = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0; for (let j = -r; j <= r && !v; j++) for (let i = -r; i <= r && !v; i++) { if (i * i + j * j > r * r + 1) continue; const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h && src[Y * w + X]) v = 1; } n[y * w + x] = v; } return n; };
        const pad = 7, W = w + pad * 2, H = h + pad * 2 + 5;
        const P = new Uint8Array(W * H); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) P[(y + pad) * W + x + pad] = m[y * w + x];
        w = W; h = H; m = o.bold === false ? P : grow(P, 1);
        const rim = grow(m, 2), out = grow(m, 4);
        const [c, g] = makeCanvas(W, H), im = g.createImageData(W, H);
        const R = ramp(o.hex || '#FFB62A', { contrast: 1.25 }), DK = ramp(o.side || '#8A1E3A'), RIM = ramp(o.rim || '#FFF3D0');
        const put = (x, y, rgb) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const k = (y * W + x) * 4; im.data[k] = rgb[0]; im.data[k + 1] = rgb[1]; im.data[k + 2] = rgb[2]; im.data[k + 3] = 255; };
        const ink = GFX.hexToRgb('#1A0E26');
        let y0 = H, y1 = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m[y * W + x]) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (out[y * W + x]) for (let k = 0; k <= 4; k++) put(x, y + k, ink);
        for (let k = 3; k >= 1; k--) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rim[y * W + x]) put(x, y + k, DK[k > 2 ? 2 : 4 - (k === 2 ? 1 : 0)]);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (rim[y * W + x]) put(x, y, RIM[y > (y0 + y1) / 2 ? 3 : 5]);
        const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x];
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (on(x, y)) {
            const t = (y - y0) / Math.max(1, y1 - y0);
            // 위: 밝은 금속, 가운데: 어두운 수평선, 아래: 다시 밝아짐
            let l = t < 0.46 ? 6 - t * 4.6 : 2.2 + (t - 0.46) * 4.4;
            l += (GFX.bayer(x, y) - 0.5) * 0.9;
            if (!on(x - 1, y) || !on(x, y - 1)) l += 1.7;
            if (!on(x + 1, y) || !on(x, y + 1)) l -= 1.6;
            put(x, y, R[clamp(Math.round(l), 0, 6)]);
        }
        g.putImageData(im, 0, 0);
        c.ox = Math.round(W / 2); c.oy = Math.round(H / 2);
        logos.set(key, c);
        return c;
    }

    // ---------- 입력 영역 ----------
    let hits = [], next = [];
    const flip = () => { hits = next; next = []; };
    const hit = (id, x, y, w, h, fn, o = {}) => next.push({ id, x, y, w, h, fn, ...o });
    const pick = (x, y) => { for (let i = hits.length - 1; i >= 0; i--) { const q = hits[i]; if (x >= q.x && y >= q.y && x < q.x + q.w && y < q.y + q.h) return q; } return null; };
    let hoverX = -99, hoverY = -99;
    const hover = (x, y) => { hoverX = x; hoverY = y; };
    const over = (x, y, w, h) => hoverX >= x && hoverY >= y && hoverX < x + w && hoverY < y + h;

    // o.font: b(기본) | L, o.lines: 두 줄 글씨, o.icon(g, x, y)
    let press = null;
    const pressed = id => { press = id; };
    function button(g, id, label, x, y, w, h, style, fn, o = {}) {
        x = Math.round(x); y = Math.round(y);
        const on = over(x, y, w, h), dy = press === id ? 1 : 0, f = o.font || 'b', fh = f === 'L' ? 16 : 12, rows = String(label).split('\n');
        panel(g, x, y + dy, w, h, style, { flat: 1 });
        if (on && !o.off) { g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(x + 3, y + 3 + dy, w - 6, h - 6); }
        const th = rows.length * (fh + 3) - 3, iw = o.icon ? 16 : 0;
        rows.forEach((s, i) => Txt.draw(g, s, x + w / 2 + iw / 2, y + Math.round((h - th) / 2) + i * (fh + 3) + dy, { font: f, align: 'center', color: o.color || '#FFFFFF', line: o.line || STYLES[style].lo }));
        if (o.icon) o.icon(g, Math.round(x + w / 2 - Txt.width(rows[0], f) / 2 - 6), y + Math.round(h / 2) + dy);
        const p = o.pad === undefined ? 4 : o.pad; if (fn) hit(id, x - p, y - p, w + p * 2, h + p * 2, fn);
    }

    // ---------- 만난 친구 골라 타기 ----------
    // 상태창 바로 아래 왼쪽: 점프하는 엄지에서 멀고, 달리는 길을 가리지 않는 자리
    const CHIP_W = 32, CHIP_H = 29;
    function chips(g, list, cur, wait, t, tip, on, shark) {
        list.forEach((id, i) => {
            const x = 5 + i * (CHIP_W + 4), y = BAR + 4, sel = id === cur, dy = press === 'ride-' + id ? 1 : 0, c = !id && shark ? Shark.badge() : Heroes.badge(id || 'cream');
            panel(g, x, y + dy, CHIP_W, CHIP_H, sel ? 'gold' : 'blue', { flat: 1 });
            g.save(); g.beginPath(); g.rect(x + 2, y + 2 + dy, CHIP_W - 4, CHIP_H - 4); g.clip(); g.drawImage(c, x + Math.round((CHIP_W - c.width) / 2), y + CHIP_H - 2 - c.height + dy); g.restore();
            if ((id === wait || (tip && !sel)) && Math.floor(t / 9) % 2) { g.fillStyle = '#FFFFFF'; g.fillRect(x + 2, y, CHIP_W - 4, 1); g.fillRect(x + 2, y + CHIP_H - 1, CHIP_W - 4, 1); g.fillRect(x, y + 2, 1, CHIP_H - 4); g.fillRect(x + CHIP_W - 1, y + 2, 1, CHIP_H - 4); }
            if (on) hit('ride-' + id, x - 2, y - 3, CHIP_W + 4, CHIP_H + 7, () => on(id));
        });
        // 처음 몇 번만: 버튼 옆에 말풍선으로 알려 준다
        if (tip) {
            const s = '얼굴을 누르면 바꿔 타요!', x = 5 + list.length * (CHIP_W + 4) + 8 + (Math.floor(t / 16) % 2), y = BAR + 8, w = Txt.width(s, 'r') + 14;
            panel(g, x, y, w, 21, 'navy', { flat: 1 }); for (let i = 0; i < 5; i++) { g.fillStyle = '#FFC83A'; g.fillRect(x - 5 + i, y + 10 - i, 1, i * 2 + 1); }
            Txt.draw(g, s, x + 7, y + 5, { font: 'r', color: '#FFFFFF', line: INK });
        }
    }

    // ---------- 작은 그림들 ----------
    function star(g, x, y, r, col) {
        g.fillStyle = col; x = Math.round(x); y = Math.round(y);
        g.fillRect(x, y - r, 1, r * 2 + 1); g.fillRect(x - r, y, r * 2 + 1, 1);
        if (r > 2) { g.fillRect(x - 1, y - 1, 3, 3); g.fillStyle = '#FFFFFF'; g.fillRect(x, y, 1, 1); }
    }
    function gauge(g, x, y, w, h, val, max, t, o = {}) {
        const p = val / max, col = p > 0.6 ? '#4ADE5A' : p > 0.3 ? '#FFC93A' : '#FF4A4A', R = ramp(o.hex || col);
        g.fillStyle = INK; g.fillRect(x - 2, y - 2, w + 4, h + 4); g.fillStyle = o.edge || '#5A5488'; g.fillRect(x - 1, y - 1, w + 2, h + 2); g.fillStyle = '#1A1430'; g.fillRect(x, y, w, h);
        const n = max, cw = (w + 1) / n;
        for (let i = 0; i < n; i++) {
            const a = x + Math.round(i * cw), b = x + Math.round((i + 1) * cw) - 1;
            if (i < val) {
                if (p <= 0.3 && !o.hex && Math.floor(t / 14) % 2) { g.fillStyle = '#6A1A28'; g.fillRect(a, y, b - a, h); continue; }
                for (let k = 0; k < h; k++) { g.fillStyle = css(R[k === 0 ? 6 : k < h * 0.45 ? 5 : k < h - 1 ? 3 : 2]); g.fillRect(a, y + k, b - a, 1); }
            } else { g.fillStyle = '#2C2450'; g.fillRect(a, y, b - a, h); }
        }
    }
    function caption(g, str, W, y, o = {}) {
        const f = o.font || 'L', w = Txt.width(str, f) + 34, h = f === 'L' ? 27 : 23;
        panel(g, W / 2 - w / 2, y, w, h, o.style || 'navy', { flat: 1, alpha: o.alpha });
        Txt.draw(g, str, W / 2, y + (f === 'L' ? 6 : 6), { font: f, align: 'center', color: o.color || Txt.GOLD, line: INK, alpha: o.alpha });
    }

    // 말풍선: (x, y)는 꼬리 끝, 말하는 이의 머리 위
    function speech(g, str, x, y, W, age = 99) {
        const w = Txt.width(str, 'r') + 16, h = 21, bx = Math.round(clamp(x - w / 2, 4, W - w - 4)), by = Math.round(Math.max(BAR + 4, y - h - 6) + (age < 6 ? (6 - age) * 1.2 : 0)), tx = clamp(Math.round(x), bx + 9, bx + w - 9);
        panel(g, bx, by, w, h, 'paper', { flat: 1 });
        for (let i = 0; i < 6; i++) { g.fillStyle = INK; g.fillRect(tx - 6 + i, by + h - 1 + i, 13 - i * 2, 1); if (i < 5) { g.fillStyle = '#F2E6CC'; g.fillRect(tx - 5 + i, by + h - 2 + i, 11 - i * 2, 1); } }
        Txt.draw(g, str, bx + 8, by + 5, { font: 'r', color: '#4A2C5E' });
    }

    const discs = new Map();
    function disc(r, hex, k = 1) {
        const key = r + hex; if (discs.has(key)) return discs.get(key);
        const s = new GFX.Sculpt(r * 2 + 3, r * 2 + 4, r + 1, r + 1), R = ramp(hex);
        s.ball(R, 0, 0, r, r, { flat: 0.85, ao: 0 }); const c = s.bake(); discs.set(key, c); return c;
    }

    // ---------- 상태바 ----------
    const BAR = 27;
    const pad6 = n => String(Math.max(0, n)).padStart(6, '0');
    // s: {hp, stage, unit, score, snacks, prog 0~1, id 달리는 캐릭터, boss}
    function hud(g, s, W, t, onPause) {
        g.fillStyle = INK; g.fillRect(0, 0, W, BAR - 1); g.drawImage(barBg(W), 0, 0);
        g.fillStyle = '#FFF0A8'; g.fillRect(0, BAR - 4, W, 1); g.fillStyle = '#E8941C'; g.fillRect(0, BAR - 3, W, 1); g.fillStyle = INK; g.fillRect(0, BAR - 2, W, 1);
        for (let i = 0; i < 5; i++) { const v = clamp((s.hp - i * 20) / 20, 0, 1), low = s.hp <= 30 && s.hp > 0 && v > 0 && Math.floor(t / 14) % 2; GFX.spr(g, Mobs.heart(v >= 0.75 ? 2 : v > 0 ? 1 : 0), 13 + i * 15, 12 + (low ? -1 : 0)); }
        let x = 88; const st = s.boss ? 'BOSS' : 'STAGE ' + s.stage; x += Txt.draw(g, st, x, 6, { font: 'b', color: s.boss ? Txt.FIRE : Txt.GOLD, line: INK }) + 7; x += Txt.draw(g, s.unit, x, 6, { font: 'b', color: Txt.ICE, line: INK }) + 12;
        const bx = W - 50, sc = bx - 8 - Txt.width('000000', 'b'); Txt.draw(g, pad6(s.score), sc, 6, { font: 'b', color: '#FFFFFF', line: INK });
        const sn = sc - 8 - Txt.width(String(s.snacks), 'b'); Txt.draw(g, String(s.snacks), sn, 6, { font: 'b', color: '#FFD9A0', line: INK }); g.drawImage(cookie(), sn - 15, 5);
        // 진행 막대: 깃발까지 얼마나 남았는지
        const x1 = sn - 32; if (x1 - x > 34) { const w = x1 - x, p = clamp(s.prog, 0, 1), px = Math.round(x + p * w); g.fillStyle = INK; g.fillRect(x - 1, 9, w + 2, 7); g.fillStyle = '#5A5488'; g.fillRect(x, 10, w, 5); g.fillStyle = '#241E48'; g.fillRect(x + 1, 11, w - 2, 3); g.fillStyle = '#5AC24E'; g.fillRect(x + 1, 11, Math.max(0, px - x - 1), 2); g.fillStyle = '#23803E'; g.fillRect(x + 1, 13, Math.max(0, px - x - 1), 1); g.fillStyle = '#C8CCE0'; g.fillRect(x1, 4, 1, 13); g.fillStyle = '#E8485A'; g.fillRect(x1 + 1, 4, 6, 5); g.fillStyle = '#FFC83A'; g.fillRect(px - 2, 7, 5, 9); g.fillStyle = '#FFF0A8'; g.fillRect(px - 1, 8, 2, 6); }
        if (onPause) button(g, 'pause', '쉬기', bx, 2, 46, 20, 'violet', onPause, { pad: 7 });
    }
    let _bar = null; const barBg = W => (_bar && _bar.width === W) ? _bar : (_bar = GFX.gradCanvas(W, 23, [[0, '#2E2660'], [1, '#15102E']], { steps: 6 }));
    let _ck; const cookie = () => { if (!_ck) { const [c, g] = makeCanvas(13, 13); const S = Mobs.snack('cookie'), q = new GFX.Sculpt(13, 13, 6, 6), C = ramp('#DE9E52'); q.ball(C, 0, 0, 5, 5, { flat: 0.4 }); for (const [a, b] of [[-2, -2], [2, -1], [0, 1], [-2, 2], [2, 3]]) q.dot(ramp('#5E3424'), 1, a, b); g.drawImage(q.bake(), 0, 0); _ck = c; } return _ck; };

    // 상태바 아래: 변신까지 모은 별 열 개. 변신 중에는 남은 기회 세 개. left: 오른쪽에 대마왕이 서 있을 때는 왼쪽에
    const PIP = ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'];
    function pip(g, x, y, hi, lo) { PIP.forEach((r, j) => { for (let i = 0; i < 7; i++) if (r[i] === '#') { g.fillStyle = j < 3 ? hi : lo; g.fillRect(x + i, y + j, 1, 1); } }); }
    function streak(g, s, W, t, left) {
        const n = s.shark ? 3 : 10, step = 9, label = s.shark ? '변신 중' : '변신', w = Txt.width(label, 'r') + n * step + 13, x = left ? 5 : W - w - 5, y = BAR + 4;
        g.globalAlpha = 0.72; g.fillStyle = '#160E30'; g.fillRect(x + 1, y, w - 2, 15); g.fillRect(x, y + 1, w, 13); g.globalAlpha = 1;
        const sx = x + 10 + Txt.draw(g, label, x + 5, y + 2, { font: 'r', color: s.shark ? '#FFB4DA' : '#FFF2A8' }), last = s.combo === n - 1 && Math.floor(t / 12) % 2;
        for (let i = 0; i < n; i++) { const on = s.shark ? i < n - s.slips : i < s.combo; pip(g, sx + i * step, y + 4, ...(!on ? ['#4E447E', '#3E3568'] : s.shark ? ['#C4EEFF', '#6CC4F4'] : last ? ['#FFFFFF', '#FFF0B0'] : ['#FFE88A', '#FFB62A'])); }
    }

    // ---------- 문제창 ----------
    const POS = { 동: '동사', 명: '명사', 형: '형용사', 부: '부사', 전: '전치사', 대: '대명사', 감: '감탄사', 접: '접속사', 수: '수사', 조: '조동사', 한: '한정사', 관: '관사' };
    const posName = p => [...String(p || '')].map(c => POS[c] || c).join(' · ');
    // 도트 글꼴에 없는 한자는 빼고 보여 준다
    const plain = s => String(s).replace('(例)', '(보기)').replace(/\([\u4e00-\u9fff]+\)/g, '');
    // 문제창이 올라왔을 때 발이 놓이는 높이
    const quizFeet = (W, H) => quizBox(W, H).y - (H < 285 ? 5 : 8);
    // 화면 크기에 맞춘 자리 계산. 그림과 터치 영역이 같은 값을 쓴다
    function quizBox(W, H) {
        const ch = H < 246 ? 28 : H < 285 ? 30 : H < 300 ? 33 : 37, sh = H < 246 ? 32 : H < 285 ? 34 : 39, h = sh + ch * 2 + 12, y = H - h, sw = clamp(Math.round(W * 0.17), 74, 104), cw = Math.floor((W - 8 - sw - 8) / 2);
        return { y, h, sh, ch, cw, sw, choice: i => [4 + (i % 2) * (cw + 4), y + sh + 3 + (i >> 1) * (ch + 3), cw, ch], submit: [W - sw - 4, y + sh + 3, sw, ch * 2 + 3] };
    }
    // 뜻이 길면 작은 글꼴로 두 줄, 그래도 넘치면 자간이 좁은 글꼴로
    function fit(str, w, h) {
        if (Txt.width(str, 'L') <= w) return { f: 'L', L: [str], lh: 17 };
        for (const f of /틀/.test(str) ? ['r'] : ['b', 'r']) { const L = Txt.wrap(str, w, f); if (L.length <= 2) return { f, L, lh: 13 }; }
        return { f: 'r', L: Txt.wrap(str, w, 'r').slice(0, 3), lh: 11 };
    }
    // q: {word, pos, choices[4], correct, picked, state: ask|right|wrong, name, hp, maxHp, review}, s: {shark}
    function quiz(g, q, s, W, H, t, on) {
        const B = quizBox(W, H), ask = q.state === 'ask';
        g.fillStyle = INK; g.fillRect(0, B.y - 3, W, B.h + 3); g.fillStyle = s.shark ? '#FF9AC8' : '#FFC83A'; g.fillRect(0, B.y - 2, W, 1); g.drawImage(quizBg(W, B.h), 0, B.y);
        panel(g, 4, B.y + 1, W - 8, B.sh, ask ? 'navy' : q.state === 'right' ? 'poison' : 'fire', { flat: 1 });
        const my = B.y + 1 + Math.round(B.sh / 2);
        if (ask) {
            const x = Math.round(W / 2);
            Txt.draw(g, q.word, x, my - (B.sh < 38 ? 13 : 16), { font: B.sh < 38 ? 'b' : 'L', scale: 2, align: 'center', color: Txt.GOLD, line: INK });
            // 왼쪽: 품사 힌트, 오른쪽: 상대
            Txt.draw(g, q.bonus ? '보너스 문제!' : q.review ? '오답 노트' : '이 단어의 뜻은?', 13, my - 13, { font: 'b', color: q.bonus ? '#FFE36B' : q.review ? '#FFB0C8' : '#D8D2FF', line: INK });
            Txt.draw(g, posName(q.pos), 13, my + 2, { font: 'b', color: Txt.ICE, line: INK });
            Txt.draw(g, q.name, W - 13, my - 13, { font: 'b', align: 'right', color: '#FFB26A', line: INK });
            const n = q.maxHp, cw = 11; for (let i = 0; i < n; i++) { const hx = W - 13 - (n - i) * cw + 1; g.fillStyle = INK; g.fillRect(hx - 1, my + 3, cw, 9); g.fillStyle = i < q.hp ? '#C8303E' : '#3A3266'; g.fillRect(hx, my + 4, cw - 2, 7); if (i < q.hp) { g.fillStyle = '#FF7A6A'; g.fillRect(hx, my + 4, cw - 2, 2); } }
        } else {
            const ok = q.state === 'right', full = q.word + ' = ' + q.choices[q.correct], tag = ok ? '정답!' : '아쉬워요!', tw = Txt.draw(g, tag, 14, my - 8, { font: 'L', color: ok ? Txt.POISON : Txt.FIRE, line: INK }), F = fit(full, W - tw - 48, B.sh);
            F.L.forEach((l, i) => Txt.draw(g, l, 28 + tw, my - Math.round(F.L.length * F.lh / 2) + i * F.lh + (F.f === 'L' ? 1 : 1), { font: F.f, color: '#FFFFFF', line: INK }));
        }
        q.choices.forEach((c, i) => {
            const [x, y, w, h] = B.choice(i), sel = q.picked === i, good = !ask && i === q.correct, bad = q.state === 'wrong' && sel, st = good ? 'green' : bad ? 'red' : sel ? 'gold' : 'blue';
            if (!ask && !good && !bad) { g.save(); g.globalAlpha = 0.5; }
            panel(g, x, y, w, h, st, { flat: 1 }); if (ask && over(x, y, w, h) && !sel) { g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(x + 3, y + 3, w - 6, h - 6); }
            const bx = x + 5, by = y + Math.round(h / 2) - 9; g.fillStyle = STYLES[st].lo; g.fillRect(bx, by, 17, 18); g.fillRect(bx - 0, by, 17, 18); g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(bx, by, 17, 1);
            Txt.draw(g, good ? 'O' : bad ? 'X' : String(i + 1), bx + 9, by + 2, { font: 'L', align: 'center', color: '#FFFFFF' });
            const F = fit(c, w - 34, h); if (h < 32 && F.L.length > 1) F.lh = 12; const y0 = y + Math.round((h - F.L.length * F.lh) / 2) + (F.f === 'L' ? 1 : 1);
            F.L.forEach((l, k) => Txt.draw(g, l, x + 27, y0 + k * F.lh, { font: F.f, color: sel && ask ? '#5A2408' : '#FFFFFF', line: sel && ask ? undefined : STYLES[st].lo }));
            if (!ask && !good && !bad) g.restore();
            if (ask && on) hit('c' + i, x - 1, y - 1, w + 2, h + 2, () => on.pick(i));
        });
        const [x, y, w, h] = B.submit, ready = q.picked >= 0;
        if (ask) button(g, 'submit', ready ? '정답\n제출!' : '답을\n골라요', x, y, w, h, ready ? 'green' : 'steel', on && (() => on.submit()), { font: 'L', pad: 1, color: ready ? '#FFFFFF' : '#A8B2D8', off: !ready });
        else button(g, 'next', q.state === 'wrong' ? '다음\n문제' : '좋아!', x, y, w, h, q.state === 'wrong' ? 'violet' : 'green', on && (() => on.next()), { font: 'L', pad: 1 });
        if (ask && ready && Math.floor(t / 12) % 2) { g.fillStyle = '#F6FFDC'; g.fillRect(x + 3, y + 1, w - 6, 1); g.fillRect(x + 3, y + h - 2, w - 6, 1); g.fillRect(x + 1, y + 3, 1, h - 6); g.fillRect(x + w - 2, y + 3, 1, h - 6); }
    }
    let _qb = null; const quizBg = (W, h) => (_qb && _qb.width === W && _qb.height === h) ? _qb : (_qb = GFX.gradCanvas(W, h, [[0, '#2A2258'], [1, '#120D2A']], { steps: 8 }));

    // ---------- 대화창 ----------
    // 이름: [초상화(표정, 입), 이름표 색]
    const mobFace = ch => f => { const c = Mobs.letter(ch, 0, f.mood || 'angry'); return c; };
    const WHO = {
        '크림이': [(f, m, b) => Heroes.portrait(b && !f.eye ? 'blink' : f.eye || 'n', m || f.mouth || 'smile'), 'violet'],
        '키위': [(f, m, b) => Heroes.kiwiFace(b && !f.eye ? 'blink' : f.eye || 'n', m || f.mouth === 'big' ? 'big' : 'n'), 'gold'],
        '화이트하우스': [(f, m, b) => Heroes.houseFace(b && !f.eye ? 'blink' : f.eye || 'n', m ? 1 : 0), 'blue'],
        '귀요미 크림이': [(f, m, b) => Shark.portrait(b && !f.eye ? 'blink' : f.eye || 'n', m || f.mouth || 'smile', f.eye === 'angry' ? 'angry' : 'n'), 'pink'],
        '알파벳 대마왕': [f => Mobs.bossPortrait(f.mood || 'angry'), 'red'],
        '꼬마 대마왕': [f => Mobs.miniPortrait(f.act || 'idle'), 'red'],
        '???': [f => GFX.silhouette(Mobs.bossPortrait('angry'), '#0C0818'), 'steel']
    };
    const boxH = H => H < 252 ? 68 : 74, boxTop = H => H - boxH(H) - 4, speed = 1.1;
    const dlgW = W => Math.min(W - 12, 480);
    function lines(text, W) { const max = dlgW(W) - 112; let f = 'L', L = Txt.wrap(text, max, 'L'); if (L.length > 3) { f = 'b'; L = Txt.wrap(text, max, 'b'); } return { f, L }; }
    const total = (text, W) => lines(text, W).L.reduce((a, s) => a + s.length, 0);
    // d: {who, text, face}. age: 이 대사가 나온 뒤 지난 프레임. 글자가 다 나왔으면 true
    function dialog(g, d, age, W, H, t) {
        const w = dlgW(W), h = boxH(H), x = Math.round((W - w) / 2), pop = age < 6 ? (6 - age) * 2 : 0, y = boxTop(H) + pop, who = WHO[d.who] || [mobFace(d.ch || 'A'), 'red'], sh = Math.floor(age * speed), all = total(d.text, W), talking = sh < all;
        panel(g, x, y, w, h, 'navy');
        const o = d.face || {}, P = who[0](o, talking && Math.floor(t / 6) % 2 ? 'open' : '', t % 210 < 7);
        g.save(); g.beginPath(); g.rect(x + 4, y - 30, 82, h + 25); g.clip(); GFX.light(g, x + 45, y + 24, 46, '#6A5AE0', 0.5); g.drawImage(P, x + 45 - Math.round(P.width / 2), y + h - 4 - P.height + 1 + (talking ? Math.floor(t / 6) % 2 : 0)); g.restore();
        g.fillStyle = INK; g.fillRect(x + 88, y + 6, 1, h - 12); g.fillStyle = '#5A4E9A'; g.fillRect(x + 89, y + 6, 1, h - 12);
        const tx = x + 98, nw = Txt.width(d.who, 'b') + 16, st = who[1]; panel(g, tx - 4, y - 11, nw, 19, st, { flat: 1 }); Txt.draw(g, d.who, tx - 4 + nw / 2, y - 7, { font: 'b', align: 'center', color: '#FFFFFF', line: STYLES[st].lo });
        const { f, L } = lines(d.text, W), lh = f === 'L' ? 18 : 14; let left = sh, yy = y + (L.length < 3 ? 17 : 12);
        for (const s of L) { if (left <= 0) break; Txt.draw(g, s.slice(0, left), tx, yy, { font: f, color: '#FFFFFF', line: '#150F30' }); left -= s.length; yy += lh; }
        if (!talking && Math.floor(t / 18) % 2 === 0) for (let k = 0; k < 4; k++) { g.fillStyle = k ? '#FFC83A' : '#FFF0A8'; g.fillRect(x + w - 19 + k, y + h - 14 + k, 9 - k * 2, 1); }
        return !talking;
    }

    // 도트 별 폭죽, 알림 띠
    function toast(g, m, W, H, t) {
        const age = m.age, pop = age < 8 ? 1 - Math.pow(1 - age / 8, 3) : 1, out = m.life - age < 10 ? (m.life - age) / 10 : 1, w = Txt.width(m.text, 'L') + 34, h = 32, x = Math.round(W / 2 - w / 2), y = Math.round((m.y || H * 0.3) - h / 2 - (1 - pop) * 14);
        g.save(); g.globalAlpha = clamp(Math.min(pop, out), 0, 1); panel(g, x, y, w, h, m.style || 'navy', { flat: 1 }); Txt.draw(g, m.text, W / 2, y + 8, { font: 'L', align: 'center', color: ['#FFFFFF', '#FFF2C0', '#FFD27A'], line: INK }); g.restore();
    }
    const dim = (g, W, H, a) => { g.fillStyle = `rgba(10,6,24,${a})`; g.fillRect(0, 0, W, H); };
    // 말풍선 감정 표시: ! ? ... 하트 땀 음표
    const emo = new Map();
    function emote(g, k, x, y, age) {
        let c = emo.get(k); if (!c) { const [cv, q] = makeCanvas(26, 25), fill = (n, col) => { q.fillStyle = col; for (let j = n; j < 19 - n; j++) { const d = Math.min(j, 18 - j), i = Math.max(n, [4, 2, 1, 1][d] === undefined ? n : [4, 2, 1, 1][d] + (n ? 1 : 0)); q.fillRect(i, j, 26 - i * 2, 1); } }; fill(0, INK); fill(1, '#FFFFFF'); q.fillStyle = INK; q.fillRect(10, 18, 6, 2); q.fillRect(11, 20, 4, 2); q.fillRect(12, 22, 2, 2); q.fillStyle = '#FFFFFF'; q.fillRect(11, 17, 4, 2); q.fillRect(12, 19, 2, 2);
            if (k === 'heart') q.drawImage(Mobs.heart(2), 5, 2); else if (k === 'cookie') q.drawImage(cookie(), 7, 3); else if (k === 'note') { q.fillStyle = '#7A3AD0'; q.fillRect(10, 5, 2, 9); q.fillRect(15, 4, 2, 9); q.fillRect(10, 4, 7, 2); q.fillRect(7, 12, 4, 3); q.fillRect(12, 11, 4, 3); } else if (k === 'sweat') { q.fillStyle = '#3FA0F0'; for (let j = 0; j < 9; j++) { const w = j < 5 ? 1 + j : 5 - (j - 7 > 0 ? 2 : 0); q.fillRect(13 - (w >> 1), 4 + j, w, 1); } q.fillStyle = '#C8ECFF'; q.fillRect(11, 9, 1, 2); } else if (k === '...') { q.fillStyle = '#3A3266'; for (const x of [6, 12, 18]) q.fillRect(x, 8, 3, 3); } else Txt.draw(q, k, 13, 2, { font: 'L', align: 'center', color: k === '!' ? '#E0263A' : k === '?' ? '#2456B8' : '#3A3266' }); emo.set(k, c = cv); }
        const p = age < 6 ? Math.round((6 - age) * 1.2) : 0; g.drawImage(c, Math.round(x) - 13, Math.round(y) - 25 + p);
    }

    return { STYLES, INK, BAR, panel, logo, button, chips, pressed, hit, flip, pick, hover, star, gauge, hud, streak, quiz, quizBox, quizFeet, plain, fit, posName, toast, dialog, speech, total, speed, boxH, boxTop, caption, disc, dim, emote, cookie, WHO };
})();
