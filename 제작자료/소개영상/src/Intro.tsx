import React from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, Easing,
  interpolate, random, spring, staticFile, useCurrentFrame, useVideoConfig,
} from 'remotion';
import { PAL, SPR } from './sprites';
import clicks from '../public/frames/clicks.json';

/* ───── 글꼴: 게임판과 같은 갈무리(도트) + 프리텐다드(읽기) ───── */
const fontHandle = delayRender('글꼴 불러오기');
const CSS = [
  'https://cdn.jsdelivr.net/npm/galmuri@2.40.3/dist/galmuri.css',
  'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable.min.css',
];
Promise.all(CSS.map((href) => new Promise<void>((res) => {
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = () => res(); l.onerror = () => res(); document.head.appendChild(l);
})))
  .then(() => Promise.all([
    document.fonts.load('700 40px Galmuri11', '모둠 수학 0123'), document.fonts.load('400 40px Galmuri11', '모둠'),
    document.fonts.load('800 40px "Pretendard Variable"', '모둠 수학'), document.fonts.load('600 40px "Pretendard Variable"', '모둠'),
  ]))
  .then(() => document.fonts.ready)
  .then(() => continueRender(fontHandle))
  .catch(() => continueRender(fontHandle));

const PX = "'Galmuri11', monospace";
const RD = "'Pretendard Variable', 'Malgun Gothic', sans-serif";
const INK = '#1B1B2F';
const BG = '#F2EEDF';
const UC = { add: '#D2561A', num4: '#C8336A', mul: '#1F8A3E', len: '#7B4FD0', time: '#2369C2', graph: '#9A6A00', rule: '#0B8378' };
const pix = (c: string, w = 6, ds = '') => ({
  boxShadow: `0 -${w}px 0 0 ${c}, 0 ${w}px 0 0 ${c}, -${w}px 0 0 0 ${c}, ${w}px 0 0 0 ${c}${ds ? ', ' + ds : ''}`,
});
type XY = [number, number];
const CK = clicks as Record<string, XY>;

/* ───── 도트 그림 ───── */
const CURSOR = [
  'K...........', 'KK..........', 'KWK.........', 'KWWK........', 'KWWWK.......', 'KWWWWK......', 'KWWWWWK.....', 'KWWWWWWK....',
  'KWWWWWWWK...', 'KWWWWWWWWK..', 'KWWWWWKKKKK.', 'KWWKWWK.....', 'KWK.KWWK....', 'KK..KWWK....', 'K....KWWK...', '.....KWWK...', '......KK....',
];
const Sprite: React.FC<{ name?: string; rows?: string[]; size: number; color?: string; style?: React.CSSProperties }> = ({ name, rows, size, color: c0, style }) => {
  const r = rows ?? SPR[name as string];
  const color = c0 ?? (name === 'KEY' ? '#D69E00' : undefined);
  const w = Math.max(...r.map((x) => x.length)), h = r.length;
  const rects: React.ReactNode[] = [];
  r.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const c = row[x]; if (c === '.') { x++; continue; }
      let e = x; while (e < row.length && row[e] === c) e++;
      rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={e - x} height={1} fill={c === 'A' ? (color ?? INK) : PAL[c]} />);
      x = e;
    }
  });
  return <svg viewBox={`0 0 ${w} ${h}`} width={size} height={(size * h) / w} shapeRendering="crispEdges" style={style}>{rects}</svg>;
};

