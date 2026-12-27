// ============================================================
// gfx-world.js - 배경: 스테이지 20곳 + 컷씬 무대
//  층 구성: 하늘(고정) → 먼 풍경(0.2배) → 가운데 풍경(0.5배) → 길가(1배) → 바닥(1배, 원근 타일) → 앞 풀숲(1.35배)
//  층 하나를 가로로 반복되는 큰 도트 그림으로 구워 두고 스크롤만 한다. 넘친 부분은 반대쪽 끝에 이어 붙여 이음새에서 잘리지 않는다.
// ============================================================
'use strict';

const World = (() => {
    const { ramp, Sculpt, clamp, lerp, makeCanvas, hash, bayer, mixHex, gradCanvas } = GFX;
    const WHITE = ramp('#F6F4FA', { contrast: 0.8 }), INK = ramp('#2A1A2E'), GOLD = ramp('#F6B72E');
    const mod = (a, n) => ((a % n) + n) % n;

    // ---------- 층 화가: 좌표 (x, y), y=0 이 바닥선이고 위가 음수 ----------
    // 배경은 옆으로 반복된다. 양 끝에 여백을 두고 그린 뒤, 넘친 부분을 반대쪽 끝에 이어 붙인다
    const EDGE = 64;
    function fold(src, w) {
        const out = new Sculpt(w, src.h, 0, src.oy); out.ramps = src.ramps;
        for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
            const i = y * src.w + x; if (src.rid[i] < 0) continue;
            const j = y * w + mod(x - src.ox, w); if (out.rid[j] >= 0 && out.stamp[j] > src.stamp[i]) continue;   // 나중에 그린 것이 앞
            out.rid[j] = src.rid[i]; out.lev[j] = src.lev[i]; out.glow[j] = src.glow[i]; out.stamp[j] = src.stamp[i];
        }
        return out;
    }
    class Layer {
        constructor(w, h) { this.w = w; this.h = h; this.s = new Sculpt(w + EDGE * 2, h, EDGE, h); this.post = []; }
        box(hex, x, y, w, h, o = {}) {
            const r = Array.isArray(hex) ? hex : ramp(hex), b = o.base === undefined ? 4 : o.base, k = o.flat ? 0 : 1, gr = o.grad === undefined ? 0.9 : o.grad;
            this.s._fill(r, x, y, x + w, y + h, (px, py) => {
                if (px < x || px > x + w || py < y || py > y + h) return null;
                let v = b + 0.4 - (py - y) / h * gr;
                if (k) { if (py < y + 1) v += 1.3; else if (py > y + h - 1) v -= 1.3; if (px < x + 1) v += 0.7; else if (px > x + w - 1) v -= 1.2; }
                return v;
            }, { ao: o.ao === undefined ? 0.7 : o.ao, tex: o.tex, edge: o.edge });
            return this;
        }
        wall(hex, tex, o = {}) { return this.box(hex, 0, -this.h, this.w, this.h, { flat: 1, ao: 0, grad: o.grad === undefined ? -0.7 : o.grad, tex, ...o }); }
        text(str, x, y, o) { this.post.push(g => Txt.draw(g, str, x, this.h + y, { align: 'center', ...o })); return this; }
        paint(f) { this.post.push(g => { g.save(); g.translate(0, this.h); f(g); g.restore(); }); return this; }
        bake(o) { const c = fold(this.s, this.w).bake({ dither: 0.5, ...o }); const g = c.getContext('2d'); this.post.forEach(f => f(g)); return c; }

        // ----- 가구와 소품 -----
        window(x, y, w, h, o = {}) {
            const fr = o.frame || '#F2F0F4', G = ramp(o.glass || '#8CCBF2', { contrast: 0.8 });
            this.box(fr, x - 2, y - 2, w + 4, h + 4); this.box(G, x, y, w, h, { flat: 1, grad: -1.4, tex: (px, py) => (mod(px + py - x, 26) < 5 ? 0.9 : 0) + (mod(px + py - x - 8, 26) < 2 ? 0.7 : 0) });
            if (o.cross !== 0) { this.box(fr, x + (w >> 1) - 1, y, 2, h, { ao: 0.6 }); if (h > 18) this.box(fr, x, y + (h >> 1) - 1, w, 2, { ao: 0.6 }); }
            if (o.sill !== 0) this.box(fr, x - 4, y + h + 2, w + 8, 3);
            return this;
        }
        books(x, y, w, h, seed) {
            const C = ['#D8484E', '#3F7FD0', '#E8B23A', '#4FA868', '#8C5AC8', '#E07A3A', '#3AA8A8', '#C8587E', '#5A5F88']; let cx = x, i = 0;
            while (cx < x + w - 3) {
                const r = hash(i, seed), bw = 3 + Math.floor(hash(i, seed, 1) * 3), bh = Math.round(h * (0.66 + r * 0.28));
                if (hash(i, seed, 4) < 0.07) { cx += 3; i++; continue; }
                const w1 = Math.min(bw, x + w - cx);
                this.box(C[Math.floor(hash(i, seed, 2) * C.length)], cx, y - bh, w1, bh, { ao: 0.3, grad: 0.6 });
                if (w1 > 3) { this.s.line(GOLD, 5, cx + 1, y - bh + 2, cx + w1 - 2, y - bh + 2); this.s.line(GOLD, 4, cx + 1, y - 3, cx + w1 - 2, y - 3); }
                cx += bw; i++;
            }
            return this;
        }
        column(x, w, h, hex = '#E4DCD0') { this.s._fill(ramp(hex, { contrast: 0.9 }), x, -h, x + w, 0, (px, py) => px < x || px > x + w ? null : 2.3 + 3 * Math.sin(clamp((px - x) / w * 1.1 + 0.18, 0, 1) * Math.PI) - (mod(px - x, 5) < 1 ? 0.9 : 0), {}); this.box(hex, x - 3, -h, w + 6, 6); this.box(hex, x - 5, -h - 4, w + 10, 5); this.box(hex, x - 4, -6, w + 8, 6); return this; }
        shelfBooks(x, y, w) { this.box('#B4744A', x, y, w, 58); for (const k of [0, 1]) { this.box('#7A4A30', x + 3, y + 4 + k * 27, w - 6, 22, { flat: 1, grad: -1, ao: 0, base: 3 }); this.books(x + 5, y + 26 + k * 27, w - 10, 21, x + k); } return this; }
        tree(x, h, hex = '#4FA04A', seed = 1) {
            const G = ramp(hex, { contrast: 1.15 }), T = ramp('#8A5A3C'), s = this.s;
            s.limb(T, x - 1, 1, h * 0.07 + 1.4, x, -h * 0.5, h * 0.05 + 1); s.limb(T, x, -h * 0.34, 1.4, x + h * 0.16, -h * 0.55, 1);
            const R = h * 0.25; for (const [dx, dy, k] of [[-0.24, -0.5, 0.8], [0.26, -0.52, 0.82], [-0.32, -0.68, 0.74], [0.32, -0.7, 0.76], [0, -0.6, 1], [-0.12, -0.84, 0.76], [0.14, -0.82, 0.74]]) s.ball(G, x + dx * h, dy * h, R * k * 1.1, R * k, { ao: 0.5, tex: leafTex });
            return this;
        }
        bush(x, w, hex = '#4C9A48', flower) {
            const G = ramp(hex, { contrast: 1.15 }), n = Math.max(2, Math.round(w / 9));
            for (let i = 0; i < n; i++) this.s.ball(G, x + (i + 0.5) / n * w, -5 - hash(i, x) * 3, w / n * 0.82, 7 + hash(i, x, 1) * 3, { ao: 0.5, tex: leafTex });
            if (flower) for (let i = 0; i < w / 6; i++) { const fx = x + hash(i, x, 5) * w, fy = -4 - hash(i, x, 6) * 9, F = ramp(flower); this.s.dot(F, 5, fx, fy); this.s.dot(F, 4, fx + 1, fy); this.s.dot(F, 3, fx, fy + 1); }
            return this;
        }
        lampPost(x, h, on) { const M = ramp('#4A5474'); this.box(M, x - 3, -5, 7, 5); this.box(M, x - 1, -h, 3, h - 4); this.box(M, x - 5, -h - 1, 11, 2); this.s.ball(ramp(on ? '#FFE48A' : '#E8EEF8'), x + 0.5, -h - 6, 5, 5.4, { lift: on ? 1.4 : 0 }); this.box(M, x - 3, -h - 13, 7, 2); return this; }
        bench(x) { const W = '#B4744A'; for (const k of [2, 27]) this.box('#4A5070', x + k, -9, 3, 9); for (let i = 0; i < 3; i++) this.box(W, x, -20 + i * 4, 32, 3); this.box(W, x - 1, -9, 34, 3); return this; }
        // 건물. style: brick|plaster|glass|panel
        building(x, w, h, o) {
            const wall = ramp(o.wall, { contrast: o.contrast || 1 }), seed = o.seed || x, trim = o.trim || '#F4EDE2', s = this.s;
            const tex = o.style === 'brick' ? (px, py) => (mod(py, 5) === 0 ? -0.75 : mod(px + (Math.floor(py / 5) & 1) * 5, 10) === 0 ? -0.6 : hash(Math.floor((px + (Math.floor(py / 5) & 1) * 5) / 10), Math.floor(py / 5), seed) * 0.7 - 0.35)
                : o.style === 'panel' ? (px, py) => (mod(px - x, 16) === 0 || mod(py, 14) === 0 ? -0.8 : 0) : (px, py) => (hash(px >> 1, py >> 1, seed) < 0.04 ? -0.5 : 0);
            this.box(wall, x, -h, w, h, { tex, grad: 0.5 });
            const shop = o.shop ? 40 : 0, cw = o.win || 12, ch = o.winH || 14, gx = o.gapX || 9, gy = o.gapY || 12;
            const n = Math.floor((w - 8 + gx) / (cw + gx)), x0 = x + Math.round((w - (n * (cw + gx) - gx)) / 2);
            for (let yy = -h + 10; yy + ch < -shop - 10; yy += ch + gy) for (let i = 0; i < n; i++) {
                const wx = x0 + i * (cw + gx), on = o.lit !== undefined && hash(i, yy, seed) < o.lit;
                this.box(trim, wx - 1, yy - 1, cw + 2, ch + 2, { ao: 0.5 });
                this.box(ramp(on ? '#FFDF82' : o.glass || '#6FA6D8', { contrast: 0.9 }), wx, yy, cw, ch, { flat: 1, ao: 0, grad: on ? 0.4 : -1.6, base: on ? 5 : 3.6, tex: on ? null : (px, py) => mod(px + py, 15) < 3 ? 1 : 0 });
                if (o.cross !== 0) this.box(trim, wx + (cw >> 1), yy, 1, ch, { flat: 1, ao: 0 });
                if (o.balcony) { this.box(trim, wx - 3, yy + ch - 3, cw + 6, 2); for (let q = 0; q < cw + 6; q += 3) this.box(trim, wx - 3 + q, yy + ch - 1, 1, 5, { flat: 1, ao: 0 }); this.box(trim, wx - 3, yy + ch + 4, cw + 6, 2, { ao: 0.9 }); if (hash(i, yy, 9) < 0.3) s.ball(ramp('#5AAE5A'), wx + 2 + hash(i, yy, 3) * 8, yy + ch - 4, 3, 2.4); }
            }
            // 옥상
            if (o.roof === 'tile') { const R = ramp(o.roofHex || '#C8503E'); s.blob(R, [[x - 6, -h + 3, 1], [x + 6, -h - 17, 1], [x + w - 6, -h - 17, 1], [x + w + 6, -h + 3, 1]], { sharp: 1, inflate: 4, tex: (px, py) => mod(py, 5) === 0 ? -1.1 : mod(px + (Math.floor(py / 5) & 1) * 3, 6) === 0 ? -0.6 : 0 }); this.box(trim, x - 7, -h + 2, w + 14, 3); }
            else { this.box(o.cap || trim, x - 3, -h - 4, w + 6, 6); if (o.tank) { this.box('#8A94B0', x + w * 0.62, -h - 20, 15, 15); this.s.ball(ramp('#8A94B0'), x + w * 0.62 + 7.5, -h - 20, 8, 3); } if (o.ant) { this.box('#6A7290', x + w * 0.2, -h - 30, 2, 27); this.box('#6A7290', x + w * 0.2 - 5, -h - 24, 12, 1, { flat: 1 }); this.box('#6A7290', x + w * 0.2 - 3, -h - 19, 8, 1, { flat: 1 }); s.ball(ramp('#FF5A5A'), x + w * 0.2 + 1, -h - 31, 2, 2); } }
            if (o.shop) {
                const A = o.shop;
                this.box(trim, x, -42, w, 3); this.box(ramp('#7CC4EC', { contrast: 0.85 }), x + 6, -30, w - 34, 24, { base: 4, grad: -1.4, edge: 1.4, tex: (px, py) => mod(px + py, 30) < 6 ? 1 : 0 }); this.box(trim, x + 4, -6, w - 30, 6);
                const dx = x + w - 23; this.box(o.door || '#8A5232', dx, -31, 17, 31, { edge: 0.8 }); this.box('#BFE4F8', dx + 3, -28, 11, 14, { flat: 1, grad: -1.4 }); s.ball(GOLD, dx + 13, -11, 1.4);
                for (let i = 0; i * 8 < w + 4; i++) { const c = i % 2 ? '#FFF6EA' : A, ww = Math.min(8, w + 4 - i * 8); this.box(c, x - 2 + i * 8, -42, ww, 9, { ao: i % 2 ? 0.8 : 0.8 }); s.ball(ramp(c), x + 2 + i * 8, -33, 4, 2.6, { ao: 0.8, cut: (px, py) => py > -34 && px < x - 2 + i * 8 + ww }); }
            } else if (o.entry) { const dx = x + w / 2 - 11; this.box(trim, dx - 3, -34, 28, 34); this.box(o.door || '#6A4A3A', dx, -30, 22, 30, { edge: 0.7 }); this.box('#BFE4F8', dx + 2, -27, 8, 14, { flat: 1 }); this.box('#BFE4F8', dx + 12, -27, 8, 14, { flat: 1 }); this.box(trim, dx - 6, -38, 34, 5); }
            if (o.sign) { const tw = Txt.width(o.sign, 'b') + 16, sx = x + w / 2, sy = o.signY || (o.shop ? -62 : -h + 6); this.box(o.signHex || '#2A2444', sx - tw / 2 - 2, sy - 2, tw + 4, 21, { edge: 0 }); this.box(GOLD, sx - tw / 2 - 2, sy - 2, tw + 4, 2); this.box(GOLD, sx - tw / 2 - 2, sy + 17, tw + 4, 2, { ao: 0.4 }); this.text(o.sign, sx, sy + 2, { font: 'b', color: Txt.GOLD, line: '#3A1408' }); }
            return this;
        }
    }
    const leafTex = (x, y) => { const q = hash(x >> 1, y >> 1); return q < 0.16 ? -1.1 : q > 0.86 ? 0.95 : 0; };

    // ---------- 바닥 ----------
    function bakeFloor(kind, W, H) {
        const o = FLOORS[kind], [c, g] = makeCanvas(W, H), im = g.createImageData(W, H), A = ramp(o.a, { contrast: 0.9 }), B = ramp(o.b || o.a, { contrast: 0.9 }), L = o.line ? ramp(o.line) : null;
        const rows = []; let y = 0, st = o.row || 11; while (y < H) { rows.push(y); y += st; st *= 1.13; } rows.push(H + 99);
        for (let py = 0; py < H; py++) {
            let ri = 0; while (rows[ri + 1] <= py) ri++;
            const top = py - rows[ri], d = py / H;
            for (let px = 0; px < W; px++) {
                const tw = o.tile || 32, sx = px + Math.round(py * (o.slant === undefined ? 0.55 : o.slant)) + (o.stagger && ri % 2 ? tw / 2 : 0), ti = Math.floor(sx / tw), tx = mod(sx, tw), tk = mod(ti, W / tw);
                let r = A, v = 3.5 + d * 1.0;
                if (py < 7) v -= (7 - py) * 0.2;                                // 벽 밑 그늘
                if (o.kind === 'check') { if ((ti + ri) & 1) r = B; if (top === 0) v -= 0.7; else if (top === 1) v += 0.5; if (tx === 0) v -= 0.6; v += hash(tk, ri) * 0.4 - 0.2; if (o.shine && mod(sx + py * 0.5, 96) < 16) v += 0.55; }
                else if (o.kind === 'wood') { if (hash(tk, ri, 3) > 0.55) r = B; v += hash(tk, ri) * 0.7 - 0.35; if (top === 0) v -= 1; else if (top === 1) v += 0.5; if (tx === 0) v -= 0.9; if (hash(Math.floor(px / 7), py, 2) < 0.12) v -= 0.5; if (o.shine && mod(px + py * 0.6, 128) < 18) v += 0.6; }
                else if (o.kind === 'grass') { const q = hash(px >> 1, py, 1); v += Math.sin(px / W * GFX_TAU * 3 + py * 0.18) * 0.35; if (q < 0.1) v += 1; else if (q > 0.9) v -= 0.9; if (o.path && py > H * 0.22 && py < H * 0.92) { r = B; v = 4 + d * 0.5 + (hash(px >> 1, py >> 1, 4) < 0.1 ? -0.9 : 0) + (hash(px >> 2, py >> 1, 6) > 0.93 ? 0.8 : 0); if (py < H * 0.22 + 2 + hash(px >> 2, 1) * 2) { r = A; v = 2.6; } if (py > H * 0.92 - 2 - hash(px >> 2, 2) * 2) { r = A; v = 5; } } }
                else if (o.kind === 'sand') { v += Math.sin(px / W * GFX_TAU * 5 + Math.sin(py * 0.24) * 2.6) * 0.45; const q = hash(px, py, 1); if (q < 0.045) v -= 1; else if (q > 0.96) v += 1;  }
                else if (o.kind === 'dirt') { const q = hash(px >> 1, py >> 1, 1); if (q < 0.07) v -= 0.9; else if (q > 0.95) v += 0.9; }
                if (L && o.lanes) for (const k of o.lanes) if (Math.abs(py - H * k) < 1.2) { r = L; v = 4.6; }
                if (L && o.arc) { const dx = mod(px - W / 2, W) > W / 2 ? mod(px - W / 2, W) - W : mod(px - W / 2, W), q = Math.hypot(dx / 58, (py - H * 0.5) / (H * 0.32)); if (Math.abs(q - 1) < 0.03) { r = L; v = 4.6; } if (Math.abs(dx + (py - H * 0.5) * -0.5) < 1.2) { r = L; v = 4.6; } }
                const q = r[clamp(Math.round(v + bayer(px, py) * 0.55), 0, 6)], k = (py * W + px) * 4;
                im.data[k] = q[0]; im.data[k + 1] = q[1]; im.data[k + 2] = q[2]; im.data[k + 3] = 255;
            }
        }
        g.putImageData(im, 0, 0);
        return c;
    }
    const GFX_TAU = Math.PI * 2;
    const FLOORS = {
        village: { kind: 'grass', a: '#6CB84E', b: '#E4C896', path: 1 }, shops: { kind: 'check', a: '#D8C8B8', b: '#C8B6A6', tile: 32 }, forest: { kind: 'grass', a: '#4FA04A', b: '#B89468', path: 1 }, farm: { kind: 'grass', a: '#8CBC4A', b: '#D8A468', path: 1 },
        sand: { kind: 'sand', a: '#F2D69A' }, lawn: { kind: 'grass', a: '#5CB452', b: '#EDE6DC', path: 1 }, park: { kind: 'check', a: '#F6D8E0', b: '#CDE6F6', tile: 32 }, snow: { kind: 'sand', a: '#EAF2FC' }, dune: { kind: 'sand', a: '#EDB868' },
        asphalt: { kind: 'check', a: '#6A6890', b: '#5E5C84', tile: 64, shine: 1 }, cave: { kind: 'dirt', a: '#5A4A8A' }, cloud: { kind: 'sand', a: '#E8E0FF' }, candy: { kind: 'check', a: '#F8C8A0', b: '#F0B488', tile: 64 }, lava: { kind: 'dirt', a: '#6A3E48' }, autumn: { kind: 'grass', a: '#C88A3A', b: '#A8784E', path: 1 },
        moon: { kind: 'dirt', a: '#B8B4C8' }, dark: { kind: 'check', a: '#584A7E', b: '#4C3F70', tile: 64 }, carpet: { kind: 'check', a: '#C8385A', b: '#BE3052', tile: 64, shine: 1 }, wood: { kind: 'wood', a: '#D09A60', b: '#C08A52', tile: 64, stagger: 1, row: 7 }
    };

    // ---------- 구름 ----------
    const cloudCache = {};
    function cloud(i, hex = '#FFFFFF') {
        const k = i + hex; if (cloudCache[k]) return cloudCache[k];
        const r = GFX.rng(i + 3), w = 60 + r() * 50, s = new Sculpt(130, 46, 65, 36), C = ramp(hex, { contrast: 0.62 }), n = 0;
        const cut = (x, y) => y < 1, R = w * 0.17;
        s.ball(C, 0, -2, w * 0.5, 7, { ao: 0, flat: 0.5, cut });
        for (const [px, py, pr] of [[-0.3, -5, 0.8], [0.32, -4, 0.72], [-0.08 + r() * 0.06, -11, 1.15], [0.17, -8, 0.9]]) s.ball(C, px * w, py, R * pr, R * pr * 0.86, { ao: 0, flat: 0.45, lift: 0.3, cut });
        return cloudCache[k] = s.bake({ outline: false, dither: 0.7 });
    }

    // ---------- 길가 소품 ----------
    const DAY = [[0, '#4F9FE8'], [0.55, '#A5DAF8'], [1, '#E8F7FA']];
    const stripes = (n, k = 0.35) => (x, y) => mod(Math.floor(x / n), 2) ? k : 0;
    const brickTex = (bw, bh, k = 0.8) => (x, y) => mod(y, bh) === 0 ? -k : mod(x + (Math.floor(y / bh) & 1) * bw / 2, bw) === 0 ? -k * 0.8 : hash(Math.floor((x + (Math.floor(y / bh) & 1) * bw / 2) / bw), Math.floor(y / bh)) * 0.6 - 0.3;
    const hills = (L, W, hex, h, n = 4, tex = leafTex, seed = 8) => { const G = ramp(hex); for (let i = 0; i < n; i++) L.s.ball(G, (i + 0.5) * W / n + (hash(i, seed) - 0.5) * 40, 6, W / n * 0.8, h * (0.7 + hash(i, seed + 1) * 0.45), { ao: 0.4, tex }); };
    // 뾰족한 산. cap: 눈 덮인 꼭대기 색
    const peaks = (L, W, hex, h, n, cap, seed = 3) => { const M = ramp(hex, { contrast: 1.15 }), C = cap && ramp(cap, { contrast: 0.7 }); for (let i = 0; i < n; i++) { const x = (i + 0.5) * W / n + (hash(i, seed) - 0.5) * 30, w = W / n * (0.75 + hash(i, seed + 1) * 0.3), t = h * (0.66 + hash(i, seed + 2) * 0.4), jag = (a, b) => (hash(Math.floor(a / 5), Math.floor(b / 7), seed) - 0.5) * 1.2;
        const inside = (a, b) => Math.abs(a - x) < w * (b + t) / t; L.s._fill(M, x - w, -t, x + w, 4, (a, b) => inside(a, b) ? (a < x + Math.sin(b * 0.18) * 4 ? 4.4 : 2.4) + jag(a, b) : null, { ao: 0.5 }); if (C) L.s._fill(C, x - w, -t, x + w, -t * 0.5, (a, b) => inside(a, b) && b < -t * 0.66 + Math.sin(a * 0.5) * 4 + Math.sin(a * 0.23) * 4 ? (a < x + Math.sin(b * 0.18) * 4 ? 5.4 : 3.4) : null, { ao: 0.4 }); } };
    const city = (L, W, hexes, o = {}) => { let x = 0, i = 0; while (x < W - 16) { const w = Math.min(36 + Math.floor(hash(i, 1, o.seed || 0) * 34), W - x), h = (o.min || 44) + Math.floor(hash(i, 2, o.seed || 0) * (o.var || 46)); L.building(x, w, h, { wall: hexes[i % hexes.length], style: 'panel', win: 6, winH: 7, gapX: 5, gapY: 6, cross: 0, seed: i + 1, tank: hash(i, 4) > 0.6, ant: hash(i, 5) > 0.7, lit: o.lit, glass: o.glass }); x += w + Math.floor(hash(i, 3) * 6); i++; } };
    const pine = (L, x, h, hex = '#3A8A5A', snow) => { const G = ramp(hex, { contrast: 1.15 }), S = snow && ramp('#F4F8FF', { contrast: 0.7 }); L.box('#7A5238', x - 3, -12, 6, 12); for (let i = 0; i < 4; i++) { const t = i / 4, w = h * 0.3 * (1 - t * 0.7), y = -9 - h * 0.22 * i; L.s.blob(G, [[x - w, y, 1], [x - w * 0.3, y - h * 0.2], [x, y - h * 0.36, 1], [x + w * 0.3, y - h * 0.2], [x + w, y, 1], [x + w * 0.4, y + 2], [x, y + 4], [x - w * 0.4, y + 2]], { inflate: 5, tex: leafTex }); if (S) L.s.blob(S, [[x - w * 0.86, y - 1.6, 1], [x - w * 0.34, y - h * 0.18], [x, y - h * 0.36, 1], [x + w * 0.3, y - h * 0.2], [x + w * 0.74, y - 2.4, 1], [x + w * 0.3, y - 5], [x, y - 3], [x - w * 0.4, y - 5.4]], { inflate: 3, ao: 0.6 }); } };
    const palm = (L, x, h, k) => { const T = ramp('#B4804E'), G = ramp('#3FAE5E', { contrast: 1.15 }), s = L.s; let px = x, py = 0; for (let i = 1; i <= 9; i++) { const t = i / 9, nx = x + k * Math.sin(t * 1.5) * 20, ny = -h * t; s.limb(T, px, py, 4.4 - t * 1.6, nx, ny, 4.2 - t * 1.6, { ao: 0.7 }); px = nx; py = ny; } for (const a of [-2.7, -2.1, -0.4, -1.1, 0.2, 3.1]) { const ex = px + Math.cos(a) * 32, ey = py + Math.sin(a) * 15 + 8; s.blob(G, [[px, py - 2], [(px + ex) / 2, (py + ey) / 2 - 10], [ex, ey, 1], [(px + ex) / 2, (py + ey) / 2 - 2], [px, py + 3]], { inflate: 3, ao: 0.5 }); } for (const q of [-3, 3]) s.ball(ramp('#8A5232'), px + q, py + 3.6, 3.6, 3.6); };
    const flowers = (L, x, w, hexes, seed = 1) => { const G = ramp('#4C9A48'); for (let i = 0; i * 7 < w; i++) { const fx = x + i * 7 + hash(i, seed) * 4, h = 6 + hash(i, seed, 2) * 8, F = ramp(hexes[Math.floor(hash(i, seed, 3) * hexes.length)]); L.s.line(G, 3, fx, 0, fx, -h); L.s.dot(G, 5, fx - 1, -h * 0.4); L.s.dot(G, 5, fx + 1, -h * 0.55); L.s.map(['.a.', 'aba', '.a.'], fx - 1, -h - 2, { a: [F, 5], b: [GOLD, 5] }); } };
    const fence = (L, x, w, hex = '#F6F2EA', h = 17) => { for (let i = 0; i * 9 < w; i++) { L.s.blob(ramp(hex, { contrast: 0.85 }), [[x + i * 9, 0, 1], [x + i * 9, -h + 3, 1], [x + i * 9 + 2.6, -h, 1], [x + i * 9 + 5.2, -h + 3, 1], [x + i * 9 + 5.2, 0, 1]], { sharp: 1, inflate: 1.8, ao: 0.4 }); } for (const y of [-h + 5, -6]) L.box(hex, x - 2, y, Math.ceil(w / 9) * 9, 2, { ao: 0.8 }); };
    // 기와지붕 단독 주택
    const cottage = (L, x, w, h, o) => {
        const s = L.s, R = ramp(o.roof, { contrast: 1.1 }), trim = o.trim || '#FFFFFF', rh = o.rh || 30, seed = x;
        if (o.chim !== 0) { L.box('#B8604A', x + w * 0.72, -h - rh - 6, 11, rh, { tex: brickTex(6, 4) }); L.box('#D8D0D8', x + w * 0.72 - 2, -h - rh - 9, 15, 4); }
        L.box(o.wall, x, -h, w, h, { tex: o.brick ? brickTex(10, 5) : (a, b) => hash(a >> 1, b >> 1, 5) < 0.04 ? -0.5 : 0 }); L.box(trim, x - 1, -5, w + 2, 5);
        s.blob(R, [[x - 9, -h + 5, 1], [x + 8, -h - rh, 1], [x + w - 8, -h - rh, 1], [x + w + 9, -h + 5, 1]], { sharp: 1, inflate: 4, ao: 1.2, tex: (a, b) => mod(b, 6) === 0 ? -1.2 : mod(b, 6) === 1 ? 0.5 : mod(a + (Math.floor(b / 6) & 1) * 4, 8) === 0 ? -0.8 : 0 }); L.box(trim, x - 9, -h + 4, w + 18, 3);
        if (o.snow) { const S = ramp('#F6FAFF', { contrast: 0.6 }); s.blob(S, [[x - 9, -h + 1], [x + 7, -h - rh - 4], [x + w - 7, -h - rh - 4], [x + w + 9, -h + 1], [x + w * 0.8, -h - 6], [x + w * 0.6, -h - 1], [x + w * 0.4, -h - 7], [x + w * 0.2, -h - 1]], { inflate: 5, ao: 1 }); }
        const lit = o.lit, dx = Math.round(x + w * (o.door || 0.62)), G = lit ? '#FFDF82' : '#8CCBF2';
        L.box(trim, dx - 2, -32, 21, 32); s._fill(ramp(o.doorHex || '#8A5232', { contrast: 1.1 }), dx, -30, dx + 17, 0, (a, b) => a > dx + 17 ? null : mod(Math.floor(a - dx), 5) === 0 ? 2.4 : 4); s.ball(GOLD, dx + 14, -14, 1.5); L.box(ramp(G), dx + 4, -26, 9, 8, { flat: 1 });
        const ww = Math.min(26, dx - x - 16); if (ww > 10) { L.window(x + 8, -34, ww, 18, { glass: G, frame: trim }); L.box('#C87A4A', x + 5, -13, ww + 6, 4); for (let i = 0; i < ww / 4; i++) s.ball(ramp(['#FF8FB0', '#FFE36B', '#FF6A6A', '#FFFFFF'][Math.floor(hash(i, seed) * 4)]), x + 7 + i * 4.4, -14.6, 2, 1.8, { ao: 0.3 }); }
        s.ball(ramp(trim), x + w / 2, -h - rh * 0.5, 7, 7); s.ball(ramp(G), x + w / 2, -h - rh * 0.5, 5, 5, { ao: 0.6 }); L.box(trim, x + w / 2 - 0.5, -h - rh * 0.5 - 5, 1, 10, { flat: 1, ao: 0 });
    };
    const mushroom = (L, x, h, hex) => { L.s.limb(ramp('#FFF0DC', { contrast: 0.8 }), x, 0, h * 0.18, x, -h * 0.6, h * 0.14); const C = ramp(hex, { contrast: 1.1 }); L.s.ball(C, x, -h * 0.58, h * 0.5, h * 0.42, { ao: 1, cut: (a, b) => b < -h * 0.5 }); for (const [a, b] of [[-0.24, -0.72], [0.1, -0.86], [0.28, -0.64]]) L.s.ball(WHITE, x + a * h, b * h, h * 0.08 + 0.6, h * 0.07 + 0.6, { ao: 0, onRamp: C }); };
    const balloon = (L, x, y, hex) => { L.s.line(WHITE, 3, x, y, x + 2, y + 30); L.s.ball(ramp(hex, { contrast: 1.1 }), x, y - 8, 7, 8.6); };
    const flag = (L, x, h, hex, k = 1) => { L.box('#C8CCE0', x - 1, -h, 3, h); L.s.ball(GOLD, x + 0.5, -h - 2, 2.4); const F = ramp(hex, { contrast: 1.1 }); L.s._fill(F, x + 2, -h + 1, x + 2 + 26 * k, -h + 20, (a, b) => { const q = (a - x) * 0.3, y = -h + 3 + Math.sin(q) * 1.6; return b < y || b > y + 13 ? null : 4 + Math.cos(q) * 1.2; }); };
    const crystal = (L, x, y, h, a, hex, down) => { const C = ramp(hex, { contrast: 1.2 }), d = down ? 1 : -1, w = h * 0.2, tx = x + Math.sin(a) * h, ty = y + d * Math.cos(a) * h; L.s.blob(C, [[x - w, y, 1], [x - w + Math.sin(a) * h * 0.7, y + d * h * 0.7, 1], [tx, ty, 1], [x + w + Math.sin(a) * h * 0.7, y + d * h * 0.7, 1], [x + w, y, 1]], { sharp: 1, inflate: w * 0.8 }); L.s.tone(1.8, x - w * 0.3, y + d * 2, x - w * 0.3 + Math.sin(a) * h * 0.66, y + d * h * 0.68, { onRamp: C }); L.s.tone(-1, x + w * 0.4, y + d * 2, x + w * 0.4 + Math.sin(a) * h * 0.66, y + d * h * 0.66, { onRamp: C }); };
    const cane = (L, x, h, k = 1) => { const W = WHITE, R = ramp('#E8384E'); const st = (a, b) => mod(Math.floor(b + a * 0.6), 10) < 5; const seg = (r, f) => { L.s._fill(r, x - 4, -h, x + 4, 0, (a, b) => Math.abs(a - x) > 3.6 || !f(a, b) ? null : 4.6 - (a - x) * 0.4, { ao: 0.4 }); L.s._fill(r, x - 4 - 20, -h - 14, x + 24, -h + 1, (a, b) => { const q = Math.hypot(a - x - k * 8, b + h); return b > -h || q < 4.6 || q > 11.6 || !f(a, b) ? null : 4.4 - (q - 8) * (b + h < 0 ? -0.3 : 0.3); }, { ao: 0.2 }); }; seg(W, () => true); seg(R, st); };
    const lollytree = (L, x, h, a, b) => { L.s.limb(WHITE, x, 0, 2.4, x, -h, 2.2); const C = ramp(a, { contrast: 1.1 }), r = h * 0.32; L.s.ball(C, x, -h - r * 0.4, r, r, { flat: 0.55 }); L.s._fill(ramp(b), x - r, -h - r * 1.5, x + r, -h + r, (px, py) => { const u = px - x, v = py + h + r * 0.4, q = Math.hypot(u, v); return mod(Math.atan2(v, u) / GFX_TAU * 2 + q / (r * 0.7), 1) < 0.42 ? 4.8 - (u + v) * 0.05 : null; }, { onRamp: C, ao: 0 }); };
    const torch = (L, x, h) => { L.box('#6A4A3A', x - 1.5, -h, 4, h); L.box('#8A94B0', x - 4, -h - 4, 9, 5); L.s.blob(ramp('#FF7A1E'), [[x - 4, -h - 4], [x - 4, -h - 10], [x - 1, -h - 18, 1], [x + 3, -h - 12], [x + 5, -h - 4]], { inflate: 4, glow: 1 }); L.s.blob(ramp('#FFE05A'), [[x - 2, -h - 4], [x - 1, -h - 9], [x + 1, -h - 13, 1], [x + 3, -h - 5]], { inflate: 3, glow: 1, ao: 0, lift: 1 }); };
    const deadtree = (L, x, h, hex = '#4A3450', k = 1) => { const T = ramp(hex, { contrast: 1.1 }), s = L.s; s.limb(T, x, 0, 5, x + 4 * k, -h * 0.5, 3.4); s.limb(T, x + 4 * k, -h * 0.5, 3.4, x - 2 * k, -h, 1); s.limb(T, x + 4 * k, -h * 0.5, 2.4, x + 20 * k, -h * 0.82, 0.8); s.limb(T, x + 2 * k, -h * 0.36, 2.2, x - 16 * k, -h * 0.62, 0.8); s.limb(T, x + 13 * k, -h * 0.68, 1.4, x + 24 * k, -h * 0.62, 0.6); };
    const barrel = (L, x, hex = '#A86A3E') => { const B = ramp(hex, { contrast: 1.1 }); L.s._fill(B, x - 9, -20, x + 9, 0, (a, b) => { const w = 7.4 + Math.sin((b + 20) / 20 * Math.PI) * 1.6; return Math.abs(a - x) > w ? null : 4.8 - (a - x) * 0.2 + (mod(Math.floor(a - x + 20), 4) === 0 ? -0.8 : 0); }); for (const y of [-16, -5]) L.s._fill(ramp('#8A94B0'), x - 9, y, x + 9, y + 2, a => Math.abs(a - x) > 8.6 ? null : 4.6 - (a - x) * 0.2, { ao: 0.6 }); };

    const sign = (L, str, x, y, hex, o = {}) => { const w = Txt.width(str, 'b') + 14; L.box(hex, x - w / 2, y, w, 19); L.box('#FFFFFF', x - w / 2 + 2, y + 2, w - 4, 1, { flat: 1, ao: 0 }); L.text(str, x, y + 4, { font: 'b', color: o.color || '#FFFFFF', line: o.line || '#2A1430' }); };

    // ---------- 스테이지 배경 ----------
    const forestTheme = p => ({
        sky: p.sky, floor: p.floor, clouds: p.clouds || '#FFFFFF', sun: p.sun, ambient: p.ambient, tint: p.tint, stars: p.stars, front: p.front,
        far: (L, W) => { peaks(L, W, p.m1, 96, 4, p.cap); hills(L, W, p.m2, 50, 5); }, farTint: [p.haze, 0.42],
        back: (L, W) => { for (let i = 0; i < 15; i++) pine(L, i * W / 15 + hash(i, 4) * 14, 84 + hash(i, 5) * 48, i % 2 ? p.t1 : p.t2); }, backTint: [p.haze, 0.26],
        near: (L, W) => { L.tree(40, 128, p.t3, 2); mushroom(L, 86, 22, '#F0483E'); mushroom(L, 100, 14, '#FFB03A'); L.bush(112, 54, p.bush, p.fl); L.tree(214, 108, p.t4); L.box('#9A6238', 262, -26, 5, 26); L.s.blob(ramp('#C08A4E'), [[246, -40, 1], [282, -40, 1], [290, -33, 1], [282, -26, 1], [246, -26, 1]], { sharp: 1, inflate: 2 }); L.text('ABC', 264, -39, { font: 'b', color: '#FFF6DC', line: '#5A3218' }); L.tree(340, 134, p.t3); L.bush(366, 48, p.bush, '#FFFFFF'); mushroom(L, 424, 18, '#B07AF0'); L.tree(470, 100, p.t4); L.bush(500, 60, p.bush, p.fl); L.tree(588, 120, p.t3); mushroom(L, 620, 20, '#F0483E'); }
    });
    const beachTheme = p => ({
        sky: p.sky, floor: 'sand', sea: p.sea, clouds: p.clouds, sun: p.sun, bigSun: p.bigSun, tint: p.tint, ambient: p.ambient, seaTop: 0.6, front: 'shell',
        near: (L, W) => {
            const s = L.s; palm(L, 46, 104, 1); palm(L, 330, 112, -1); palm(L, 500, 92, 1); palm(L, 604, 108, -1);
            const um = (x, c) => { s.limb(ramp('#F2EEE4'), x, 0, 1.4, x + 4, -58, 1.4); for (let i = -3; i <= 3; i++) s.ball(ramp(i % 2 ? '#FFFFFF' : c), x + 4 + i * 8, -49, 8, 15, { cut: (a, b) => b < -47 + Math.abs(i) * 0.4 && Math.hypot((a - x - 4) / 30, (b + 47) / 18) < 1, ao: 0.4 }); s.ball(ramp(c), x + 4, -66, 2, 2); }; um(150, '#F0483E'); um(420, '#3F8FE8');
            L.box('#FFE36B', 170, -7, 38, 7, { tex: stripes(6, -1) }); s.ball(ramp('#F0483E'), 232, -9, 9, 9, { ao: 0.5 }); s.tone(2, 228, -14, 228, -4); s.tone(2, 236, -14, 236, -4);
            L.box('#D8A468', 262, -34, 4, 34); L.box('#D8A468', 294, -34, 4, 34); sign(L, 'BEACH', 280, -48, '#3F8FE8');
            const B = ramp('#E8604A', { contrast: 1.1 }); s.blob(B, [[532, -16, 1], [586, -18, 1], [576, -2], [544, -2]], { inflate: 5 }); s.line(WHITE, 5, 536, -13, 582, -14); s.limb(ramp('#8A5A36'), 552, -18, 1.4, 540, -40, 1.2);
        }
    });
    const snowTheme = p => ({
        sky: p.sky, floor: 'snow', clouds: p.clouds, sun: p.sun, stars: p.stars, aurora: p.aurora, moon: p.moon, tint: p.tint, ambient: 'snow', front: 'snow',
        far: (L, W) => { peaks(L, W, '#8AA0D0', 130, 4, '#FFFFFF', 5); peaks(L, W, '#7A92C8', 84, 5, '#F4F8FF', 9); }, farTint: [p.haze, p.hz || 0.35],
        back: (L, W) => { for (let i = 0; i < 13; i++) if (i !== 4 && i !== 5) pine(L, i * W / 13 + hash(i, 4) * 14, 76 + hash(i, 5) * 40, '#4A8A7A', 1); cottage(L, 196, 78, 46, { wall: '#B4744A', roof: '#8A4A3A', trim: '#F2E8DC', snow: 1, lit: 1 }); }, backTint: [p.haze, 0.2],
        near: (L, W) => { pine(L, 40, 112, '#3A8A6A', 1); pine(L, 236, 92, '#3A8A6A', 1); pine(L, 470, 120, '#3A8A6A', 1); pine(L, 610, 86, '#3A8A6A', 1); const S = ramp('#F4F8FF', { contrast: 0.7 }); for (const [x, w] of [[90, 60], [300, 70], [530, 56], [170, 34], [400, 44]]) L.s.ball(S, x + w / 2, 2, w / 2, 13, { flat: 0.4 }); L.box('#9A6238', 140, -30, 4, 30); sign(L, 'SNOW', 142, -46, '#4B8BF0'); L.lampPost(380, 56, 1); fence(L, 410, 40, '#C8A078', 16); L.s.ball(S, 430, -17, 24, 4); }
    });
    const THEMES = {
        village: { sky: DAY, floor: 'village', clouds: '#FFFFFF', sun: 1, ambient: 'petal', front: 'grass', far: (L, W) => { hills(L, W, '#8CCBA0', 74, 4); hills(L, W, '#7CC084', 46, 5); }, farTint: ['#BFE6F4', 0.36],
            back: (L, W) => { cottage(L, 20, 82, 50, { wall: '#FFE9C8', roof: '#E8604A' }); L.tree(130, 88, '#6AAE46'); cottage(L, 164, 90, 54, { wall: '#D8ECF8', roof: '#4B7AC8', door: 0.68 }); L.tree(282, 96); cottage(L, 316, 80, 48, { wall: '#FBD8E4', roof: '#8A62C0' }); L.tree(424, 84, '#7CB84A'); cottage(L, 460, 92, 56, { wall: '#FFF4DC', roof: '#3FA088', brick: 0 }); L.tree(590, 92, '#6AAE46'); }, backTint: ['#CDEBF6', 0.16],
            near: (L, W) => { L.tree(30, 118); fence(L, 62, 108); flowers(L, 66, 100, ['#FF8FB0', '#FFFFFF', '#FFE36B'], 3); L.box('#E8485A', 196, -30, 12, 11); L.s.ball(ramp('#E8485A'), 202, -30, 6, 5); L.box('#8A5A3C', 200, -19, 4, 19); L.bush(224, 46, '#58A24A', '#FF9AC0'); L.lampPost(296, 58); L.tree(352, 108, '#6AAE46'); L.bench(388); flowers(L, 430, 60, ['#FFE36B', '#FF9A4A'], 6); fence(L, 500, 82); L.bush(592, 40, '#4C9A48', '#FFFFFF'); } },
        shops: { sky: DAY, floor: 'shops', clouds: '#FFFFFF', sun: 1, ambient: 'petal', far: (L, W) => city(L, W, ['#A8BCDC', '#B8C8E4', '#9CB2D8'], { min: 86, var: 62 }), farTint: ['#A8D8F4', 0.45],
            back: (L, W) => { const S = (x, w, h, wall, shop, sgn, roof, st) => L.building(x, w, h, { wall, trim: '#FFF6E6', style: st, shop, roof: roof && 'tile', roofHex: roof, sign: sgn, signY: -64, seed: x, win: 12, winH: 12, tank: !roof }); S(6, 100, 92, '#E8B49A', '#E8485A', '빵집', '#8A4A3A'); S(116, 96, 104, '#BFE0D8', '#FF8FC0', '사탕 가게'); S(222, 104, 88, '#F6DCA8', '#4B8BF0', '아이스크림', '#4B6AB8'); S(336, 92, 108, '#D8B8E8', '#F0A03A', '푸딩 카페'); S(438, 100, 90, '#C86A58', '#4FAE8A', '탁구장', '#3F6FA8', 'brick'); S(548, 86, 100, '#CFE0F0', '#B07AF0', '책방'); }, backTint: ['#CDE6F6', 0.12],
            near: (L, W) => { L.lampPost(26, 62); L.bench(70); L.bush(128, 34, '#58A24A', '#FF9AC0'); L.tree(214, 86, '#6AAE46'); L.lampPost(300, 62); L.box('#F6F2EA', 336, -22, 40, 22); L.box('#FF8FB8', 332, -46, 48, 8, { tex: stripes(6, 1.4) }); L.box('#C8CCE0', 338, -40, 2, 20); L.box('#C8CCE0', 372, -40, 2, 20); GFX.hash(1); for (let i = 0; i < 3; i++) L.s.ball(ramp(['#FF8FB0', '#FFF2D0', '#8AE0C8'][i]), 346 + i * 10, -24, 5, 5); L.tree(452, 80); L.bush(476, 40, '#4C9A48', '#FFE36B'); L.lampPost(560, 62); L.bench(588); } },
        forest: forestTheme({ sky: [[0, '#5AB0E8'], [0.6, '#B8E8E8'], [1, '#F0F8D8']], floor: 'forest', m1: '#7AA8B8', m2: '#6CB08A', haze: '#BCE4DC', t1: '#3E8A60', t2: '#4A9A62', t3: '#4FA04A', t4: '#6AAE46', bush: '#4C9A48', fl: '#FFE36B', sun: 1, ambient: 'leaf', front: 'grass' }),
        farm: { sky: DAY, floor: 'farm', clouds: '#FFFFFF', sun: 1, ambient: 'seed', front: 'grass', far: (L, W) => { hills(L, W, '#A8CC7A', 66, 4, (x, y) => mod(Math.floor(x * 0.5 + y), 8) < 3 ? 0.8 : 0); hills(L, W, '#C8C86A', 40, 5, (x, y) => mod(Math.floor(y), 5) < 2 ? -0.7 : 0.2); }, farTint: ['#CDE8F0', 0.3],
            back: (L, W) => { const s = L.s; for (const x of [96, 430]) { const T = ramp('#F2E8DC', { contrast: 0.9 }); s.blob(T, [[x - 20, 0, 1], [x - 13, -78, 1], [x + 13, -78, 1], [x + 20, 0, 1]], { sharp: 1, inflate: 9, tex: (a, b) => mod(b, 9) === 0 ? -0.8 : 0 }); s.ball(ramp('#C8503E'), x, -80, 17, 13, { cut: (a, b) => b < -76 }); L.box('#8A5232', x - 5, -20, 11, 20); L.box('#8CCBF2', x - 4, -52, 8, 9); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.5, c = Math.cos(a), n = Math.sin(a), cx = x, cy = -82; s.limb(ramp('#9A6238'), cx, cy, 1.4, cx + c * 46, cy + n * 46, 1); s.blob(ramp('#FFF6E6', { contrast: 0.8 }), [[cx + c * 12, cy + n * 12, 1], [cx + c * 46, cy + n * 46, 1], [cx + c * 46 - n * 11, cy + n * 46 + c * 11, 1], [cx + c * 12 - n * 9, cy + n * 12 + c * 9, 1]], { sharp: 1, inflate: 2 }); } s.ball(GOLD, x, -82, 3.4); }
                L.box('#C8483E', 214, -58, 104, 58, { tex: (a) => mod(a, 9) === 0 ? -0.8 : 0 }); s.blob(ramp('#8A5A4A'), [[204, -56, 1], [220, -84, 1], [266, -100, 1], [312, -84, 1], [328, -56, 1]], { sharp: 1, inflate: 5, tex: (a, b) => mod(b, 6) === 0 ? -0.9 : 0 }); L.box('#FFFFFF', 246, -40, 40, 40); L.box('#A83A34', 249, -37, 34, 37); s.line(WHITE, 5, 249, -37, 283, 0); s.line(WHITE, 5, 283, -37, 249, 0); L.box('#FFFFFF', 257, -78, 18, 14); L.box('#4A2A3A', 259, -76, 14, 10, { flat: 1 }); L.tree(30, 70, '#6AAE46'); L.tree(360, 82); L.tree(540, 90, '#7CB84A'); L.tree(606, 74); }, backTint: ['#D8ECE8', 0.14],
            near: (L, W) => { const sf = (x, h) => { const G = ramp('#4C9A48'), s = L.s; s.limb(G, x, 0, 1.4, x, -h, 1.2); s.ball(G, x - 5, -h * 0.4, 5, 2.4, { rot: 0.5 }); s.ball(G, x + 5, -h * 0.55, 5, 2.4, { rot: -0.5 }); for (let i = 0; i < 12; i++) s.ball(ramp('#FFC82E'), x + Math.cos(i / 12 * GFX_TAU) * 8, -h - 3 + Math.sin(i / 12 * GFX_TAU) * 8, 3.4, 3.4, { ao: 0.2 }); s.ball(ramp('#8A5232'), x, -h - 3, 6, 6); }; const hay = x => { const Y = ramp('#E8B848'); L.s.ball(Y, x, -15, 16, 15, { flat: 0.7 }); for (const r of [11, 7, 3]) for (let i = 0; i < 30; i++) L.s.tone(-1, x + Math.cos(i / 30 * GFX_TAU) * r, -15 + Math.sin(i / 30 * GFX_TAU) * r, x + Math.cos(i / 30 * GFX_TAU) * r, -15 + Math.sin(i / 30 * GFX_TAU) * r, { onRamp: Y }); };
                fence(L, 10, 90, '#C8A078', 20); sf(118, 44); sf(140, 54); sf(164, 40); hay(210); hay(238); L.tree(300, 104, '#7CB84A'); fence(L, 336, 100, '#C8A078', 20); sf(456, 50); sf(480, 42); sf(502, 56); hay(546); flowers(L, 570, 50, ['#FF8FB0', '#FFFFFF'], 4); } },
        beach: beachTheme({ sky: [[0, '#3E9CE8'], [0.5, '#8ED8F6'], [1, '#FFF0D8']], sea: ['#2E86D0', '#3A9ADA', '#4CB2E2', '#66C8E8', '#8ADCEC', '#B8EEF0'], clouds: '#FFFFFF', sun: 1, ambient: 'gull' }),
        lawn: { sky: DAY, floor: 'lawn', clouds: '#FFFFFF', sun: 1, ambient: 'petal', front: 'grass', far: (L, W) => { hills(L, W, '#8CC8A0', 46, 5); const M = ramp('#D8DCEC', { contrast: 0.8 }); L.s.blob(M, [[90, 0, 1], [93, -128, 1], [98, -142, 1], [103, -128, 1], [106, 0, 1]], { sharp: 1, inflate: 4 }); L.box('#D8DCEC', 290, -46, 110, 46); L.s.ball(M, 345, -46, 34, 38, { cut: (a, b) => b < -46 }); L.box('#D8DCEC', 340, -100, 10, 18); for (let i = 0; i < 9; i++) L.box('#EEF0FA', 296 + i * 12, -42, 4, 40); }, farTint: ['#BFE2F4', 0.4],
            back: (L, W) => { const s = L.s, wall = ramp('#F4F2F8', { contrast: 0.72 }); L.box(wall, 120, -74, 260, 74, { tex: (a, b) => mod(b, 6) === 0 ? -0.5 : 0 }); L.box('#FFFFFF', 112, -80, 276, 7); for (let i = 0; i < 46; i++) L.box('#FFFFFF', 116 + i * 6, -88, 3, 8, { ao: 0.2 }); L.box('#FFFFFF', 113, -90, 274, 3); for (const y of [-66, -34]) for (let i = 0; i < 10; i++) if (i < 3 || i > 6) L.window(132 + i * 24, y, 12, y < -50 ? 16 : 20, { glass: '#6FA6D8' }); L.box(wall, 206, -84, 88, 84); s.blob(ramp('#F4F2F8', { contrast: 0.8 }), [[198, -88, 1], [250, -116, 1], [302, -88, 1]], { sharp: 1, inflate: 5 }); L.box('#FFFFFF', 198, -89, 104, 5); s.ball(GOLD, 250, -99, 6, 6); for (let i = 0; i < 5; i++) L.column(208 + i * 18, 9, 80, '#FFFFFF'); L.box('#6A4A3A', 243, -30, 15, 30); L.box('#FFFFFF', 200, -4, 100, 4); L.box('#FFFFFF', 194, -2, 112, 2); flag(L, 250, 146, '#E8485A'); L.tree(76, 98); L.tree(420, 104, '#6AAE46'); L.tree(480, 86); L.tree(560, 100, '#4FA04A'); L.tree(20, 84, '#7CB84A'); L.tree(620, 90); }, backTint: ['#D8ECF6', 0.1],
            near: (L, W) => { L.bush(10, 90, '#4C9A48', '#FF6A8A'); L.lampPost(120, 60); flowers(L, 136, 60, ['#FF6A6A', '#FFFFFF', '#6A8AF0'], 2); L.bush(214, 70, '#4C9A48', '#FFFFFF'); flag(L, 306, 74, '#4B8BF0', 0.8); L.bush(332, 90, '#58A24A', '#FF6A8A'); L.lampPost(446, 60); L.bench(468); flowers(L, 516, 60, ['#FF6A6A', '#FFFFFF', '#6A8AF0'], 5); L.bush(586, 46, '#4C9A48', '#FFE36B'); } },
        park: { sky: [[0, '#5A9AF0'], [0.5, '#B0D8FA'], [1, '#FFE8F0']], floor: 'park', clouds: '#FFFFFF', sun: 1, ambient: 'balloon', far: (L, W) => { hills(L, W, '#A8CCE0', 50, 4); hills(L, W, '#98C4C8', 34, 6); }, farTint: ['#D0E8F8', 0.36],
            back: (L, W) => { const s = L.s, cx = 130, cy = -84; for (const k of [-1, 1]) s.limb(ramp('#8E9CC8'), cx, cy, 2.6, cx + k * 40, 0, 3); const M = ramp('#E8EEFA'); for (let i = 0; i < 90; i++) { const a = i / 90 * GFX_TAU; s.ball(M, cx + Math.cos(a) * 66, cy + Math.sin(a) * 66, 2, 2, { ao: 0 }); } for (let i = 0; i < 12; i++) { const a = i / 12 * GFX_TAU, x = cx + Math.cos(a) * 66, y = cy + Math.sin(a) * 66; s.line(M, 3, cx, cy, x, y); const C = ramp(['#FF5A7A', '#FFC23A', '#4BA3F0', '#6CC860', '#B07AF0', '#FF9A4A'][i % 6]); s.ball(C, x, y + 7, 8, 7, { cut: (a2, b2) => b2 > y + 5 }); s.ball(C, x, y + 3, 8.4, 4, { cut: (a2, b2) => b2 < y + 3 }); } s.ball(GOLD, cx, cy, 7, 7);
                const tent = (x, w, h, a, b) => { for (let i = 0; i < 8; i++) { const C = ramp(i % 2 ? a : b); s.blob(C, [[x + i * w / 8, -h * 0.5, 1], [x + w / 2 - 1 + i * 0.3, -h, 1], [x + (i + 1) * w / 8, -h * 0.5, 1]], { sharp: 1, inflate: 3, ao: 0.2 }); L.box(C, x + i * w / 8 + 1, -h * 0.5, w / 8 + 0.6, h * 0.5, { flat: 1, ao: 0.6 }); s.ball(C, x + (i + 0.5) * w / 8, -h * 0.5, w / 16 + 0.6, 4, { ao: 0.6, cut: (p, q) => q > -h * 0.5 }); } flag(L, x + w / 2, h + 14, '#FFC23A', 0.5); L.box('#4A2A4A', x + w / 2 - 9, -26, 18, 26, { flat: 1 }); }; tent(236, 116, 90, '#FFFFFF', '#E8485A');
                const R = ramp('#F0567A'), Y = ramp('#C8D0E8'); let py = -30; for (let i = 0; i <= 130; i++) { const x = 370 + i * 1.9, y = -56 - Math.sin(i * 0.09) * 34 - Math.sin(i * 0.05) * 16; if (i % 10 === 0) L.box(Y, x, y, 2, -y, { ao: 0.2 }); if (i) s.limb(R, x - 1.9, py, 1.8, x, y, 1.8, { ao: 0.3 }); py = y; } for (let k = 0; k < 3; k++) { const i = 62 + k * 7, x = 370 + i * 1.9, y = -56 - Math.sin(i * 0.09) * 34 - Math.sin(i * 0.05) * 16; s.ball(ramp(['#FFC23A', '#4BA3F0', '#6CC860'][k]), x, y - 6, 7, 5); } }, backTint: ['#DCECF8', 0.14],
            near: (L, W) => { L.lampPost(20, 62); balloon(L, 62, -56, '#FF5A7A'); balloon(L, 72, -64, '#FFC23A'); balloon(L, 82, -54, '#4BA3F0'); L.box('#F6F2EA', 56, -26, 34, 26); L.box('#E8485A', 52, -30, 42, 6, { tex: stripes(5, 1.6) }); L.bush(120, 50, '#58A24A', '#FF9AC0'); L.tree(206, 88, '#6AAE46'); fence(L, 240, 90, '#FFFFFF', 18); flowers(L, 244, 80, ['#FF8FB0', '#FFE36B', '#FFFFFF'], 8); L.lampPost(350, 62); L.bench(372); L.box('#4B8BF0', 440, -48, 36, 48); L.box('#FFC23A', 434, -56, 48, 9, { tex: stripes(6, 1.2) }); L.box('#2A2A5A', 446, -40, 24, 16, { flat: 1 }); sign(L, 'TICKET', 458, -72, '#E8485A'); L.bush(500, 50, '#58A24A', '#FFFFFF'); L.tree(590, 92); } },
        snow: snowTheme({ sky: [[0, '#6AA8E8'], [0.6, '#C0E0F8'], [1, '#FFFFFF']], clouds: '#FFFFFF', sun: 1, haze: '#D0E4F8' }),
        desert: { sky: [[0, '#3E8ADA'], [0.5, '#9AD0EE'], [1, '#FFE8B8']], floor: 'dune', clouds: '#FFF6E6', sun: 1, ambient: 'sand', front: 'dune', far: (L, W) => { hills(L, W, '#E8BC78', 34, 4, null, 2); const py = (x, w, h) => { const S = ramp('#E0AA62', { contrast: 1.1 }); L.s._fill(S, x - w, -h, x + w, 0, (a, b) => Math.abs(a - x) > w * (b + h) / h ? null : (a < x + w * 0.2 * (b + h) / h ? 4.6 : 2.6) + (mod(b, 7) === 0 ? -0.8 : mod(a + (Math.floor(b / 7) & 1) * 6, 12) === 0 ? -0.6 : 0), { ao: 0.8 }); }; py(120, 92, 104); py(246, 60, 68); py(400, 80, 90); }, farTint: ['#FFE2B0', 0.34],
            back: (L, W) => { const s = L.s; hills(L, W, '#E4AC60', 30, 5, null, 6); const bk = (x, y, w, h, hex, t) => { L.box(hex, x, y - h, w, h, { grad: 0.4 }); L.box('#FFF6DC', x + 4, y - h + 3, w - 4, h - 6, { flat: 1, tex: (a, b) => Math.floor(b) & 1 ? -1 : 0, ao: 0.5 }); L.box(hex, x, y - h, 6, h, { ao: 0.3 }); L.box(GOLD, x + 1, y - h + 4, 4, 2, { ao: 0 }); if (t) L.text(t, x + w / 2 + 2, y - h + Math.round(h / 2) - 7, { font: 'b', color: '#8A4A2A' }); }; bk(60, -8, 92, 22, '#C8483E', 'WORD'); bk(70, -30, 76, 20, '#3F7FD0'); bk(64, -50, 84, 22, '#4FA868', 'BOOK'); bk(260, -4, 96, 24, '#8C5AC8', 'STORY'); bk(272, -28, 72, 20, '#E8A23A'); bk(470, -6, 100, 22, '#3AA8A8', 'ABC'); bk(484, -28, 80, 22, '#D8584E'); bk(478, -50, 70, 20, '#4B6AC8'); for (const x of [30, 210, 400, 600]) s.ball(ramp('#E4AC60'), x, 2, 44, 16, { flat: 0.3 }); }, backTint: ['#FFE6B8', 0.18],
            near: (L, W) => { const ct = (x, h) => { const G = ramp('#4FAE5E', { contrast: 1.1 }), s = L.s; s.limb(G, x, 0, 7, x, -h, 6.6); s.limb(G, x - 5, -h * 0.4, 4, x - 16, -h * 0.46, 4); s.limb(G, x - 16, -h * 0.46, 4, x - 16, -h * 0.76, 3.8); s.limb(G, x + 5, -h * 0.3, 4, x + 15, -h * 0.36, 4); s.limb(G, x + 15, -h * 0.36, 4, x + 15, -h * 0.6, 3.8); for (let y = -h; y < -4; y += 6) for (const q of [-4, 0, 4]) s.tone(-0.8, x + q, y, x + q, y + 3, { onRamp: G }); s.ball(ramp('#FF7AB0'), x, -h - 7, 4, 3); }; ct(50, 62); ct(330, 74); ct(560, 56); const s = L.s; L.column(150, 18, 60, '#E8C890'); L.box('#E8C890', 212, -14, 40, 14); for (const [x, w] of [[96, 60], [280, 44], [420, 70], [600, 40]]) s.ball(ramp('#EDB868'), x + w / 2, 2, w / 2, 11, { flat: 0.4 }); const B = ramp('#FFF6DC'); s.ball(B, 446, -9, 10, 9); s.ball(INK, 442, -10, 2.4, 2.6); s.ball(INK, 450, -10, 2.4, 2.6); for (const x of [-16, 16]) s.limb(B, 446 + x * 0.6, -14, 2, 446 + x, -24, 1); L.box('#9A6238', 500, -32, 4, 32); sign(L, 'WATER 26km', 502, -48, '#C8703A'); } },
        city: { sky: [[0, '#0E1040'], [0.5, '#2E2A7A'], [0.85, '#7A4AA8'], [1, '#F08AB0']], floor: 'asphalt', clouds: '#4A4A90', stars: 1, moon: 1, ambient: 'spark', far: (L, W) => city(L, W, ['#4A4A8A', '#54509A', '#42427E'], { min: 100, var: 66, lit: 0.45 }), farTint: ['#5A4AA0', 0.32],
            back: (L, W) => { const n = (x, w, h, wall, sg, sh) => L.building(x, w, h, { wall, trim: '#8A8AC8', style: 'panel', lit: 0.62, win: 12, winH: 11, sign: sg, signHex: sh, signY: -h + 10, seed: x, ant: 1, tank: hash(x, 1) > 0.5, entry: 1 }); n(4, 96, 118, '#5A5AA0', 'CINEMA', '#C83A7A'); n(110, 84, 138, '#6A4A98'); n(204, 104, 112, '#4A6AA8', 'HOTEL', '#2A6AC8'); n(318, 80, 146, '#5A5AA0'); n(408, 100, 120, '#7A4A88', 'MUSIC', '#8A3AC8'); n(518, 104, 134, '#4A5A98', 'GAME', '#2A8A6A'); }, backTint: ['#4A3A90', 0.18],
            near: (L, W) => { for (const x of [30, 190, 350, 510]) L.lampPost(x, 66, 1); L.tree(96, 84, '#3E7A6A'); L.bush(130, 40, '#3A7060', '#FF9AC0'); L.bench(226); L.tree(296, 92, '#3E7A6A'); L.bush(396, 60, '#3A7060', '#8AE0FF'); L.box('#E8485A', 466, -46, 24, 46); L.box('#8CCBF2', 469, -40, 18, 30, { flat: 1, grad: -1 }); L.box('#FFFFFF', 464, -52, 28, 7); L.tree(580, 86, '#3E7A6A'); } },
        cave: { floor: 'cave', ambient: 'glow', wallBase: '#2E2460', front: 'crystal', wall: (L, W) => { const s = L.s, H = L.h; L.wall('#4A3C86', (x, y) => (hash(Math.floor((x + (Math.floor(y / 14) & 1) * 12) / 24), Math.floor(y / 14)) - 0.5) * 1.6 + (mod(y, 14) === 0 || mod(x + (Math.floor(y / 14) & 1) * 12, 24) === 0 ? -0.9 : 0), { grad: -1.4, base: 2.4 }); const R = ramp('#3A2E70', { contrast: 1.15 }); for (let i = 0; i < 26; i++) { const x = i * W / 26 + hash(i, 1) * 10, h = 24 + hash(i, 2) * 62; s.blob(R, [[x - 15, -H, 1], [x + 15, -H, 1], [x + 5, -H + h * 0.6], [x, -H + h, 1], [x - 5, -H + h * 0.6]], { inflate: 6 }); } for (let i = 0; i < 9; i++) { const x = i * W / 9 + 30 + hash(i, 3) * 20; crystal(L, x, -H + 6, 34 + hash(i, 4) * 24, (hash(i, 5) - 0.5) * 0.5, ['#7CE0F4', '#C88CF4', '#FF8FC8'][i % 3], 1); } for (let i = 0; i < 18; i++) { const x = i * W / 18 + hash(i, 6) * 14, h = 18 + hash(i, 7) * 34; s.blob(R, [[x - 17, 0, 1], [x - 5, -h * 0.6], [x, -h, 1], [x + 5, -h * 0.6], [x + 17, 0, 1]], { inflate: 6 }); } for (const x of [66, 190, 340, 470, 590]) { crystal(L, x, 0, 56, 0.05, '#7CE0F4'); crystal(L, x - 11, 0, 36, -0.4, '#C88CF4'); crystal(L, x + 12, 0, 40, 0.42, '#6AB0F8'); } for (const x of [130, 262, 410, 540]) { crystal(L, x, 0, 36, -0.15, '#FF8FC8'); crystal(L, x + 9, 0, 24, 0.4, '#FFC8E8'); mushroom(L, x + 28, 22, '#4AE0C8'); } } },
        cloud: { sky: [[0, '#4A7AE8'], [0.45, '#9ABCF8'], [0.8, '#E8D0FA'], [1, '#FFE6F0']], floor: 'cloud', clouds: '#FFFFFF', sun: 1, ambient: 'star', rainbow: 1, front: 'cloud', far: (L, W) => { const C = ramp('#D8D8FA', { contrast: 0.6 }); for (let i = 0; i < 14; i++) L.s.ball(C, i * W / 14 + hash(i, 5) * 16, 0, 34 + hash(i, 6) * 16, 26 + hash(i, 7) * 40, { ao: 0.2, flat: 0.5 }); }, farTint: ['#C8D0FA', 0.35],
            back: (L, W) => { const s = L.s, tw = (x, w, h, hex, r) => { s._fill(ramp(hex, { contrast: 0.8 }), x - w, -h, x + w, 0, (a, b) => Math.abs(a - x) > w ? null : 5 - (a - x + w) / w * 1.2 + (mod(b, 8) === 0 ? -0.4 : 0)); s.blob(ramp(r, { contrast: 1.1 }), [[x - w - 4, -h, 1], [x, -h - w * 2.6, 1], [x + w + 4, -h, 1]], { sharp: 1, inflate: 5 }); s.ball(GOLD, x, -h - w * 2.7, 2.6); s.ball(ramp('#6A7AC8'), x, -h + 16, 3.6, 5); L.box(ramp('#6A7AC8'), x - 3.6, -h + 16, 7, 6, { flat: 1, ao: 0 }); }; for (const X of [150, 460]) { tw(X - 34, 11, 74, '#FFF6FA', '#8A8AF0'); tw(X + 36, 11, 66, '#FFF6FA', '#8A8AF0'); L.box('#FFF2F8', X - 34, -56, 70, 56, { tex: (a, b) => mod(b, 8) === 0 ? -0.5 : 0 }); for (let i = 0; i < 6; i++) L.box('#FFF2F8', X - 32 + i * 12, -62, 7, 7); tw(X, 14, 92, '#FFFFFF', '#FF8FB8'); s.ball(ramp('#8A5AC0'), X, -14, 9, 14, { cut: (a, b) => b < 0 }); } const C = ramp('#F6F0FF', { contrast: 0.6 }); for (let i = 0; i < 26; i++) s.ball(C, i * W / 26 + hash(i, 3) * 10, 2, 22 + hash(i, 4) * 10, 12 + hash(i, 5) * 14, { ao: 0.3, flat: 0.5 }); }, backTint: ['#E0DCFC', 0.16],
            near: (L, W) => { const s = L.s, C = ramp('#FFFFFF', { contrast: 0.55 }); for (let i = 0; i < 20; i++) if (i % 5 !== 2) s.ball(C, i * W / 20 + hash(i, 1) * 14, 3, 18 + hash(i, 2) * 10, 10 + hash(i, 3) * 12, { ao: 0.4, flat: 0.4 }); for (const [x, y, c] of [[70, -70, '#FFD23E'], [240, -88, '#FF9AC8'], [410, -66, '#8AD8FF'], [560, -90, '#FFD23E']]) { s.line(WHITE, 4, x, y, x, -10); Mobs.star(s, ramp(c), x, y - 6, 12); s.dot(INK, 0, x - 3, y - 7); s.dot(INK, 0, x + 3, y - 7); s.line(INK, 1, x - 1, y - 4, x + 1, y - 4); } } },
        candy: { sky: [[0, '#FF9AC8'], [0.5, '#FFD0E0'], [1, '#FFF6E0']], floor: 'candy', clouds: '#FFF0F8', ambient: 'sugar', front: 'candy', far: (L, W) => { peaks(L, W, '#E8A8C8', 110, 4, '#FFFAF0', 4); hills(L, W, '#F8C0D8', 44, 5, null); }, farTint: ['#FFD8E8', 0.38],
            back: (L, W) => { const s = L.s, gh = (x, w, h, r) => { L.box('#C8844E', x, -h, w, h, { tex: (a, b) => hash(a >> 1, b >> 1) < 0.06 ? 0.8 : 0 }); s.blob(ramp('#A8643A'), [[x - 10, -h + 4, 1], [x + w / 2, -h - 44, 1], [x + w + 10, -h + 4, 1]], { sharp: 1, inflate: 5 }); const I = ramp('#FFFAF4', { contrast: 0.6 }); for (let i = 0; i <= 10; i++) { const t = i / 10, X = x - 10 + t * (w + 20), Y = -h + 4 - (1 - Math.abs(t - 0.5) * 2) * 48; s.ball(I, X, Y + 2, 6, 5, { ao: 0.6 }); } for (const [q, c] of [[0.3, '#FF5A7A'], [0.5, '#FFD23E'], [0.7, '#5AD0A0'], [0.42, '#8AB0FF'], [0.6, '#FF9A4A']]) s.ball(ramp(c), x + w * q, -h - 6 - (1 - Math.abs(q - 0.5) * 2) * 14, 3.6, 3.6); L.box('#FFFAF4', x + w / 2 - 10, -30, 20, 30); L.box(r, x + w / 2 - 8, -28, 16, 28); for (const X of [x + 8, x + w - 22]) L.window(X, -36, 14, 14, { glass: '#FFE9A0', frame: '#FFFAF4' }); }; gh(40, 84, 52, '#8A4A2A'); gh(340, 92, 56, '#E8485A'); for (const [x, h, a] of [[176, 88, '#8AE0C8'], [230, 70, '#FFB0CC'], [476, 84, '#FFE6A0'], [540, 96, '#C8A0F4']]) { const C = ramp(a, { contrast: 0.9 }); s.blob(ramp('#D89A52'), [[x - 24, -h * 0.4, 1], [x + 24, -h * 0.4, 1], [x + 14, 0, 1], [x - 14, 0, 1]], { sharp: 1, inflate: 4, tex: (p, q) => mod(p + q, 7) === 0 || mod(p - q, 7) === 0 ? -1 : 0 }); s.ball(C, x, -h * 0.46, 27, h * 0.2); s.ball(C, x + 2, -h * 0.66, 20, h * 0.17); s.ball(C, x - 1, -h * 0.84, 12, h * 0.14); s.ball(ramp('#E8344A'), x, -h - 3, 5, 5); } }, backTint: ['#FFE0EC', 0.14],
            near: (L, W) => { lollytree(L, 40, 66, '#FF6A8A', '#FFE36B'); cane(L, 100, 46); cane(L, 132, 46, -1); lollytree(L, 220, 78, '#4CB8F4', '#FFFFFF'); const s = L.s; for (const [x, c] of [[266, '#6CC860'], [286, '#FF5A7A'], [304, '#FFB03A']]) { const J = ramp(c, { contrast: 1.2 }); s.blob(J, [[x - 9, 0, 1], [x - 9, -10], [x, -17], [x + 9, -10], [x + 9, 0, 1]], { inflate: 6 }); s.tone(2, x - 5, -11, x - 3, -14, { onRamp: J }); } cane(L, 356, 52); lollytree(L, 420, 62, '#8AE07A', '#FFFFFF'); cane(L, 496, 44, -1); lollytree(L, 560, 72, '#C08CFF', '#FFE36B'); for (const x of [600, 618]) s.ball(ramp('#8A5232'), x, -6, 9, 7); } },
        volcano: { sky: [[0, '#2A1030'], [0.5, '#8A2A3A'], [0.85, '#F0703A'], [1, '#FFC86A']], floor: 'lava', clouds: '#6A3A48', ambient: 'ember', front: 'rock', far: (L, W) => { peaks(L, W, '#6A3A50', 90, 5, null, 2); const M = ramp('#7A4048', { contrast: 1.15 }), F = ramp('#FF8A2A'); for (const x of [150, 390]) { L.s._fill(M, x - 92, -128, x + 92, 0, (a, b) => { const t = (b + 128) / 128; return b < -128 || Math.abs(a - x) > 18 + 74 * t * t ? null : (a < x ? 4 : 2.4) + (hash(Math.floor(a / 6), Math.floor(b / 8)) - 0.5); }); L.s.ball(F, x, -127, 18, 4, { lift: 1.6, ao: 0 }); for (const [d, l] of [[-8, 60], [4, 92], [12, 44]]) for (let i = 0; i < l; i++) { const w = 2.6 - i / l * 1.4; L.s._fill(F, x + d - 6, -126 + i, x + d + 10, -125 + i, a => Math.abs(a - x - d - Math.sin(i * 0.12) * 4 - i * d * 0.02) < w ? 5 : null, { ao: 0 }); } } }, farTint: ['#C0483E', 0.3],
            back: (L, W) => { const s = L.s, R = ramp('#5A3444', { contrast: 1.15 }); for (let i = 0; i < 12; i++) { const x = i * W / 12 + hash(i, 1) * 20, h = 50 + hash(i, 2) * 66, w = 20 + hash(i, 3) * 14; s.blob(R, [[x - w, 0, 1], [x - w * 0.7, -h * 0.6], [x - 4, -h, 1], [x + w * 0.4, -h * 0.7, 1], [x + w * 0.8, -h * 0.4], [x + w, 0, 1]], { inflate: 7, tex: (a, b) => (hash(Math.floor(a / 5), Math.floor(b / 6)) - 0.5) * 0.9 }); } const F = ramp('#FF8A2A'); for (const x of [120, 330, 540]) { s._fill(F, x - 8, -70, x + 8, 0, (a, b) => Math.abs(a - x + Math.sin(b * 0.12) * 2) < 6 ? 4.6 + Math.sin(a * 1.2 + b * 0.3) : null); s.ball(F, x, 0, 22, 6, { lift: 1.4, ao: 0 }); } }, backTint: ['#8A2A3A', 0.24],
            near: (L, W) => { deadtree(L, 60, 82, '#4A2C38'); deadtree(L, 420, 90, '#4A2C38', -1); const s = L.s, R = ramp('#5E3A46', { contrast: 1.15 }), F = ramp('#FFA03A'); for (const [x, w, h] of [[130, 24, 30], [250, 34, 42], [350, 20, 24], [500, 30, 38], [600, 22, 26]]) { s.blob(R, [[x - w, 0, 1], [x - w * 0.8, -h * 0.6], [x - w * 0.1, -h], [x + w * 0.6, -h * 0.7], [x + w, 0, 1]], { inflate: 8 }); s.line(F, 5, x - w * 0.3, -h * 0.7, x, -h * 0.4, { onRamp: R }); s.line(F, 5, x, -h * 0.4, x - 3, -h * 0.1, { onRamp: R }); s.line(F, 5, x, -h * 0.4, x + w * 0.4, -h * 0.2, { onRamp: R }); } torch(L, 196, 44); torch(L, 550, 44); } },
        autumn: forestTheme({ sky: [[0, '#6A7AD0'], [0.5, '#F0A8A0'], [1, '#FFE6A8']], floor: 'autumn', m1: '#A87A98', m2: '#D08A5A', haze: '#F0C0A0', t1: '#C8703A', t2: '#D88A3A', t3: '#E8743A', t4: '#F0A83A', bush: '#B8642E', fl: '#FFE36B', clouds: '#FFE0D0', ambient: 'maple', front: 'maple' }),
        duskbeach: beachTheme({ sky: [[0, '#3A2A78'], [0.35, '#B04A8A'], [0.65, '#FF8A5A'], [1, '#FFD98A']], sea: ['#5A3A88', '#7A4A92', '#A85A90', '#D87888', '#F09A88', '#FFC8A0'], clouds: '#FFB08A', bigSun: 1, tint: ['#7A2A5A', 0.24], ambient: 'gull' }),
        aurora: snowTheme({ sky: [[0, '#0A1038'], [0.6, '#1E3A78'], [1, '#4A7AA8']], clouds: 0, stars: 2, aurora: 1, haze: '#2E4A8A', hz: 0.45, tint: ['#1E2A6A', 0.36] }),
        moon: { sky: [[0, '#05061C'], [0.6, '#141440'], [1, '#2E2A66']], floor: 'moon', clouds: 0, stars: 3, earth: 1, ambient: 'star', front: 'rock2', far: (L, W) => { const M = ramp('#6A6890'); hills(L, W, '#6A6890', 50, 5, (x, y) => hash(x >> 2, y >> 1) < 0.1 ? -0.8 : 0); for (const [x, y, r] of [[80, -18, 9], [220, -26, 12], [360, -16, 8], [430, -24, 7]]) L.s.ball(M, x, y, r * 1.4, r * 0.6, { lift: -1.2, ao: 0, onRamp: M }); }, farTint: ['#3A3870', 0.35],
            back: (L, W) => { const s = L.s, M = ramp('#9A96B8'); hills(L, W, '#9A96B8', 40, 5, (x, y) => hash(x >> 1, y >> 1) < 0.08 ? -0.8 : 0, 5); for (const [x, y, r] of [[50, -12, 11], [300, -16, 13], [470, -10, 9]]) { s.ball(M, x, y, r * 1.5, r * 0.6, { lift: -1.4, ao: 0, onRamp: M }); s.ball(M, x, y - r * 0.5, r * 1.5, r * 0.2, { lift: 1, ao: 0, onRamp: M }); } const x = 176, K = ramp('#F2F2FA', { contrast: 0.85 }), R = ramp('#E8485A'); for (const k of [-1, 1]) s.blob(R, [[x + k * 12, -44, 1], [x + k * 30, -12, 1], [x + k * 26, 0, 1], [x + k * 12, -14, 1]], { sharp: 1, inflate: 3 }); s.blob(K, [[x - 14, -12, 1], [x - 17, -60], [x, -112, 1], [x + 17, -60], [x + 14, -12, 1]], { inflate: 9 }); s.blob(R, [[x - 9.4, -88, 1], [x, -114, 1], [x + 9.4, -88, 1]], { inflate: 5 }); s.ball(ramp('#8A94B0'), x, -64, 9, 9); s.ball(ramp('#7CD0F6'), x, -64, 6.6, 6.6, { ao: 0.6 }); L.box('#E8485A', x - 14, -26, 28, 4); L.text('ABC-1', x, -44, { font: 'b', color: '#4A4A8A' }); const D2 = ramp('#C8D4F0', { contrast: 0.9 }); s.ball(D2, 400, -4, 34, 36, { cut: (a, b) => b < 0, tex: (a, b) => mod(a + b, 14) === 0 || mod(a - b, 14) === 0 ? -1 : 0 }); L.box('#8A94B0', 388, -18, 24, 18); s.limb(ramp('#C8CCE0'), 560, 0, 2, 560, -40, 2); s.ball(ramp('#E8ECF8'), 564, -48, 18, 12, { rot: -0.6 }); s.ball(ramp('#A8B4D0'), 568, -51, 13, 8, { rot: -0.6, ao: 0 }); s.limb(WHITE, 564, -48, 1, 580, -62, 1); }, backTint: ['#4A4888', 0.18],
            near: (L, W) => { const s = L.s, M = ramp('#A8A4BC', { contrast: 1.1 }); for (const [x, w, h] of [[40, 22, 20], [140, 16, 14], [260, 28, 26], [430, 20, 18], [590, 26, 22]]) s.blob(M, [[x - w, 0, 1], [x - w * 0.8, -h * 0.7], [x, -h], [x + w * 0.7, -h * 0.6], [x + w, 0, 1]], { inflate: 8 }); flag(L, 96, 56, '#4B8BF0', 0.8); L.box('#D8DCEC', 330, -22, 44, 14); for (const x of [336, 352, 368]) { s.ball(ramp('#4A4E70'), x, -6, 6, 6); s.ball(ramp('#8A94B0'), x, -6, 3, 3, { ao: 0 }); } s.limb(ramp('#C8CCE0'), 364, -22, 1, 364, -42, 1); s.ball(ramp('#E8ECF8'), 364, -44, 8, 4); L.box('#FFC23A', 334, -30, 14, 8); flag(L, 510, 50, '#E8485A', 0.8); } },
        castleroad: { sky: [[0, '#0C0828'], [0.5, '#3A1A60'], [0.85, '#8A3A7A'], [1, '#E0708A']], floor: 'dark', clouds: '#4A2A6A', stars: 1, moon: 1, ambient: 'ember', front: 'thorn', far: (L, W) => { hills(L, W, '#4A3470', 40, 5); const s = L.s, C = '#5A4488', x = 230, tw = (X, w, h) => { L.box(C, X - w, -h, w * 2, h, { tex: brickTex(9, 6, 0.6) }); s.blob(ramp('#7A3A78', { contrast: 1.1 }), [[X - w - 5, -h, 1], [X, -h - w * 2.8, 1], [X + w + 5, -h, 1]], { sharp: 1, inflate: 5 }); for (let y = -h + 10; y < -16; y += 24) L.box('#FFDF82', X - 2.5, y, 5, 9, { flat: 1, ao: 0.4 }); }; tw(x - 70, 12, 82); tw(x + 72, 12, 78); L.box(C, x - 70, -58, 142, 58, { tex: brickTex(9, 6, 0.6) }); for (let i = 0; i < 12; i++) L.box(C, x - 68 + i * 12, -64, 7, 7); tw(x - 34, 13, 104); tw(x + 36, 13, 98); tw(x, 17, 122); s.ball(ramp('#2A1440'), x, -14, 15, 22, { cut: (a, b) => b < 0 }); for (let k = -10; k <= 10; k += 5) s.line(ramp('#8A94B0'), 3, x + k, -32 + Math.abs(k), x + k, -1); flag(L, x, 184, '#E8485A', 0.6); }, farTint: ['#5A2A78', 0.24],
            back: (L, W) => { for (let i = 0; i < 9; i++) deadtree(L, i * W / 9 + 20 + hash(i, 2) * 16, 70 + hash(i, 1) * 50, '#4A3060', i % 2 ? 1 : -1); hills(L, W, '#3E2A5A', 20, 8); }, backTint: ['#4A2468', 0.26],
            near: (L, W) => { const st = (x) => { L.box('#7A6A9A', x - 9, -24, 18, 24, { tex: brickTex(9, 6) }); L.box('#9A8AB8', x - 11, -28, 22, 5); L.s.ball(ramp('#B8A8D0'), x, -38, 9, 9); for (const k of [-1, 1]) { L.s.limb(ramp('#B8A8D0'), x + k * 6, -44, 2.4, x + k * 10, -52, 0.6); L.s.ball(ramp('#FF5A5A'), x - 1 + k * 3.4, -39, 1.7, 1.7, { lift: 1.4, ao: 0 }); } }; torch(L, 40, 50); st(90); fence(L, 116, 90, '#6A5A8A', 26); torch(L, 230, 50); deadtree(L, 290, 86, '#3E2850'); L.box('#8A5A3C', 330, -36, 4, 36); sign(L, '간식 도둑 성', 332, -52, '#7A2A5A'); st(396); fence(L, 420, 80, '#6A5A8A', 26); torch(L, 520, 50); deadtree(L, 580, 78, '#3E2850', -1); } },
        throne: { floor: 'carpet', ambient: 'ember', wall: (L, W) => { const s = L.s, H = L.h; L.wall('#5A3E8E', brickTex(24, 12, 0.7), { base: 3, grad: -0.8 }); L.box('#3A2668', 0, -H, W, 12); L.box(GOLD, 0, -H + 12, W, 3); L.box('#3A2668', 0, -18, W, 18); L.box(GOLD, 0, -20, W, 3);
            const ban = (x, c, t) => { const B = ramp(c, { contrast: 1.1 }); s.blob(B, [[x - 17, -H + 22, 1], [x + 17, -H + 22, 1], [x + 17, -H + 92, 1], [x, -H + 80, 1], [x - 17, -H + 92, 1]], { sharp: 1, inflate: 3 }); L.box(GOLD, x - 20, -H + 19, 40, 4); Mobs.glyph(s, GOLD, t, x, -H + 50, 1.1); }; ban(120, '#C2284A', 'A'); ban(320, '#2E5AC8', 'B'); ban(520, '#2E8A5A', 'C');
            const win = x => { const G = ramp('#7A4AC8', { contrast: 1.1 }); L.box('#3A2668', x - 21, -128, 42, 84); s.ball(ramp('#3A2668'), x, -128, 21, 20); s.ball(G, x, -126, 17, 17, { ao: 0.4, cut: (a, b) => b < -124 }); L.box(G, x - 17, -126, 34, 78, { flat: 1, grad: -1.6 }); s.ball(ramp('#FFF2C8', { contrast: 0.6 }), x + 5, -112, 7, 7, { ao: 0 }); for (const k of [-6, 6]) L.box('#3A2668', x + k - 1, -140, 2, 92, { ao: 0 }); L.box('#3A2668', x - 17, -90, 34, 2, { ao: 0 }); L.box(GOLD, x - 24, -46, 48, 4); }; win(220); win(420); win(20);
            for (const x of [70, 270, 470, 590]) { L.column(x - 10, 20, H - 26, '#9A82C8'); torch(L, x + 24, 60); }
            // 훔친 간식 산더미
            const pile = (x, n) => { const C = ['#FF7EB4', '#DE9E52', '#4CB8F4', '#FFD66A', '#FF6A8A', '#C89AF4', '#8AE0C8']; for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) { const q = C[Math.floor(hash(i, r, x) * 7)], cx = x + (i - (n - r - 1) / 2) * 12, cy = -6 - r * 9; s.ball(ramp(q, { contrast: 1.1 }), cx, cy, 7, 6.6, { flat: 0.2 }); if (hash(i, r, 2) > 0.5) s.ball(ramp('#8A5232'), cx, cy, 2, 1.8, { ao: 0 }); else s.tone(2, cx - 3, cy - 3, cx - 1, cy - 4, {}); } }; pile(170, 5); pile(370, 4); pile(560, 4); } }
    };
    // [이름, 배경, 탈것, 장애물]
    const STAGES = [null,
        ['크림이네 동네', 'village', '', ['rock', 'cone', 'crate']], ['달콤 시장 거리', 'shops', '', ['crate', 'cone', 'crate']], ['초록 숲', 'forest', 'kiwi', ['log', 'rock', 'log']], ['바람개비 농장', 'farm', 'kiwi', ['crate', 'log', 'rock']], ['파도 해변', 'beach', 'kiwi', ['castle', 'rock', 'crate']],
        ['하얀 집 광장', 'lawn', 'house', ['cone', 'pencils', 'crate']], ['ABC 놀이공원', 'park', 'house', ['jelly', 'cone', 'crate']], ['눈꽃 산길', 'snow', 'house', ['snowman', 'log', 'snowman']], ['책 사막', 'desert', 'kiwi', ['cactus', 'books', 'rock']], ['별밤 도시', 'city', 'house', ['cone', 'crate', 'pencils']],
        ['수정 동굴', 'cave', 'kiwi', ['crystal', 'rock', 'crystal']], ['구름 다리', 'cloud', 'kiwi', ['jelly', 'pencils', 'books']], ['과자 나라', 'candy', 'house', ['jelly', 'crate', 'jelly']], ['용암 계곡', 'volcano', 'kiwi', ['lava', 'rock', 'lava']], ['단풍 숲', 'autumn', 'house', ['log', 'rock', 'books']],
        ['노을 해변', 'duskbeach', 'kiwi', ['castle', 'crate', 'rock']], ['오로라 설원', 'aurora', 'house', ['snowman', 'crystal', 'snowman']], ['달나라', 'moon', 'kiwi', ['rock', 'crystal', 'crate']], ['간식 도둑 성 앞', 'castleroad', 'house', ['pencils', 'books', 'lava']], ['대마왕의 방', 'throne', 'house', ['books', 'pencils', 'crate']]
    ];
    // 컷씬 전용
    THEMES.classroom = { floor: 'wood', wall: (L, W) => { const s = L.s, H = L.h; L.wall('#F6E9C8', null, { grad: -0.3 }); L.box('#A9C98E', 0, -24, W, 24, { tex: (x) => mod(x, 18) === 0 ? -1 : mod(x, 18) === 1 ? 0.7 : 0 }); L.box('#A9C98E', 0, -27, W, 4);
        L.box('#A86A40', 214, -132, 212, 92); L.box('#2F6B52', 219, -127, 202, 82, { grad: -0.5, tex: (x, y) => hash(x >> 2, y >> 1) < 0.06 ? 0.6 : 0 }); L.box('#A86A40', 224, -41, 192, 4); L.box('#FFFFFF', 250, -43, 9, 2); L.box('#FFC0D0', 266, -43, 8, 2);
        for (const x of [20, 72, 124, 454, 506, 558]) L.window(x, -124, 38, 54); for (const [x, t, c] of [[186, 'A', '#E8485A'], [186, 'B', '#4B8BF0']]) { const y = t === 'A' ? -120 : -86; L.box('#FFFFFF', x - 12, y, 24, 28); Mobs.glyph(s, ramp(c), t, x, y + 14, 0.8); }
        s.ball(ramp('#3A4468'), 616, -112, 13, 13); s.ball(WHITE, 616, -112, 11, 11); s.line(INK, 0, 616, -112, 616, -119); s.line(INK, 0, 616, -112, 621, -110); L.shelfBooks(18, -58, 120); L.shelfBooks(470, -58, 120); } };

    // ---------- 굽기 + 그리기 ----------
    const LOWER = 100;                                                     // 문제를 풀 때 화면을 내려다보므로 바닥을 이만큼 더 굽는다
    const cache = new Map();
    const key = (id, W, H, fy) => [id, W, H, fy].join();
    // 층을 하나씩 굽는 단계 목록 (한 번에 다 구우면 화면이 멈칫하므로 미리 나눠서 구울 수 있다)
    function* bakeSteps(id, W, H, fy) {
        const def = THEMES[id], LW = 640, b = { def, id }, inside = !!def.wall;
        if (def.sky) b.sky = gradCanvas(W, fy + 2, def.sky, { steps: 26 });
        b.floor = bakeFloor(def.floor, 256, Math.max(8, H - fy + LOWER)); yield;
        if (def.far) { const L = new Layer(480, Math.min(fy, 190)); def.far(L, 480); yield; b.far = L.bake({ outline: false, tint: def.farTint[0], tintAmt: def.farTint[1] }); yield; }
        if (def.back) { const L = new Layer(LW, Math.min(fy, 176)); def.back(L, LW); yield; b.back = L.bake({ tint: def.backTint && def.backTint[0], tintAmt: def.backTint && def.backTint[1] }); yield; }
        const f = def.wall || def.near;
        if (f) { const L = new Layer(LW, inside ? fy : Math.min(fy, 150)); f(L, LW); yield; b.near = L.bake({ outline: !inside }); yield; }
        if (def.front) b.front = frontStrip(def.front);
        if (def.tint) for (const c of [b.floor, b.near, b.back, b.front]) if (c) { const g = c.getContext('2d'); g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = def.tint[1]; g.fillStyle = def.tint[0]; g.fillRect(0, 0, c.width, c.height); g.restore(); }
        cache.set(key(id, W, H, fy), b);
        while (cache.size > 6) cache.delete(cache.keys().next().value);
        return b;
    }
    let job = null;
    function build(id, W, H, fy) {
        const k = key(id, W, H, fy), hit = cache.get(k); if (hit) { cache.delete(k); cache.set(k, hit); return hit; }
        const it = job && job.k === k ? job.it : bakeSteps(id, W, H, fy); job = null;
        let r; do r = it.next(); while (!r.done); return r.value;
    }
    // 다음 배경을 한 단계씩 미리 굽는다. 할 일이 남았으면 true
    function prepare(id, W, H, fy) {
        const k = key(id, W, H, fy); if (cache.has(k)) return false;
        if (!job || job.k !== k) job = { k, it: bakeSteps(id, W, H, fy) };
        if (job.it.next().done) { job = null; return false; } return true;
    }

    // 화면 맨 앞을 스치는 풀숲/눈더미
    const fronts = {};
    function frontStrip(kind) {
        const L = new Layer(480, 40), s = L.s, W = 480;
        const grass = hex => { const G = ramp(hex, { contrast: 1.2 }); for (let i = 0; i < 84; i++) { if (hash(Math.floor(i / 7), 3) < 0.42) continue; const x = i * W / 84 + hash(i, 1) * 4, h = 9 + hash(i, 2) * 14; s.limb(G, x, 2, 1.7, x + (hash(i, 5) - 0.4) * 8, -h, 0.5); } };
        const lumps = (hex, n, r, o = {}) => { const C = ramp(hex, { contrast: o.k || 0.8 }); for (let i = 0; i < n; i++) if (hash(i, 7) > 0.4) s.ball(C, i * W / n + hash(i, 1) * 10, 6, r * (0.8 + hash(i, 2) * 0.6), r * (0.55 + hash(i, 3) * 0.35), { flat: 0.3, ao: 0.6 }); };
        if (kind === 'grass') { grass('#4C9A48'); for (let i = 0; i < 9; i++) flowers(L, 20 + i * 53, 10, ['#FF8FB0', '#FFFFFF', '#FFE36B'], i); }
        else if (kind === 'maple') { grass('#B86A2E'); lumps('#E8843A', 16, 12, { k: 1.1 }); }
        else if (kind === 'thorn') { grass('#4A2E60'); for (let i = 0; i < 7; i++) deadtree(L, 30 + i * 68, 26, '#3A2450', i % 2 ? 1 : -1); }
        else if (kind === 'snow') lumps('#F4F8FF', 18, 22); else if (kind === 'cloud') lumps('#FFFFFF', 18, 22, { k: 0.6 }); else if (kind === 'dune') { lumps('#EDB868', 12, 26); }
        else if (kind === 'rock') lumps('#5A3444', 14, 18, { k: 1.1 }); else if (kind === 'rock2') lumps('#8A86A4', 14, 18, { k: 1.1 });
        else if (kind === 'shell') { lumps('#F2D69A', 12, 22); for (let i = 0; i < 6; i++) { const x = 40 + i * 78; Mobs.star(s, ramp(['#FF8A6A', '#FFB0CC', '#FFE36B'][i % 3]), x, -7, 7); } }
        else if (kind === 'candy') { lumps('#FFC8DC', 12, 18); for (let i = 0; i < 9; i++) s.ball(ramp(['#FF5A7A', '#6CC860', '#4CB8F4', '#FFC23A'][i % 4], { contrast: 1.2 }), 26 + i * 53, -4, 7, 7); }
        else if (kind === 'crystal') for (let i = 0; i < 8; i++) { const x = 30 + i * 60 + hash(i, 1) * 16; crystal(L, x, 2, 22, 0.1, ['#7CE0F4', '#C88CF4', '#FF8FC8'][i % 3]); crystal(L, x + 7, 2, 14, 0.5, '#8AB0FF'); }
        return L.bake();
    }

    function strip(g, c, scroll, y, W) { let x = -Math.round(mod(scroll, c.width)); for (; x < W; x += c.width) g.drawImage(c, x, y); }
    // 한 배경 그리기. fy: 바닥선. 바닥은 LOWER만큼 아래까지 이어진다
    function render(g, id, scroll, t, W, H, fy) {
        const b = build(id, W, H, fy), d = b.def;
        if (b.sky) {
            g.drawImage(b.sky, 0, 0);
            if (d.stars) { for (let i = 0; i < 70 * d.stars; i++) { const x = Math.floor(hash(i, 1) * W), y = Math.floor(hash(i, 2) * fy * 0.75), tw = Math.sin(t * 0.05 + i * 1.7); g.fillStyle = hash(i, 3) > 0.8 ? '#FFE9B0' : '#FFFFFF'; g.globalAlpha = 0.45 + tw * 0.35; g.fillRect(x, y, 1, 1); if (hash(i, 4) > 0.93) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); } } g.globalAlpha = 1; }
            if (d.aurora) aurora(g, t, W);
            if (d.rainbow) { const C = ['#FF7A8A', '#FFB05A', '#FFE66A', '#7AE08A', '#6AB8FF', '#B48AFF']; g.globalAlpha = 0.6; C.forEach((c, i) => { g.fillStyle = c; const R = W * 0.4 - i * 5; for (let x = -R; x <= R; x++) { const y = Math.sqrt(R * R - x * x) * 0.62, q = Math.abs(x) > R - 6 ? 9 : 4; g.fillRect(Math.round(W / 2 + x), Math.round(fy + 10 - y), 1, q); } }); g.globalAlpha = 1; }
            if (d.bigSun) { const sx = Math.round(W * 0.6), sy = Math.round(fy * 0.56); GFX.light(g, sx, sy, 100, '#FFB05A', 0.75); for (let y = -30; y < 30; y++) { if (y > 2 && (y % 8) < Math.floor(y / 9) + 1) continue; const w = Math.round(Math.sqrt(30 * 30 - y * y)); g.fillStyle = y < -10 ? '#FFF3BE' : y < 8 ? '#FFE28A' : '#FFC46A'; g.fillRect(sx - w, sy + y, w * 2, 1); } }
            if (d.moon) { const mx = W - 92, my = 62; GFX.light(g, mx, my, 54, '#8AA0FF', 0.5); g.drawImage(moon(), mx - 20, my - 20); }
            if (d.earth) { const e = earth(); GFX.light(g, W * 0.72, 76, 60, '#4A8AF0', 0.5); GFX.spr(g, e, W * 0.72, 76); }
            if (d.sun) { GFX.light(g, W * 0.8, 58, 60, '#FFF0B0', 0.7); g.drawImage(sun(), Math.round(W * 0.8) - 18, 40); }
            if (d.clouds) for (let i = 0; i < 5; i++) { const c = cloud(i, d.clouds), sp = W + 160; const x = mod(i * 143 + t * (0.06 + i * 0.015) - scroll * 0.08, sp) - 80; GFX.spr(g, c, x, 52 + (i * 37) % Math.max(20, fy * 0.34)); }
        }
        if (d.sea) sea(g, d.sea, scroll, t, W, fy);
        if (b.far) strip(g, b.far, scroll * 0.2, fy - b.far.height + 1, W);
        if (b.back) strip(g, b.back, scroll * 0.5, fy - b.back.height + 1, W);
        if (b.near) strip(g, b.near, scroll, fy - b.near.height, W);
        strip(g, b.floor, scroll, fy, W);
        if (!d.wall) { g.fillStyle = 'rgba(20,10,40,0.24)'; g.fillRect(0, fy, W, 2); }
    }
    // 캐릭터보다 앞에 그리는 것: 풀숲과 날리는 것들. by: 화면 아래쪽 바닥선
    function overlay(g, id, scroll, t, W, H, by) {
        const b = cache.get([...cache.keys()].find(k => k.startsWith(id + ',')) || ''), d = THEMES[id];
        if (b && b.front) strip(g, b.front, scroll * 1.35, by - 26, W);
        weather(g, d.ambient, scroll, t, W, H);
    }
    const PART = { petal: ['#FFC0DA', '#FFE4F0'], leaf: ['#8AD05A', '#C8E86A'], maple: ['#F0743A', '#FFB03A', '#D8483A'], seed: ['#FFFFFF', '#FFF6C8'], snow: ['#FFFFFF', '#E0F0FF'], sand: ['#FFE6B0', '#F0C478'], spark: ['#FFE36B', '#8AE0FF', '#FF9AC8'], glow: ['#8AF0FF', '#E0A0FF'], star: ['#FFF6B8', '#FFFFFF'], sugar: ['#FFFFFF', '#FF9AC8', '#8AD8FF'], ember: ['#FFB03A', '#FF6A2A'] };
    function weather(g, k, scroll, t, W, H) {
        if (k === 'gull') { g.fillStyle = '#FFFFFF'; for (let i = 0; i < 3; i++) { const x = Math.round(mod(i * 190 + t * 0.4 - scroll * 0.15, W + 40) - 20), y = Math.round(48 + i * 15 + Math.sin(t * 0.03 + i) * 4), f = Math.floor(t / 10 + i) % 2; g.fillRect(x - 5, y - (f ? 2 : 0), 3, 1); g.fillRect(x - 2, y - (f ? 1 : 0), 2, 1); g.fillRect(x, y, 2, 1); g.fillRect(x + 2, y - (f ? 1 : 0), 2, 1); g.fillRect(x + 4, y - (f ? 2 : 0), 3, 1); } return; }
        if (k === 'balloon') { for (let i = 0; i < 4; i++) { const y = mod(H * 1.2 - t * (0.3 + i * 0.07) - i * 90, H * 1.2) - 30, x = mod(i * 137 + 40 + Math.sin(t * 0.02 + i) * 8 - scroll * 0.3, W + 30) - 15; GFX.spr(g, balloonSpr(i), x, y); } return; }
        const C = PART[k]; if (!C) return; const up = k === 'ember' || k === 'glow' || k === 'star' ? -1 : 1, n = k === 'snow' ? 64 : 26;
        for (let i = 0; i < n; i++) {
            const v = 0.3 + hash(i, 4) * 0.5, x = mod(hash(i, 1) * W - scroll * (0.5 + v) + Math.sin(t * 0.02 + i) * 14 - t * (k === 'sand' ? 2 : 0.25), W + 10) - 5, y = mod(hash(i, 3) * H + t * v * up * (k === 'snow' ? 1.3 : 0.8), H);
            g.fillStyle = C[i % C.length]; const tw = up < 0 || k === 'spark' ? 0.5 + 0.5 * Math.sin(t * 0.08 + i * 2) : 1; if (tw < 0.15) continue; g.globalAlpha = tw; const s = k === 'snow' ? 1 + (i % 3 === 0) : 2; g.fillRect(Math.round(x), Math.round(y), s, k === 'petal' || k === 'maple' || k === 'leaf' ? (Math.floor(t / 14 + i) % 2) + 1 : k === 'sand' ? 1 : s);
        } g.globalAlpha = 1;
    }
    const bs = []; function balloonSpr(i) { if (!bs[i]) { const s = new Sculpt(24, 46, 12, 14); s.line(WHITE, 3, 0, 8, 1, 28); s.ball(ramp(['#FF5A7A', '#FFC23A', '#4BA3F0', '#6CC860'][i], { contrast: 1.1 }), 0, 0, 7.4, 9); s.dot(WHITE, 6, -3, -4); s.dot(WHITE, 6, -3, -3); bs[i] = s.bake(); } return bs[i]; }
    let _earth; function earth() { if (!_earth) { const s = new Sculpt(64, 64, 32, 32), B = ramp('#3F8FE8', { contrast: 1.1 }), G = ramp('#5AC060'); s.ball(B, 0, 0, 26, 26); for (const [x, y, a, b] of [[-9, -10, 9, 6], [-4, -3, 6, 7], [10, 6, 9, 7], [12, -12, 6, 4], [-10, 14, 7, 4]]) s.ball(G, x, y, a, b, { onRamp: B, ao: 0, flat: 0.6 }); for (const [x, y, w] of [[-14, 2, 10], [2, -18, 12], [4, 18, 9]]) s.limb(WHITE, x, y, 1.6, x + w, y - 1, 1.4, { ao: 0, on: 1 }); _earth = s.bake({ outline: false }); } return _earth; }
    function aurora(g, t, W) { g.save(); g.globalCompositeOperation = 'lighter'; for (const [k, c] of [[0, '#2AE0A0'], [1, '#4A8AF0'], [2, '#B05AE0']]) { g.fillStyle = c; for (let x = 0; x < W; x += 2) { const y = 40 + k * 14 + Math.sin(x * 0.013 + t * 0.008 + k * 2) * 16 + Math.sin(x * 0.03 + t * 0.012) * 6, h = 26 + Math.sin(x * 0.05 + k + t * 0.02) * 12; for (let j = 0; j < 4; j++) { g.globalAlpha = 0.17 * (4 - j) / 4; g.fillRect(x, Math.round(y - j * h / 4), 2, Math.round(h / 4)); } } } g.restore(); }
    let _sun, _moon;
    function sun() { if (!_sun) { const s = new Sculpt(37, 37, 18, 18); s.ball(ramp('#FFE27A', { contrast: 0.6 }), 0, 0, 13, 13, { flat: 0.6, lift: 0.8 }); _sun = s.bake({ outline: false }); } return _sun; }
    function moon() { if (!_moon) { const s = new Sculpt(41, 41, 20, 20), M = ramp('#FFF2C8', { contrast: 0.7 }); s.ball(M, 0, 0, 17, 17, { flat: 0.5, lift: 0.5 }); for (const [x, y, r] of [[-5, -4, 4], [6, 4, 3], [-2, 8, 2.4], [7, -7, 2]]) s.ball(M, x, y, r, r, { lift: -1.4, ao: 0, flat: 0.8 }); _moon = s.bake({ outline: false }); } return _moon; }
    function sea(g, C, scroll, t, W, fy) {
        const top = Math.round(fy * 0.6);
        for (let y = top; y < fy; y++) { const k = (y - top) / (fy - top); g.fillStyle = C[clamp(Math.floor(k * 6 + (y % 2 ? 0.3 : 0)), 0, 5)]; g.fillRect(0, y, W, 1); }
        g.fillStyle = '#FFFFFF';
        for (let i = 0; i < 46; i++) { const k = hash(i, 1), y = top + 2 + Math.floor(k * (fy - top - 6)), w = 3 + Math.floor(k * 12), x = mod(hash(i, 2) * W * 1.3 - scroll * (0.15 + k * 0.6) + Math.sin(t * 0.03 + i) * 5, W + 30) - 15, a = 0.35 + 0.35 * Math.sin(t * 0.05 + i * 2); if (a > 0.1) { g.globalAlpha = a; g.fillRect(Math.round(x), y, w, 1); } }
        g.globalAlpha = 1; const e = Math.round(Math.sin(t * 0.025) * 2); g.fillStyle = '#F4FFFF'; for (let x = 0; x < W; x += 4) g.fillRect(x, fy - 4 + e + Math.round(Math.sin(x * 0.09 + t * 0.03 - scroll * 0.09)), 4, 2);
    }

    return {
        STAGES, THEMES, cloud, render, overlay, prepare, weather, LOWER,
        name: n => STAGES[n][0], theme: n => STAGES[n][1], ride: n => STAGES[n][2], obstacles: n => STAGES[n][3],
        clear: () => { cache.clear(); job = null; }
    };
})();
