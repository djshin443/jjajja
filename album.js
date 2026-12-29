// 엔딩 앨범: 본 엔딩은 사진으로 남아 누르면 다시 볼 수 있고, 못 본 엔딩은 그림자와 여는 방법만 보인다.
// album.png는 실제 엔딩 장면을 원래 도트 크기로 오려 낸 것이다. 윗줄은 사진, 아랫줄은 그림자, 순서는 Endings.LIST와 같다
const Album = (() => {
    const { clamp, makeCanvas } = GFX;
    const PW = 132, PH = 66, COLS = 3, PER = 6;                          // 사진 한 장의 크기, 한 쪽에 붙이는 장수
    const img = new Image(); let photo = null, shade = null;
    img.onload = () => {
        const n = Math.floor(img.width / PW), [c, g] = makeCanvas(n * PW, PH); g.drawImage(img, 0, PH, n * PW, PH, 0, 0, n * PW, PH);
        g.globalCompositeOperation = 'source-in'; g.fillStyle = '#4A3E92'; g.fillRect(0, 0, n * PW, PH); shade = c; photo = img;
    };
    img.src = 'album.png?v=1';

    // 화면 크기에 맞춘 자리. 책 한 권에 사진이 세 장씩 두 줄로 들어간다
    function layout(W, H) {
        const w = Math.min(W - 8, 480), y = 27, h = H - y - 42, x = Math.round((W - w) / 2), gap = 6, cw = Math.floor((w - 20 - 8 - gap * (COLS - 1)) / COLS), room = Math.floor((h - 12 - 5) / 2), ch = Math.min(room, PH + 40);
        return { x, y, w, h, gap, cw, ch, x0: x + 20, y0: y + Math.round((h - ch * 2 - (room > ch ? 9 : 5)) / 2), dy: ch + (room > ch ? 9 : 5), pw: Math.min(PW, cw - 8), ph: Math.min(PH, ch - 34) };
    }
    const pages = n => Math.ceil(n / PER);

    // 가죽 표지, 겹쳐진 종이, 왼쪽 고리
    function book(g, q) {
        UI.panel(g, q.x, q.y, q.w, q.h, 'red', { flat: 1 });
        const x = q.x + 9, y = q.y + 5, w = q.w - 14, h = q.h - 10;
        g.fillStyle = '#B89A6A'; g.fillRect(x + 2, y + 2, w, h); g.fillStyle = '#E4D0A4'; g.fillRect(x + 1, y + 1, w, h); g.fillStyle = '#FFF4DA'; g.fillRect(x, y, w, h);
        g.fillStyle = '#F4E4C0'; for (let v = 0; v < h - 4; v += 6) for (let u = (v / 6 & 1) * 6 + 12; u < w - 2; u += 12) g.fillRect(x + u, y + v + 2, 2, 2);
        for (let v = y + 9; v < y + h - 8; v += 17) { g.fillStyle = '#6A4A3A'; g.fillRect(x + 3, v, 4, 4); g.fillStyle = '#5A6486'; g.fillRect(x - 6, v - 1, 11, 5); g.fillStyle = '#E8F0FF'; g.fillRect(x - 5, v, 9, 2); g.fillStyle = '#A8B4D4'; g.fillRect(x - 5, v + 2, 9, 1); }
    }

    // 사진 한 장. e: { name, how, got, gold }
    function card(g, e, i, x, y, q, t) {
        const { cw, ch, pw, ph } = q, cx = x + (cw >> 1), px = x + ((cw - pw) >> 1), py = y + 4;
        g.fillStyle = 'rgba(90,50,20,0.28)'; g.fillRect(x + 2, y + 2, cw, ch); g.fillStyle = e.got ? e.gold ? '#E8961E' : '#C8B48A' : '#A89CC8'; g.fillRect(x, y, cw, ch); g.fillStyle = e.got ? e.gold ? '#FFF0B0' : '#FFFFFF' : '#E8E2F6'; g.fillRect(x + 1, y + 1, cw - 2, ch - 2);
        g.fillStyle = '#2A1E3A'; g.fillRect(px - 1, py - 1, pw + 2, ph + 2);
        const sx = i * PW + ((PW - pw) >> 1), sy = (PH - ph) >> 1;
        if (e.got && photo) g.drawImage(photo, sx, sy, pw, ph, px, py, pw, ph);
        else {
            g.fillStyle = '#1E1848'; g.fillRect(px, py, pw, ph); g.fillStyle = '#6A5EB0'; for (let k = 0; k < 9; k++) g.fillRect(px + (k * 47 + i * 29) % (pw - 2) + 1, py + (k * 23 + i * 17) % (ph >> 1) + 1, 1, 1);
            if (shade) g.drawImage(shade, sx, sy, pw, ph, px, py, pw, ph);
            Txt.draw(g, '?', cx, py + (ph >> 1) - 16, { font: 'L', scale: 2, align: 'center', color: Txt.GOLD, line: UI.INK });
        }
        // 붙여 놓은 테이프
        g.fillStyle = 'rgba(255,214,96,0.85)'; g.fillRect(cx - 12, y - 3, 24, 6); g.fillStyle = 'rgba(255,246,196,0.9)'; g.fillRect(cx - 12, y - 3, 24, 1);
        if (e.got) {
            const bx = px + pw - 11, by = py + ph - 11, up = (t >> 4) % 6 === i % 6 ? 1 : 0, c = UI.disc(8, '#F0405A'); g.drawImage(c, bx - 9, by - 9 - up); g.fillStyle = '#FFFFFF'; for (let k = 0; k < 6; k++) g.fillRect(bx - 2 + k, by - 5 + Math.ceil(k * 0.9) - up, 1, 11 - Math.ceil(k * 0.9) * 2);
        }
        const ty = py + ph + 3 + Math.max(0, (ch - ph - 34) >> 1), name = e.got ? e.name : '? ? ?', f = Txt.width(name, 'b') > cw - 4 ? 'r' : 'b';
        Txt.draw(g, name, cx, ty, { font: f, align: 'center', color: e.got ? '#3A2458' : '#8478B4' }); Txt.draw(g, e.how, cx, ty + 13, { font: 'r', align: 'center', color: e.got ? '#B02848' : '#3E3070' });
    }

    // A: { page, age, dir }, list: [{ id, name, how, got, gold }], on: { play(id), turn(d), close } 또는 null
    function draw(g, W, H, t, A, list, on) {
        g.fillStyle = '#1C1640'; g.fillRect(0, 0, W, H); g.fillStyle = '#2A2258'; for (let y = 0; y < H; y += 8) for (let x = (y >> 3 & 1) * 6; x < W; x += 12) g.fillRect(x, y + 3, 2, 2);
        const q = layout(W, H), n = pages(list.length), got = list.filter(e => e.got).length, first = A.page * PER, off = A.age < 9 ? Math.round((9 - A.age) * (9 - A.age) * 0.9) * A.dir : 0;
        const w1 = Txt.draw(g, '엔딩 앨범', q.x + 4, 6, { font: 'L', color: Txt.GOLD, line: UI.INK }); Txt.draw(g, `${got}/${list.length}`, q.x + 12 + w1, 6, { font: 'L', color: '#FFFFFF', line: UI.INK });
        Txt.draw(g, got ? '사진을 누르면 다시 볼 수 있어요' : '엔딩을 보면 여기에 사진이 붙어요', q.x + q.w - 4, 9, { font: 'r', align: 'right', color: '#D8D0F8', line: UI.INK });
        book(g, q); g.save(); g.beginPath(); g.rect(q.x + 18, q.y + 5, q.w - 23, q.h - 10); g.clip();
        list.slice(first, first + PER).forEach((e, k) => {
            const x = q.x0 + (k % COLS) * (q.cw + q.gap), y = q.y0 + Math.floor(k / COLS) * q.dy; card(g, e, first + k, x + off, y, q, t);
            if (on && e.got && A.age > 8) UI.hit('photo' + (first + k), x, y - 2, q.cw, q.ch + 3, () => on.play(e.id));
        });
        g.restore();
        const by = H - 36, R = q.x + q.w, live = f => on && (() => f());
        UI.button(g, 'close', '닫기', q.x, by, 92, 29, 'green', live(() => on.close()), { font: 'L' });
        if (n > 1) { const mid = R - 96; if (A.page > 0) UI.button(g, 'prev', '이전', mid - 96, by, 72, 29, 'violet', live(() => on.turn(-1))); Txt.draw(g, `${A.page + 1}/${n}`, mid, by + 7, { font: 'L', align: 'center', color: '#FFFFFF', line: UI.INK }); if (A.page < n - 1) UI.button(g, 'next', '다음', R - 72, by, 72, 29, 'violet', live(() => on.turn(1))); }
    }
    return { draw, pages, PER, page: i => Math.floor(clamp(i, 0, 99) / PER) };
})();