/* ───── 공통 배경 · 장면 전환 ───── */
const Backdrop: React.FC = () => (
  <AbsoluteFill style={{ background: BG, backgroundImage: 'radial-gradient(rgba(27,27,47,.12) 2.4px, transparent 2.6px)', backgroundSize: '36px 36px' }}>
    <div style={{ display: 'flex', height: 16 }}>{Object.values(UC).map((c) => <div key={c} style={{ flex: 1, background: c }} />)}</div>
  </AbsoluteFill>
);
const COLS = 24, ROWS = 14, WIPE = 12;
const PixelWipe: React.FC<{ dur: number; seed: string }> = ({ dur, seed }) => {
  const f = useCurrentFrame();
  const inP = f < WIPE ? f / WIPE : null, outP = f > dur - WIPE ? (f - (dur - WIPE)) / WIPE : null;
  if (inP === null && outP === null) return null;
  const cells: React.ReactNode[] = [];
  for (let i = 0; i < COLS * ROWS; i++) {
    const r = random(`${seed}-${i}`) * 0.85 + ((i % COLS) / COLS) * 0.15;
    const on = inP !== null ? r > inP : r < (outP as number);
    if (on) cells.push(<div key={i} style={{ position: 'absolute', left: `${((i % COLS) * 100) / COLS}%`, top: `${(Math.floor(i / COLS) * 100) / ROWS}%`, width: `${100 / COLS + 0.1}%`, height: `${100 / ROWS + 0.1}%`, background: INK }} />);
  }
  return <AbsoluteFill>{cells}</AbsoluteFill>;
};
const Scene: React.FC<{ dur: number; seed: string; children: React.ReactNode; wipeOut?: boolean }> = ({ dur, seed, children, wipeOut = true }) => (
  <AbsoluteFill>
    <Backdrop />
    {children}
    <PixelWipe dur={wipeOut ? dur : dur + WIPE * 2} seed={seed} />
  </AbsoluteFill>
);
const Sfx: React.FC<{ at: number; src: string; volume?: number }> = ({ at, src, volume = 0.6 }) => (
  <Sequence from={at} durationInFrames={40} layout="none"><Audio src={staticFile(src)} volume={volume} /></Sequence>
);
const usePop = (delay: number, damping = 12) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  return spring({ frame: f - delay, fps, config: { damping, stiffness: 160 } });
};

/* ───── 게임 화면 (스크린숏 + 도트 커서) ───── */
const SX = 260, SY = 150, SW = 1400, SC = SW / 1920, SH = 1080 * SC;
type Shot = { src: string; d: number; click?: XY; clickAt?: number; sfx?: string; shake?: boolean; flash?: boolean };
const Screen: React.FC<{ shots: Shot[]; color: string }> = ({ shots, color }) => {
  const f = useCurrentFrame();
  const total = shots.reduce((s, x) => s + x.d, 0);
  let idx = 0, start = 0;
  for (let i = 0, acc = 0; i < shots.length; i++) { if (f >= acc) { idx = i; start = acc; } acc += shots[i].d; }
  const cur = shots[idx], lf = f - start;
  const prev = idx > 0 ? shots[idx - 1] : null;
  const zoom = interpolate(f, [0, total], [1, 1.035]);
  const pop = usePop(4, 14);
  // 커서: 직전 클릭 위치에서 이번 클릭 위치로
  let cursor: React.ReactNode = null;
  const lastClick = (() => { for (let i = idx - 1; i >= 0; i--) if (shots[i].click) return shots[i].click as XY; return [1750, 1040] as XY; })();
  if (cur.click && cur.clickAt != null) {
    const t = interpolate(lf, [cur.clickAt - 24, cur.clickAt - 4], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) });
    const x = lastClick[0] + (cur.click[0] - lastClick[0]) * t, y = lastClick[1] + (cur.click[1] - lastClick[1]) * t;
    const press = lf >= cur.clickAt && lf < cur.clickAt + 5 ? 0.85 : 1;
    const ring = lf >= cur.clickAt ? interpolate(lf - cur.clickAt, [0, 12], [0, 1], { extrapolateRight: 'clamp' }) : -1;
    cursor = (
      <>
        {ring >= 0 && ring < 1 && <div style={{ position: 'absolute', left: cur.click[0] - 60 * ring, top: cur.click[1] - 60 * ring, width: 120 * ring, height: 120 * ring, border: `10px solid #FFD23C`, opacity: 1 - ring }} />}
        <div style={{ position: 'absolute', left: x, top: y, transform: `scale(${press})`, transformOrigin: '0 0', filter: 'drop-shadow(5px 5px 0 rgba(0,0,0,.35))' }}><Sprite rows={CURSOR} size={60} /></div>
      </>
    );
  } else if (idx > 0 && prev?.click) {
    const p = prev.click;
    cursor = <div style={{ position: 'absolute', left: p[0], top: p[1], opacity: interpolate(lf, [0, 10], [1, 0], { extrapolateRight: 'clamp' }) }}><Sprite rows={CURSOR} size={60} /></div>;
  }
  const fade = prev ? interpolate(lf, [0, 5], [0, 1], { extrapolateRight: 'clamp' }) : 1;
  const shakeX = cur.shake ? Math.sin(lf * 2.2) * 9 : 0, shakeY = cur.shake ? Math.cos(lf * 2.7) * 6 : 0;
  const flash = cur.flash ? interpolate(lf, [0, 3, 14], [0, 0.95, 0], { extrapolateRight: 'clamp' }) : 0;
  return (
    <div style={{ position: 'absolute', left: SX, top: SY, width: SW, height: SH, background: '#fff', ...pix(INK, 8, `16px 16px 0 6px ${color}`), transform: `scale(${0.9 + 0.1 * pop}) translate(${shakeX}px, ${shakeY}px)`, opacity: pop, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transform: `scale(${SC * zoom})`, transformOrigin: '0 0' }}>
        {prev && fade < 1 && <Img src={staticFile(`frames/${prev.src}.png`)} style={{ position: 'absolute', width: 1920, height: 1080 }} />}
        <Img src={staticFile(`frames/${cur.src}.png`)} style={{ position: 'absolute', width: 1920, height: 1080, opacity: fade }} />
        {cursor}
      </div>
      {flash > 0 && <AbsoluteFill style={{ background: '#FFF6C8', opacity: flash }} />}
    </div>
  );
};

