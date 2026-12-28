// ============================================================
// gfx-core.js - 도트 그래픽 엔진
//  - Display : 저해상도 캔버스(세로 약 270칸)를 정수배로 확대해 모든 도트 크기를 통일
//  - ramp    : 기준색 하나로 그림자(보라 쪽)~하이라이트(노랑 쪽) 7단계 색을 만든다
//  - Sculpt  : 구/캡슐/곡면 도형에 법선 기반 명암을 넣어 도트 스프라이트로 굽는다
//  - Txt     : 도트 폰트(Galmuri) 글자를 외곽선/그라데이션과 함께 캐싱해서 그린다
// ============================================================
'use strict';

const GFX = (() => {
    // ---------- 색 ----------
    const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
    const lerp = (a, b, t) => a + (b - a) * t;

    function hexToRgb(h) {
        const n = parseInt(h.slice(1), 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    const css = (c, a = 1) => a >= 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`;
    const toLin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    const toSrgb = v => {
        v = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
        return clamp(Math.round(v * 255), 0, 255);
    };
    function rgbToLch(rgb) {
        const r = toLin(rgb[0]), g = toLin(rgb[1]), b = toLin(rgb[2]);
        const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
        const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
        const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
        const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
        const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
        const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
        return [L, Math.hypot(A, B), Math.atan2(B, A)];
    }
    function lchToRgb(L, C, h) {
        const A = C * Math.cos(h), B = C * Math.sin(h);
        const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
        const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
        const s = (L - 0.0894841775 * A - 1.2914855480 * B) ** 3;
        return [
            toSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
            toSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
            toSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)
        ];
    }
    const mix = (a, b, t) => [0, 1, 2].map(i => Math.round(lerp(a[i], b[i], t)));
    const mixHex = (a, b, t) => css(mix(hexToRgb(a), hexToRgb(b), t));

    function hueToward(h, target, amt) {
        let d = target - h;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        return h + clamp(d, -amt, amt);
    }

    // 7단계 램프: 0(가장 어두움) ~ 4(기준색) ~ 6(하이라이트)
    const rampCache = new Map();
    function ramp(hex, o = {}) {
        const key = hex + JSON.stringify(o);
        if (rampCache.has(key)) return rampCache.get(key);
        const [L, C, H] = rgbToLch(hexToRgb(hex));
        const cool = 5.0, warm = 1.75;                    // 그림자=보라빛, 빛=노란빛
        const k = o.contrast === undefined ? 1 : o.contrast;
        const Ls = [0.40, 0.53, 0.68, 0.85, 1.0, 1.12, 1.24].map(v => 1 + (v - 1) * k);
        const Cs = [0.85, 0.98, 1.06, 1.05, 1.0, 0.86, 0.62];
        const hs = [0.42, 0.32, 0.2, 0.1, 0, 0.12, 0.24];
        const out = Ls.map((m, i) => {
            const h = i < 4 ? hueToward(H, cool, hs[i] * (o.shift === undefined ? 1 : o.shift)) : hueToward(H, warm, hs[i]);
            let c = C * Cs[i];
            if (i < 3) c = Math.max(c, 0.022);            // 무채색 그림자에도 색기를 남긴다
            return lchToRgb(clamp(L * m, 0.05, i === 6 ? 0.985 : 0.97), c, h);
        });
        const [r0, g0, b0] = out[0];
        out.line = mix([r0, g0, b0], [22, 12, 34], 0.62);  // 외곽선 색
        rampCache.set(key, out);
        return out;
    }

    // 램프의 소수 단계 색 (배경용 그라데이션)
    function rampAt(r, lev) {
        lev = clamp(lev, 0, 6);
        const i = Math.floor(lev), f = lev - i;
        return i >= 6 ? r[6] : mix(r[i], r[i + 1], f);
    }

    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16 - 0.5);
    const bayer = (x, y) => BAYER[((y & 3) << 2) | (x & 3)];

    // 고정 난수
    function rng(seed) {
        let s = (seed * 2654435761) >>> 0 || 1;
        return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    }
    const hash = (x, y = 0, z = 0) => {
        let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
        h = Math.imul(h ^ (h >>> 13), 1274126177);
        return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    };

    function makeCanvas(w, h) {
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
        const g = c.getContext('2d');
        g.imageSmoothingEnabled = false;
        return [c, g];
    }

    // ---------- 스프라이트 조각기 ----------
    // 조각할 때는 색 대신 (램프, 밝기)로 저장해 두고 마지막에 색으로 바꾼다.
    // 덕분에 겹친 부위의 그늘, 외곽선, 역광을 색이 탁해지지 않게 넣을 수 있다.
    const LX = -0.40, LY = -0.72, LZ = 0.57;        // 빛은 왼쪽 위에서 온다

    class Sculpt {
        // K: 같은 도형을 K배 해상도로 조각 (대화창 초상화용)
        constructor(w, h, ox = 0, oy = 0, K = 1) {
            w = Math.ceil(w); h = Math.ceil(h); ox = Math.round(ox); oy = Math.round(oy);
            this.w = w; this.h = h; this.ox = ox; this.oy = oy; this.K = K;
            const n = w * h;
            this.rid = new Int16Array(n).fill(-1);
            this.lev = new Float32Array(n);
            this.glow = new Uint8Array(n);
            this.stamp = new Int32Array(n);
            this.stampId = 0;
            this.ramps = [];
        }
        _r(r) {
            let i = this.ramps.indexOf(r);
            if (i < 0) { i = this.ramps.length; this.ramps.push(r); }
            return i;
        }
        // 픽셀 채우기 공통부. fn(px,py) -> 밝기(0~6) 또는 null
        _fill(r, x0, y0, x1, y1, fn, o = {}) {
            const { w, h, ox, oy, K } = this;
            const ri = this._r(r);
            const id = ++this.stampId;
            const ax = Math.max(0, Math.floor(x0 * K + ox)), bx = Math.min(w - 1, Math.ceil(x1 * K + ox));
            const ay = Math.max(0, Math.floor(y0 * K + oy)), by = Math.min(h - 1, Math.ceil(y1 * K + oy));
            const lift = o.lift || 0, tex = o.tex;
            for (let y = ay; y <= by; y++) {
                for (let x = ax; x <= bx; x++) {
                    let v = fn((x + 0.5 - ox) / K, (y + 0.5 - oy) / K);
                    if (v === null) continue;
                    const i = y * w + x;
                    if (o.on && this.rid[i] < 0) continue;             // 기존 그림 위에만
                    if (o.onRamp && (this.rid[i] < 0 || this.ramps[this.rid[i]] !== o.onRamp)) continue;
                    if (o.under && this.rid[i] >= 0) continue;         // 뒤에 깔기
                    v += lift;
                    if (tex) v += tex(x - ox, y - oy);
                    this.rid[i] = ri; this.lev[i] = v; this.stamp[i] = id;
                    this.glow[i] = o.glow ? 1 : 0;
                }
            }
            const ao = o.ao === undefined ? 1 : o.ao;
            const edge = o.edge || 0;
            if (o.under) return this;
            if (ao) {                                             // 위에 얹힌 부위가 아래로 그늘을 떨군다
                const st = this.stamp, y1b = Math.min(h - 1, by + 2), x1b = Math.min(w - 1, bx + 1);
                for (let y = Math.max(1, ay); y <= y1b; y++) for (let x = ax; x <= x1b; x++) {
                    const i = y * w + x;
                    if (st[i] === id || this.rid[i] < 0 || this.glow[i]) continue;
                    let a = 0;
                    if (st[i - w] === id) a = 1.25;
                    else if (y > 1 && st[i - 2 * w] === id) a = 0.6;
                    if (a < 0.5 && x > 0 && st[i - 1] === id) a = 0.55;
                    if (a) this.lev[i] -= a * ao;
                }
            }
            if (edge) for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) {
                const i = y * w + x, st = this.stamp;
                if (st[i] !== id) continue;
                const n = (j, ok) => ok && st[j] !== id && this.rid[j] >= 0;
                if (n(i - 1, x > 0) || n(i + 1, x < w - 1) || n(i - w, y > 0) || n(i + w, y < h - 1)) this.lev[i] -= edge;
            }
            return this;
        }
        static shade(nx, ny, nz) { return 1.35 + 4.35 * Math.max(-0.1, nx * LX + ny * LY + nz * LZ); }

        ball(r, cx, cy, rx, ry, o = {}) {
            ry = ry === undefined ? rx : ry;
            const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0);
            const m = Math.max(rx, ry) + 1;
            const flat = o.flat || 0;
            return this._fill(r, cx - m, cy - m, cx + m, cy + m, (x, y) => {
                const dx = x - cx, dy = y - cy;
                const u = (dx * c + dy * s) / rx, v = (-dx * s + dy * c) / ry;
                const d2 = u * u + v * v;
                if (d2 > 1) return null;
                if (o.cut && !o.cut(x, y)) return null;
                const nz = Math.sqrt(1 - d2 * (1 - flat));
                const nu = u * (1 - flat), nv = v * (1 - flat);
                return Sculpt.shade(nu * c - nv * s, nu * s + nv * c, nz);
            }, o);
        }
        limb(r, x0, y0, r0, x1, y1, r1, o = {}) {
            const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-6;
            const m = Math.max(r0, r1) + 1;
            return this._fill(r, Math.min(x0, x1) - m, Math.min(y0, y1) - m, Math.max(x0, x1) + m, Math.max(y0, y1) + m, (x, y) => {
                const t = clamp(((x - x0) * dx + (y - y0) * dy) / l2, 0, 1);
                const rr = r0 + (r1 - r0) * t;
                const nx = (x - x0 - dx * t) / rr, ny = (y - y0 - dy * t) / rr;
                const d2 = nx * nx + ny * ny;
                if (d2 > 1) return null;
                if (o.cut && !o.cut(x, y)) return null;
                return Sculpt.shade(nx, ny, Math.sqrt(1 - d2));
            }, o);
        }
        // 닫힌 곡선. pts: [x,y] 또는 [x,y,1](뾰족한 모서리)
        static curve(pts, sharp) {
            if (sharp) return pts.map(p => [p[0], p[1]]);
            const out = [], n = pts.length;
            for (let i = 0; i < n; i++) {
                const p1 = pts[i], p2 = pts[(i + 1) % n];
                const p0 = p1[2] ? p1 : pts[(i - 1 + n) % n], p3 = p2[2] ? p2 : pts[(i + 2) % n];
                const seg = clamp(Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 2), 2, 8);
                for (let k = 0; k < seg; k++) {
                    const t = k / seg, t2 = t * t, t3 = t2 * t;
                    const q = j => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3);
                    out.push([q(0), q(1)]);
                }
            }
            return out;
        }
        blob(r, pts, o = {}) {
            const P = Sculpt.curve(pts, o.sharp), n = P.length;
            let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
            for (const p of P) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
            const R = o.inflate === undefined ? 5 : o.inflate;
            return this._fill(r, x0, y0, x1, y1, (x, y) => {
                let inside = false, best = 1e9, sx = 0, sy = 0, sw = 0;
                for (let i = 0, j = n - 1; i < n; j = i++) {
                    const ax = P[j][0], ay = P[j][1], bx = P[i][0], by = P[i][1];
                    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
                    const ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey || 1e-6;
                    const t = clamp(((x - ax) * ex + (y - ay) * ey) / l2, 0, 1);
                    const qx = ax + ex * t - x, qy = ay + ey * t - y;
                    const d = Math.sqrt(qx * qx + qy * qy) + 1e-4;
                    if (d < best) best = d;
                    const w = Math.sqrt(l2) / (d * d * d * d);
                    sx += qx / d * w; sy += qy / d * w; sw += w;
                }
                if (!inside) return null;
                if (o.cut && !o.cut(x, y)) return null;
                if (R <= 0) return 4;
                const f = clamp(best / R, 0, 1);                       // 0=가장자리, 1=평평한 안쪽
                const tilt = (1 - f) * (o.bulge === undefined ? 0.95 : o.bulge);
                const nx = sx / sw * tilt, ny = sy / sw * tilt;
                return Sculpt.shade(nx, ny, Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny)));
            }, o);
        }
        // 도트 한 칸 / 선 (밝기 직접 지정)
        dot(r, lev, x, y, o = {}) {
            const K = this.K, bx = Math.round(x * K + this.ox), by = Math.round(y * K + this.oy), ri = this._r(r);
            for (let q = 0; q < K; q++) for (let p = 0; p < K; p++) {
                const px = bx + p, py = by + q;
                if (px < 0 || py < 0 || px >= this.w || py >= this.h) continue;
                const i = py * this.w + px;
                if (o.on && this.rid[i] < 0) continue;
                if (o.onRamp && (this.rid[i] < 0 || this.ramps[this.rid[i]] !== o.onRamp)) continue;
                this.rid[i] = ri; this.lev[i] = lev; this.glow[i] = 1; this.stamp[i] = this.stampId;
            }
            return this;
        }
        line(r, lev, x0, y0, x1, y1, o = {}) {
            const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * this.K));
            for (let i = 0; i <= n; i++) this.dot(r, lev, lerp(x0, x1, i / n), lerp(y0, y1, i / n), o);
            return this;
        }
        // 문자열 도트맵: key 문자 -> [램프, 밝기]
        map(rows, x, y, key, o = {}) {
            rows.forEach((row, r) => { for (let c = 0; c < row.length; c++) { const k = key[row[c]]; if (k) this.dot(k[0], k[1], x + c, y + r, o); } });
            return this;
        }
        // 기존 도트의 밝기만 조절 (주름, 결)
        tone(d, x0, y0, x1, y1, o = {}) {
            const K = this.K, n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * K));
            const seen = new Set();
            for (let i = 0; i <= n; i++) for (let q = 0; q < K; q++) {
                const px = Math.round(lerp(x0, x1, i / n) * K + this.ox), py = Math.round(lerp(y0, y1, i / n) * K + this.oy) + q;
                if (px < 0 || py < 0 || px >= this.w || py >= this.h) continue;
                const j = py * this.w + px;
                if (seen.has(j) || this.rid[j] < 0 || (o.onRamp && this.ramps[this.rid[j]] !== o.onRamp)) continue;
                seen.add(j); this.lev[j] += d;
            }
            return this;
        }
        // 다른 조각을 정수 위치에 합치기
        stampOn(src, dx, dy, o = {}) {
            dx = Math.round(dx + this.ox - src.ox); dy = Math.round(dy + this.oy - src.oy);
            const id = ++this.stampId;
            for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
                const i = y * src.w + x;
                if (src.rid[i] < 0) continue;
                const sx = o.flip ? src.w - 1 - x : x;
                const px = sx + dx, py = y + dy;
                if (px < 0 || py < 0 || px >= this.w || py >= this.h) continue;
                const j = py * this.w + px;
                this.rid[j] = this._r(src.ramps[src.rid[i]]); this.lev[j] = src.lev[i]; this.glow[j] = src.glow[i]; this.stamp[j] = id;
            }
            for (let y = 0; y < this.h - 1; y++) for (let x = 0; x < this.w; x++) {
                const i = y * this.w + x, j = i + this.w;
                if (this.stamp[i] === id && this.stamp[j] !== id && this.rid[j] >= 0) {
                    this.lev[j] -= 1.5; if (y + 2 < this.h && this.rid[j + this.w] >= 0 && this.stamp[j + this.w] !== id) this.lev[j + this.w] -= 0.8;
                }
            }
            return this;
        }
        // 색으로 변환. outline: 외곽선, rim: 역광 색(hex), dither: 단계 경계 섞기
        bake(o = {}) {
            const { w, h, rid, lev, glow, ramps } = this;
            const [c, g] = makeCanvas(w, h);
            const im = g.createImageData(w, h), d = im.data;
            const dith = o.dither === undefined ? 0.42 : o.dither;
            const outline = o.outline !== false;
            const rim = o.rim ? hexToRgb(o.rim) : null;
            const tint = o.tint ? hexToRgb(o.tint) : null, ta = o.tintAmt || 0;
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
                const i = y * w + x, k = i * 4;
                let col = null;
                if (rid[i] >= 0) {
                    const v = glow[i] ? Math.round(lev[i]) : Math.round(lev[i] + bayer(x, y) * dith);
                    col = ramps[rid[i]][clamp(v, 0, 6)];
                    if (rim && !glow[i]) {
                        const L = x > 0 ? rid[i - 1] : -1, U = y > 0 ? rid[i - w] : -1;
                        if (L < 0) col = mix(col, rim, 0.55); else if (U < 0) col = mix(col, rim, 0.3);
                    }
                } else if (outline) {
                    let best = -1;
                    if (y > 0 && rid[i - w] >= 0) best = rid[i - w];
                    else if (y < h - 1 && rid[i + w] >= 0) best = rid[i + w];
                    else if (x > 0 && rid[i - 1] >= 0) best = rid[i - 1];
                    else if (x < w - 1 && rid[i + 1] >= 0) best = rid[i + 1];
                    if (best >= 0) col = ramps[best].line;
                }
                if (!col) continue;
                if (tint) col = mix(col, tint, ta);
                d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255;
            }
            g.putImageData(im, 0, 0);
            c.ox = this.ox; c.oy = this.oy;
            return c;
        }
    }

    // 스프라이트 그리기: (x,y)가 기준점(발밑)
    function spr(g, c, x, y, flip) {
        x = Math.round(x); y = Math.round(y);
        if (flip) {
            g.save(); g.translate(x, 0); g.scale(-1, 1);
            g.drawImage(c, -c.ox, y - c.oy);
            g.restore();
        } else g.drawImage(c, x - c.ox, y - c.oy);
    }
    // 단색 실루엣 (피격 번쩍임, 역광 장면)
    const silCache = new WeakMap();
    function silhouette(c, color) {
        let m = silCache.get(c);
        if (!m) silCache.set(c, m = {});
        if (m[color]) return m[color];
        const [s, g] = makeCanvas(c.width, c.height);
        g.drawImage(c, 0, 0);
        g.globalCompositeOperation = 'source-in';
        g.fillStyle = color; g.fillRect(0, 0, s.width, s.height);
        s.ox = c.ox; s.oy = c.oy;
        return m[color] = s;
    }

    // 바닥 그림자 (디더 타원)
    const shadowCache = new Map();
    function shadow(g, x, y, rx, a = 0.42) {
        rx = Math.max(2, Math.round(rx));
        const ry = Math.max(1, Math.round(rx * 0.3));
        const key = rx + ',' + a;
        let c = shadowCache.get(key);
        if (!c) {
            const [cv, cg] = makeCanvas(rx * 2 + 1, ry * 2 + 1);
            for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) {
                const d = (i * i) / (rx * rx) + (j * j) / (ry * ry + 0.3);
                if (d > 1) continue;
                cg.fillStyle = `rgba(16,8,34,${d < 0.55 ? a : a * 0.62})`;
                cg.fillRect(i + rx, j + ry, 1, 1);
            }
            shadowCache.set(key, c = cv);
        }
        g.drawImage(c, Math.round(x) - rx, Math.round(y) - ry);
    }

    // 단계가 보이는 빛 덩어리 (additive)
    const lightCache = new Map();
    function light(g, x, y, r, hex, a = 1) {
        r = Math.max(2, Math.round(r));
        const key = r + hex;
        let c = lightCache.get(key);
        if (!c) {
            const [cv, cg] = makeCanvas(r * 2, r * 2);
            const im = cg.createImageData(r * 2, r * 2), rgb = hexToRgb(hex);
            for (let j = 0; j < r * 2; j++) for (let i = 0; i < r * 2; i++) {
                const d = Math.hypot(i - r + 0.5, j - r + 0.5) / r;
                if (d >= 1) continue;
                const v = clamp(Math.round((1 - d) * (1 - d) * 9 + bayer(i, j) * 0.9) / 9, 0, 1);
                const k = (j * r * 2 + i) * 4;
                im.data[k] = rgb[0]; im.data[k + 1] = rgb[1]; im.data[k + 2] = rgb[2]; im.data[k + 3] = v * 255;
            }
            cg.putImageData(im, 0, 0);
            if (lightCache.size > 160) lightCache.clear();
            lightCache.set(key, c = cv);
        }
        g.save();
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = clamp(a, 0, 1);
        g.drawImage(c, Math.round(x) - r, Math.round(y) - r);
        g.restore();
    }

    // 디더 그라데이션을 세로로 굽기. stops: [[위치0~1, hex], ...]
    function gradCanvas(w, h, stops, o = {}) {
        const [c, g] = makeCanvas(w, h);
        const im = g.createImageData(c.width, c.height), d = im.data;
        const st = stops.map(s => [s[0], hexToRgb(s[1])]);
        const steps = o.steps || 22;
        for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
            let t = y / Math.max(1, c.height - 1);
            t = clamp((Math.floor(t * steps + bayer(x, y) * 1.15 + 0.5)) / steps, 0, 1);
            let i = 0;
            while (i < st.length - 2 && t > st[i + 1][0]) i++;
            const f = clamp((t - st[i][0]) / (st[i + 1][0] - st[i][0] || 1), 0, 1);
            const k = (y * c.width + x) * 4;
            for (let q = 0; q < 3; q++) d[k + q] = lerp(st[i][1][q], st[i + 1][1][q], f);
            d[k + 3] = 255;
        }
        g.putImageData(im, 0, 0);
        return c;
    }

    return {
        clamp, lerp, hexToRgb, css, mix, mixHex, ramp, rampAt, bayer, rng, hash, makeCanvas, rgbToLch, lchToRgb,
        Sculpt, spr, silhouette, shadow, light, gradCanvas
    };
})();

// ============================================================
// 화면: 저해상도 버퍼 하나에 전부 그리고 CSS로 정수배 확대
// ============================================================
const Display = {
    canvas: null, g: null, W: 480, H: 270, scale: 2, turned: false, listeners: [],
    init(canvas) {
        this.canvas = canvas;
        this.g = canvas.getContext('2d', { alpha: false });
        this.resize();
        window.addEventListener('resize', () => this.resize());
        window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 120));
        if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    },
    // 게임은 언제나 가로 화면이다. 폰이나 태블릿을 세로로 들면 화면을 시계 방향으로 90도 눕혀 그리고,
    // 세로로 긴 PC 창에서는 가로 비율로 맞춰 가운데에 놓는다.
    coarse: () => !!window.matchMedia && matchMedia('(pointer: coarse)').matches,
    resize() {
        const box = this.canvas.parentElement.getBoundingClientRect();
        if (box.width < 2 || box.height < 2) return;
        const tall = box.height > box.width, turned = tall && this.coarse();
        const dpr = window.devicePixelRatio || 1;
        const cw = turned ? box.height : box.width, ch = turned ? box.width : tall ? box.width * 0.6 : box.height;
        const dw = Math.round(cw * dpr), dh = Math.round(ch * dpr);
        const s = Math.max(1, Math.round(Math.min(dh / 270, dw / 430)));
        const W = Math.ceil(dw / s), H = Math.ceil(dh / s), st = this.canvas.style;
        st.width = (W * s / dpr) + 'px';
        st.height = (H * s / dpr) + 'px';
        st.transform = turned ? `translate(${box.width}px, 0) rotate(90deg)` : tall ? `translate(0, ${Math.round((box.height - ch) / 2)}px)` : '';
        this.turned = turned;
        this.cssScale = s / dpr;
        if (W === this.W && H === this.H && this.canvas.width === W && this.canvas.height === H) return;
        this.W = W; this.H = H; this.scale = s;
        this.canvas.width = W; this.canvas.height = H;
        this.g.imageSmoothingEnabled = false;
        this.listeners.forEach(f => f(W, H));
    },
    onResize(f) { this.listeners.push(f); },
    toLocal(clientX, clientY) {
        const r = this.canvas.getBoundingClientRect();
        if (this.turned) return [(clientY - r.top) / r.height * this.W, (r.right - clientX) / r.width * this.H];
        return [(clientX - r.left) / r.width * this.W, (clientY - r.top) / r.height * this.H];
    }
};

// ============================================================
// 도트 텍스트
// ============================================================
const Txt = (() => {
    // 폰트별 도트가 정확히 맞는 크기 (갈무리는 정해진 크기에서만 칸이 맞는다)
    const FONTS = {
        r: { css: '12px G11', h: 12, base: 11 },
        b: { css: 'bold 12px G11B', h: 12, base: 11 },
        l: { css: '15px G14', h: 15, base: 14 },
        L: { css: '15px G14', h: 15, base: 14, fat: 1 }          // 큰 글씨의 굵은 판: 세로획을 2칸으로
    };
    const cache = new Map();
    let mg = null;

    function load() {
        if (!document.fonts || !document.fonts.load) return Promise.resolve();
        const jobs = Object.values(FONTS).map(f => document.fonts.load(f.css, '가A'));
        return Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, 4000))]).then(() => cache.clear(), () => {});
    }
    function measureCtx() {
        if (!mg) mg = GFX.makeCanvas(4, 4)[1];
        return mg;
    }
    function width(str, font = 'r') {
        const g = measureCtx();
        g.font = FONTS[font].css;
        return Math.ceil(g.measureText(str).width) + (FONTS[font].fat ? String(str).length : 0);
    }
    // 글자 스프라이트 생성. color: 문자열 또는 [위,...,아래] 그라데이션
    function make(str, o) {
        const f = FONTS[o.font || 'r'], s = o.scale || 1;
        const key = [str, o.font || 'r', s, String(o.color), o.line, o.shadow, o.bold].join('|');
        const hit = cache.get(key);
        if (hit) return hit;
        const w = width(str, o.font) + 2, h = f.h + 4;
        const t = document.createElement('canvas');
        t.width = w; t.height = h;
        const tg = t.getContext('2d', { willReadFrequently: true });
        tg.font = f.css; tg.textBaseline = 'alphabetic'; tg.fillStyle = '#fff';
        if (f.fat) { let x = 1; for (const ch of str) { tg.fillText(ch, x, f.base + 1); tg.fillText(ch, x + 1, f.base + 1); x += Math.round(tg.measureText(ch).width) + 1; } }
        else tg.fillText(str, 1, f.base + 1);
        const src = tg.getImageData(0, 0, w, h).data;
        const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && src[(y * w + x) * 4 + 3] > 110;
        const pad = o.line ? 1 : 0, sh = o.shadow ? 1 : 0;
        const W = (w + pad * 2) * s + sh * s, H = (h + pad * 2) * s + sh * s;
        const [c, g] = GFX.makeCanvas(W, H);
        const cell = (x, y, col) => { g.fillStyle = col; g.fillRect((x + pad) * s, (y + pad) * s, s, s); };
        const cols = Array.isArray(o.color) ? o.color : [o.color || '#fff'];
        if (sh) for (let y = -pad; y < h + pad; y++) for (let x = -pad; x < w + pad; x++) {
            let hit = on(x, y);
            if (!hit && pad) hit = on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) || on(x - 1, y - 1) || on(x + 1, y - 1) || on(x - 1, y + 1) || on(x + 1, y + 1);
            if (hit) { g.fillStyle = o.shadow; g.fillRect((x + pad) * s + s, (y + pad) * s + s, s, s); }
        }
        if (o.line) for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
            if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) || on(x - 1, y - 1) || on(x + 1, y - 1) || on(x - 1, y + 1) || on(x + 1, y + 1))) cell(x, y, o.line);
        }
        for (let y = 0; y < h; y++) {
            const ci = GFX.clamp(Math.floor((y - 1) / f.h * cols.length), 0, cols.length - 1);
            for (let x = 0; x < w; x++) if (on(x, y)) cell(x, y, cols[ci]);
        }
        const r = { c, w: W, h: H, tw: (w - 2) * s, th: f.h * s, pad: (pad + 1) * s };
        if (cache.size > 500) cache.clear();
        cache.set(key, r);
        return r;
    }
    // align: left|center|right. (x,y)는 글자 상단
    function draw(g, str, x, y, o = {}) {
        str = String(str);
        if (!str) return 0;
        const m = make(str, o);
        let dx = x - m.pad;
        if (o.align === 'center') dx = x - m.tw / 2 - m.pad;
        else if (o.align === 'right') dx = x - m.tw - m.pad;
        if (o.alpha !== undefined && o.alpha < 1) { g.save(); g.globalAlpha = Math.max(0, o.alpha); g.drawImage(m.c, Math.round(dx), Math.round(y - m.pad)); g.restore(); }
        else g.drawImage(m.c, Math.round(dx), Math.round(y - m.pad));
        return m.tw;
    }
    // 어절 단위 줄바꿈 (한 어절이 너무 길면 글자 단위)
    function wrap(str, maxW, font = 'r') {
        const out = [];
        for (const para of String(str).split('\n')) {
            let line = '';
            for (const word of para.split(' ')) {
                const t = line ? line + ' ' + word : word;
                if (width(t, font) <= maxW) { line = t; continue; }
                if (line) out.push(line);
                line = '';
                for (const ch of word) { if (width(line + ch, font) > maxW) { out.push(line); line = ''; } line += ch; }
            }
            out.push(line);
        }
        return out;
    }
    const GOLD = ['#FFF6C2', '#FFE36B', '#FFC02E', '#F08A12', '#B9540A'];
    const FIRE = ['#FFF0A8', '#FFC63A', '#FF8420', '#E8431C', '#A81C1C'];
    const ICE = ['#FFFFFF', '#D8F4FF', '#96D8FA', '#5AA4E8', '#3C6CC0'];
    const POISON = ['#F2FFC8', '#B8F25A', '#6CCB34', '#3B9A34', '#1E6434'];
    return { load, width, draw, wrap, make, GOLD, FIRE, ICE, POISON };
})();
