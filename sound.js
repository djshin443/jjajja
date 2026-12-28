// ============================================================
// sound.js - 오락실풍 효과음 (파일 없이 WebAudio로 바로 만든다)
// ============================================================
'use strict';

const Snd = (() => {
    let ctx = null, on = true;
    try { on = localStorage.getItem('jjajja.sound') !== 'off'; } catch (e) { /* 저장소를 막은 브라우저 */ }
    // 브라우저는 첫 터치 뒤에만 소리를 허락한다
    function unlock() {
        if (!on) return;
        try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { ctx = null; }
    }
    // [파형, 시작Hz, 끝Hz, 시작초, 길이, 크기]
    const S = {
        jump: [['square', 330, 560, 0, 0.12, 0.06]], jump2: [['square', 440, 780, 0, 0.13, 0.06]], land: [['triangle', 140, 70, 0, 0.07, 0.1]],
        pick: [['square', 988, 988, 0, 0.05, 0.05], ['square', 1319, 1319, 0.05, 0.1, 0.05]], tap: [['square', 660, 660, 0, 0.04, 0.05]], select: [['square', 523, 523, 0, 0.05, 0.05], ['square', 784, 784, 0.05, 0.08, 0.05]],
        right: [['square', 523, 523, 0, 0.1, 0.07], ['square', 659, 659, 0.09, 0.1, 0.07], ['square', 784, 784, 0.18, 0.2, 0.07]], wrong: [['sawtooth', 220, 200, 0, 0.16, 0.07], ['sawtooth', 165, 130, 0.15, 0.26, 0.07]],
        hit: [['square', 900, 200, 0, 0.09, 0.07]], boom: [['noise', 0, 0, 0, 0.32, 0.16], ['triangle', 150, 40, 0, 0.3, 0.2]], bigboom: [['noise', 0, 0, 0, 0.9, 0.22], ['triangle', 120, 28, 0, 0.8, 0.25]],
        clear: [['square', 523, 523, 0, 0.12, 0.07], ['square', 659, 659, 0.12, 0.12, 0.07], ['square', 784, 784, 0.24, 0.12, 0.07], ['square', 1047, 1047, 0.36, 0.34, 0.07], ['triangle', 262, 262, 0.36, 0.34, 0.12]],
        over: [['triangle', 392, 392, 0, 0.2, 0.12], ['triangle', 330, 330, 0.2, 0.2, 0.12], ['triangle', 262, 262, 0.4, 0.2, 0.12], ['triangle', 196, 180, 0.6, 0.5, 0.12]],
        blip: [['square', 520, 520, 0, 0.022, 0.018]], ufo: [['sine', 300, 700, 0, 0.3, 0.07], ['sine', 700, 300, 0.3, 0.3, 0.07], ['sine', 300, 700, 0.6, 0.3, 0.07]], pop: [['sine', 300, 900, 0, 0.09, 0.1]], fart: [['sawtooth', 180, 58, 0, 0.5, 0.12], ['square', 124, 44, 0.05, 0.45, 0.06], ['noise', 0, 0, 0, 0.35, 0.03]], bell: [['sine', 988, 988, 0, 0.3, 0.12], ['sine', 784, 784, 0.24, 0.5, 0.12]],
        slip: [['sine', 320, 1250, 0, 0.26, 0.09], ['sine', 1250, 240, 0.26, 0.34, 0.09]], giggle: [['square', 760, 900, 0, 0.05, 0.035], ['square', 900, 760, 0.07, 0.05, 0.035]],
        laugh: [['square', 700, 560, 0, 0.08, 0.045], ['square', 700, 560, 0.13, 0.08, 0.045], ['square', 740, 560, 0.26, 0.08, 0.045], ['square', 620, 470, 0.39, 0.14, 0.045]], burp: [['sawtooth', 110, 62, 0, 0.55, 0.13], ['square', 92, 50, 0.05, 0.5, 0.06]], start: [['noise', 0, 0, 0, 0.12, 0.05], ['square', 392, 784, 0, 0.22, 0.06], ['square', 1047, 1047, 0.22, 0.2, 0.06]]
    };
    Object.assign(S, {
        // 변신: 반짝이는 상행 분산화음과 종소리
        magic: [0, 4, 7, 12, 16, 19, 24, 28].map((n, i) => ['triangle', 392 * 2 ** (n / 12), 392 * 2 ** (n / 12), i * 0.09, 0.5, 0.09]),
        swish: [['noise', 0, 0, 0, 0.16, 0.05], ['sine', 500, 1500, 0, 0.18, 0.07]],
        bloom: [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36], [784, 0.54], [1047, 0.66], [1319, 0.78], [1568, 0.96]].map(([f, t]) => ['square', f, f, t, 0.36, 0.05]).concat([262, 330, 392].map(f => ['triangle', f, f, 0.96, 1.1, 0.07])),
        revert: [['sine', 900, 260, 0, 0.35, 0.09]]
    });
    let noise = null;
    function play(name) {
        if (!on || !ctx || ctx.state !== 'running' || !S[name]) return;
        const now = ctx.currentTime;
        for (const [wave, f0, f1, at, len, vol] of S[name]) {
            const a = ctx.createGain(), t = now + at; a.connect(ctx.destination);
            a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(0.0008, t + len);
            let src;
            if (wave === 'noise') {
                if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); let v = 0; for (let i = 0; i < d.length; i++) { if (i % 6 === 0) v = Math.random() * 2 - 1; d[i] = v; } }
                src = ctx.createBufferSource(); src.buffer = noise;
            } else { src = ctx.createOscillator(); src.type = wave; src.frequency.setValueAtTime(f0, t); if (f1 !== f0) src.frequency.exponentialRampToValueAtTime(f1, t + len); }
            src.connect(a); src.start(t); src.stop(t + len + 0.02);
        }
    }
    function toggle() { on = !on; try { localStorage.setItem('jjajja.sound', on ? 'on' : 'off'); } catch (e) { /* 저장 불가 */ } if (on) unlock(); return on; }
    return { play, unlock, toggle, get on() { return on; } };
})();