const Title: React.FC<{ no?: string; title: string; color: string }> = ({ no, title, color }) => {
  const s = usePop(6, 14);
  return (
    <div style={{ position: 'absolute', left: SX - 6, top: 34, display: 'flex', alignItems: 'center', gap: 26, transform: `translateX(${(1 - s) * -90}px)`, opacity: s }}>
      {no && <div style={{ fontFamily: PX, fontWeight: 700, fontSize: 48, background: color, color: '#fff', padding: '4px 20px', ...pix(INK, 5) }}>{no}</div>}
      <div style={{ fontFamily: PX, fontWeight: 700, fontSize: 70, color: INK, textShadow: '5px 5px 0 #FFD23C', whiteSpace: 'nowrap' }}>{title}</div>
    </div>
  );
};
const Caption: React.FC<{ lines: { at: number; text: string }[] }> = ({ lines }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  let cur = lines[0], idx = 0; lines.forEach((l, i) => { if (f >= l.at) { cur = l; idx = i; } });
  const s = spring({ frame: f - cur.at - 8, fps, config: { damping: 13 } });
  return (
    <div key={idx} style={{ position: 'absolute', left: SX, width: SW, top: SY + SH + 34, height: 104, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#fff', ...pix(INK, 6, `10px 10px 0 6px #C9C0A0`), transform: `translateY(${(1 - s) * 30}px)`, opacity: s }}>
      <div style={{ fontFamily: RD, fontWeight: 800, fontSize: 46, color: INK, letterSpacing: '-0.01em', textAlign: 'center', lineHeight: 1.25, wordBreak: 'keep-all' }}>{cur.text}</div>
    </div>
  );
};

/* ───── 장면들 ───── */
const TitleScene: React.FC = () => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const title = '모둠 수학 복습 게임판';
  const icons = ['KEY', 'FLAG', 'STONES', 'TOWER', 'PERSON', 'DICE', 'BOMB', 'CARDS'];
  const sub = spring({ frame: f - 48, fps, config: { damping: 14 } });
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 34 }}>
      <div style={{ transform: `translateY(${Math.sin(f / 6) * 10}px) scale(${spring({ frame: f - 2, fps, config: { damping: 9 } })})` }}><Sprite name="JOY" size={230} /></div>
      <div style={{ display: 'flex', fontFamily: PX, fontWeight: 700, fontSize: 132, color: INK, textShadow: '8px 8px 0 #FFD23C' }}>
        {[...title].map((ch, i) => {
          const s = spring({ frame: f - 10 - i * 3, fps, config: { damping: 10, stiffness: 200 } });
          return <span key={i} style={{ display: 'inline-block', whiteSpace: 'pre', transform: `translateY(${(1 - s) * -80}px)`, opacity: Math.min(1, s * 2) }}>{ch}</span>;
        })}
      </div>
      <div style={{ fontFamily: RD, fontWeight: 800, fontSize: 52, color: '#38374F', opacity: sub, transform: `translateY(${(1 - sub) * 20}px)` }}>2학년 수학 복습 · 모둠 친구들과 함께 풀어요!</div>
      <div style={{ display: 'flex', gap: 46, marginTop: 20, alignItems: 'flex-end' }}>
        {icons.map((n, i) => {
          const s = spring({ frame: f - 60 - i * 4, fps, config: { damping: 10 } });
          return <div key={n} style={{ transform: `scale(${s}) translateY(${Math.sin((f + i * 5) / 5) * 4}px)` }}><Sprite name={n} size={84} /></div>;
        })}
      </div>
    </AbsoluteFill>
  );
};

const UNIT_LIST: [keyof typeof UC, string, string, string][] = [
  ['add', 'PLUSMINUS', '덧셈과 뺄셈', '1학기'], ['num4', 'NUM4', '네 자리 수', '2학기'], ['mul', 'TIMES', '곱셈구구', '2학기'], ['len', 'RULER', '길이 재기', '2학기'],
  ['time', 'CLOCK', '시각과 시간', '2학기'], ['graph', 'BARS', '표와 그래프', '2학기'], ['rule', 'PATTERN', '규칙 찾기', '2학기'],
];
const UnitsScene: React.FC = () => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const chip = (u: (typeof UNIT_LIST)[number], i: number) => {
    const s = spring({ frame: f - 22 - i * 9, fps, config: { damping: 11, stiffness: 180 } });
    return (
      <div key={u[0]} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, transform: `scale(${s})`, opacity: Math.min(1, s * 2) }}>
        <div style={{ fontFamily: PX, fontWeight: 700, fontSize: 30, color: UC[u[0]] }}>{u[3]}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 22, background: UC[u[0]], padding: '22px 34px', ...pix(INK, 6, '10px 10px 0 6px #C9C0A0') }}>
          <div style={{ background: '#fff', padding: 10, ...pix(INK, 4) }}><Sprite name={u[1]} size={70} /></div>
          <div style={{ fontFamily: PX, fontWeight: 700, fontSize: 52, color: '#fff', whiteSpace: 'nowrap' }}>{u[2]}</div>
        </div>
      </div>
    );
  };
  return (
    <AbsoluteFill>
      <Title title="복습할 단원은 모두 7가지!" color={INK} />
      <div style={{ position: 'absolute', top: 270, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 70 }}>
        <div style={{ display: 'flex', gap: 46 }}>{UNIT_LIST.slice(0, 4).map(chip)}</div>
        <div style={{ display: 'flex', gap: 46 }}>{UNIT_LIST.slice(4).map((u, i) => chip(u, i + 4))}</div>
      </div>
      <Caption lines={[{ at: 70, text: '문제는 할 때마다 새로 나와요. 그림 문제도 있어요!' }]} />
      {UNIT_LIST.map((_, i) => <Sfx key={i} at={24 + i * 9} src="blip.wav" volume={0.35} />)}
    </AbsoluteFill>
  );
};

type G = { key: string; no: string; title: string; color: string; shots: Shot[]; cap: { at: number; text: string }[] };
const GameScene: React.FC<{ g: G }> = ({ g }) => {
  let acc = 0; const sfx: React.ReactNode[] = [];
  g.shots.forEach((s, i) => {
    if (s.clickAt != null) sfx.push(<Sfx key={`c${i}`} at={acc + s.clickAt} src="blip.wav" volume={0.5} />);
    if (s.sfx) sfx.push(<Sfx key={`s${i}`} at={acc + 2} src={s.sfx} volume={s.sfx === 'boom.wav' ? 0.55 : 0.5} />);
    acc += s.d;
  });
  return (
    <AbsoluteFill>
      <Title no={g.no} title={g.title} color={g.color} />
      <Screen shots={g.shots} color={g.color} />
      <Caption lines={g.cap} />
      {sfx}
    </AbsoluteFill>
  );
};

const GAMES: G[] = [
  { key: 'keys', no: '01', title: '열쇠 모아 탈출하기', color: UC.graph, shots: [
    { src: 'keys_board0', d: 60, click: CK.keys_board0, clickAt: 44 },
    { src: 'keys_q', d: 72, click: CK.keys_q, clickAt: 56 },
    { src: 'keys_ans', d: 40 },
    { src: 'keys_award', d: 46, sfx: 'ok.wav' },
    { src: 'keys_mid', d: 44 },
    { src: 'keys_escape', d: 58, sfx: 'tada.wav' }],
    cap: [{ at: 0, text: '번호를 골라 문제를 풀어요. 맞히면 열쇠를 받아요!' }, { at: 214, text: '서로 다른 열쇠 3개를 모으면 탈출 성공!' }] },
  { key: 'land', no: '02', title: '땅따먹기', color: UC.num4, shots: [{ src: 'land', d: 120 }],
    cap: [{ at: 0, text: '땅을 골라 문제를 풀어요. 맞히면 우리 모둠 땅!' }, { at: 62, text: '가운데 땅은 점수가 커요. 3칸을 이으면 보너스!' }] },
  { key: 'chain', no: '03', title: '징검다리 릴레이', color: UC.time, shots: [
    { src: 'chain0', d: 76, click: CK.chain0, clickAt: 60 },
    { src: 'chain_ans', d: 74, sfx: 'ok.wav' }],
    cap: [{ at: 0, text: '앞 돌의 답이 다음 돌 문제에 들어가요.' }, { at: 76, text: '모둠 친구들이 한 명씩 이어서 풀어요!' }] },
  { key: 'tower', no: '04', title: '다 함께 탑 쌓기', color: UC.len, shots: [
    { src: 'tower_q', d: 55 },
    { src: 'tower_count', d: 56, click: CK.tower_count, clickAt: 42 },
    { src: 'tower_up', d: 54, sfx: 'ok.wav' }],
    cap: [{ at: 0, text: '모든 모둠이 같은 문제를 풀고, 하나, 둘, 셋! 보여 줘요.' }, { at: 111, text: '맞힌 만큼 우리 반 탑이 쑥쑥 올라가요!' }] },
  { key: 'human', no: '05', title: '몸으로 시계 만들기', color: UC.rule, shots: [
    { src: 'human', d: 76, click: CK.human, clickAt: 62 },
    { src: 'human_show', d: 74, sfx: 'ok.wav' }],
    cap: [{ at: 0, text: '두 친구가 팔로 긴바늘과 짧은바늘이 되어요.' }, { at: 76, text: '화면의 시각을 몸으로 만들어 보아요!' }] },
  { key: 'race', no: '06', title: '주사위 말판 레이스', color: UC.add, shots: [{ src: 'race', d: 120 }],
    cap: [{ at: 0, text: '문제를 맞히면 주사위를 굴려요.' }, { at: 60, text: '도착 칸에 먼저 가는 모둠이 이겨요!' }] },
  { key: 'bomb', no: '07', title: '폭탄 돌리기', color: '#C8283A', shots: [
    { src: 'bomb_ready', d: 56, click: CK.bomb_ready, clickAt: 42 },
    { src: 'bomb_live', d: 50, shake: true },
    { src: 'bomb_boom', d: 59, sfx: 'boom.wav', flash: true }],
    cap: [{ at: 0, text: '공을 옆 친구에게 넘기며 구구단을 외워요.' }, { at: 106, text: '펑! 공을 든 친구는 미션에 도전!' }] },
  { key: 'cards', no: '08', title: '숫자 카드 미션', color: UC.mul, shots: [
    { src: 'cards', d: 70 },
    { src: 'cards_ans', d: 65, sfx: 'ok.wav' }],
    cap: [{ at: 0, text: '숫자 카드 4장으로 미션을 해결해요.' }, { at: 70, text: '가장 큰 합, 가장 큰 수를 만들어 볼까요?' }] },
];

const HomeScene: React.FC = () => (
  <AbsoluteFill>
    <Title title="게임은 모두 8가지!" color={INK} />
    <Screen shots={[{ src: 'home', d: 120, click: CK.home, clickAt: 96 }]} color="#FFD23C" />
    <Caption lines={[{ at: 0, text: '선생님이 오늘 할 게임과 단원을 골라요.' }]} />
    <Sfx at={96} src="blip.wav" volume={0.5} />
  </AbsoluteFill>
);

const PromiseScene: React.FC = () => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const items: [string, string, string][] = [['PERSON', '모둠 친구와 함께 생각해요', UC.rule], ['CLOCK', '우리 차례를 기다려요', UC.time], ['STAR', '틀려도 괜찮아요. 다시 도전!', UC.graph]];
  return (
    <AbsoluteFill>
      <Title title="게임 약속" color={INK} />
      <div style={{ position: 'absolute', top: 220, left: 0, right: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 52 }}>
        {items.map(([s, t, c], i) => {
          const p = spring({ frame: f - 16 - i * 30, fps, config: { damping: 12 } });
          return (
            <div key={t} style={{ display: 'flex', alignItems: 'center', gap: 40, width: 1240, background: '#fff', padding: '26px 44px', ...pix(c, 8, '12px 12px 0 8px #C9C0A0'), transform: `translateX(${(1 - p) * 160}px)`, opacity: p }}>
              <div style={{ fontFamily: PX, fontWeight: 700, fontSize: 64, background: c, color: '#fff', width: 104, height: 104, display: 'grid', placeItems: 'center', ...pix(INK, 5) }}>{i + 1}</div>
              <Sprite name={s} size={110} />
              <div style={{ fontFamily: RD, fontWeight: 800, fontSize: 64, color: INK }}>{t}</div>
            </div>
          );
        })}
      </div>
      {items.map((_, i) => <Sfx key={i} at={18 + i * 30} src="blip.wav" volume={0.4} />)}
    </AbsoluteFill>
  );
};

const EndScene: React.FC = () => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const a = spring({ frame: f - 4, fps, config: { damping: 12 } });
  const b = spring({ frame: f - 38, fps, config: { damping: 8, stiffness: 170 } });
  const side = ['KEY', 'TROPHY', 'STAR'];
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: 40 }}>
      <div style={{ fontFamily: RD, fontWeight: 800, fontSize: 76, color: '#38374F', opacity: a, transform: `translateY(${(1 - a) * 30}px)` }}>준비됐나요?</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 60, transform: `scale(${b})` }}>
        <Sprite name="KEY" size={150} style={{ transform: `rotate(${Math.sin(f / 5) * 8}deg)` }} />
        <div style={{ fontFamily: PX, fontWeight: 700, fontSize: 190, color: INK, textShadow: '10px 10px 0 #FFD23C', whiteSpace: 'nowrap' }}>게임 시작!</div>
        <Sprite name="TROPHY" size={130} style={{ transform: `translateY(${Math.sin(f / 4) * 10}px)` }} />
      </div>
      <div style={{ display: 'flex', gap: 30, opacity: b }}>
        {side.concat(side).map((n, i) => <Sprite key={i} name={n} size={54} style={{ opacity: Math.floor((f + i * 4) / 8) % 2 ? 1 : 0.35 }} />)}
      </div>
      <Sfx at={40} src="tada.wav" volume={0.55} />
    </AbsoluteFill>
  );
};

/* ───── 전체 순서 ───── */
const PLAN: { dur: number; key: string; el: React.ReactNode; wipeOut?: boolean }[] = [
  { dur: 120, key: 'title', el: <TitleScene /> },
  { dur: 150, key: 'units', el: <UnitsScene /> },
  { dur: 120, key: 'home', el: <HomeScene /> },
  ...GAMES.map((g) => ({ dur: g.shots.reduce((s, x) => s + x.d, 0), key: g.key, el: <GameScene g={g} /> })),
  { dur: 165, key: 'promise', el: <PromiseScene /> },
  { dur: 135, key: 'end', el: <EndScene />, wipeOut: false },
];
export const TOTAL = PLAN.reduce((s, p) => s + p.dur, 0);

export const Intro: React.FC = () => {
  const f = useCurrentFrame();
  let from = 0;
  const fadeOut = interpolate(f, [TOTAL - 24, TOTAL - 1], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: INK }}>
      <Audio src={staticFile('bgm.wav')} volume={(fr) => 0.45 * interpolate(fr, [TOTAL - 30, TOTAL], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })} />
      <AbsoluteFill style={{ opacity: fadeOut }}>
        {PLAN.map((p, i) => {
          const s = from; from += p.dur;
          return (
            <Sequence key={p.key} from={s} durationInFrames={p.dur} name={p.key}>
              <Scene dur={p.dur} seed={p.key} wipeOut={p.wipeOut !== false && i < PLAN.length - 1}>{p.el}</Scene>
            </Sequence>
          );
        })}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
