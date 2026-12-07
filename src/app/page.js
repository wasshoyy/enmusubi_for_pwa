'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { calculateMinMoves } from './solver';

const SIZE = 4;
const PAIR_TARGET = 8;
const parsedScoreLimit = Number.parseInt(process.env.NEXT_PUBLIC_HIGHSCORE_LIMIT || '', 10);
const SCORE_LIMIT = Number.isInteger(parsedScoreLimit) && parsedScoreLimit > 0 ? parsedScoreLimit : 10;
const MODEL_ANSWER_ENABLED = process.env.NEXT_PUBLIC_ENABLE_MODEL_ANSWER === '1';


// ペアの数が1以下になるまでランダムな盤面を再生成(createRandomBoard)している。
// 最もpairCountが小さい時の盤面を保存しており、
// maxRetries(=100)回ランダム生成してもペア数が1以下の盤面が生成できなかった場合は、この盤面が返される。
function createInitialBoard() {
  const maxRetries = 100;
  let bestBoard = null;
  let bestPairCount = Number.POSITIVE_INFINITY;

  for (let attempt = 0; attempt < maxRetries; attempt += 1) {
    const board = createRandomBoard();
    const pairCount = countPairs(board);
    if (pairCount <= 1) return board;

    if (pairCount < bestPairCount) {
      bestBoard = board;
      bestPairCount = pairCount;
    }
  }

  return bestBoard ?? createRandomBoard();
}

// ランダムな盤面を作っている。
// 一次元配列(values)で盤面を表現しているため、chunk(values, SIZE)を用いて二次元配列にしている。
// 初めに 1 ~ PAIR_TARGET(=8) までを2つずつ昇順に並べ、
// values の各値について(後ろの方から)、ランダムな別の values の値と入れ替えを行う。
// 入れ替える相手は自分の index 以下の中からランダムで選ばれる。( 0 <= Math.random() < 1 であるため。)
function createRandomBoard() {
  const values = [];
  for (let i = 1; i <= PAIR_TARGET; i += 1) {
    values.push(i, i);
  }
  for (let i = values.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }
  return chunk(values, SIZE);
}

// 一次元配列を n ごとにスライスして二次元配列を作っている。
function chunk(values, n) {
  const board = [];
  for (let i = 0; i < values.length; i += n) {
    board.push(values.slice(i, i + n));
  }
  return board;
}

// 盤面の検証を行っている。
// もし望ましくない input があったときは createInitialBoard() で再生成。
function normalizeBoard(input) {
  if (!Array.isArray(input) || input.length !== SIZE) return createInitialBoard();
  const flat = input.flat();
  if (flat.length !== SIZE * SIZE) return createInitialBoard();
  if (flat.some((v) => !Number.isInteger(v))) return createInitialBoard();
  return input;
}

// ペアを持つ要素の集合を作成する。
function getPairedCellKeys(board) {
  // 盤面を辞書(element => [r, c])で持ち直す。
  const positions = new Map();
  for (let r = 0; r < SIZE; r += 1) {
    for (let c = 0; c < SIZE; c += 1) {
      const v = board[r][c];
      if (!positions.has(v)) positions.set(v, []);
      positions.get(v).push([r, c]);
    }
  }

  // 各ペアを持つ要素について、`${r}-${c}`を集合として持つ。
  const paired = new Set();
  for (const list of positions.values()) {
    if (list.length !== 2) continue;
    const [[r1, c1], [r2, c2]] = list;
    if (Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1) {
      paired.add(`${r1}-${c1}`);
      paired.add(`${r2}-${c2}`);
    }
  }
  return paired;
}

// ペアを持つ要素 / 2 がペアの数。
function countPairs(board) {
  return getPairedCellKeys(board).size / 2;
}

// 選択範囲を検証している。
// 最終的には選択範囲について、左上始点(rMin, cMin)、幅、有効か否かを返している。
function getSelection(start, end) {
  if (!start || !end) return null;
  const rMin = Math.min(start.r, end.r);
  const cMin = Math.min(start.c, end.c);
  const rMax = Math.max(start.r, end.r);
  const cMax = Math.max(start.c, end.c);
  const h = rMax - rMin + 1;
  const w = cMax - cMin + 1;
  const isSquare = h === w;
  const validSize = h >= 2 && h <= 3;
  const valid = isSquare && validSize;
  return { rMin, cMin, size: h, valid };
}

// 右回転をした後の盤面を返す。
function rotateRight(board, sel) {
  // const next = board; だと参照コピーになってしまうためこのようにコピー。
  const next = board.map((row) => [...row]);
  const n = sel.size;

  // 回転させたselの部分のみを入れるためのもの。
  const temp = Array.from({ length: n }, () => Array(n).fill(0));

  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      temp[j][n - 1 - i] = board[sel.rMin + i][sel.cMin + j];
    }
  }
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      next[sel.rMin + i][sel.cMin + j] = temp[i][j];
    }
  }
  return next;
}

function inSelection(r, c, sel) {
  if (!sel) return false;
  return r >= sel.rMin && r < sel.rMin + sel.size && c >= sel.cMin && c < sel.cMin + sel.size;
}


function createGameId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `game-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function formatElapsed(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const min = String(Math.floor(total / 60)).padStart(2, '0');
  const sec = String(total % 60).padStart(2, '0');
  const centi = String(Math.floor((ms % 1000) / 10)).padStart(2, '0');
  return `${min}:${sec}.${centi}`;
}

function cloneBoard(board) {
  return board.map((row) => [...row]);
}

// normalizeBoard() と異なり、不正な input に対しては null を返す。
function getReplayBoard(input) {
  if (!Array.isArray(input) || input.length !== SIZE) return null;
  const board = input.map((row) => {
    if (!Array.isArray(row) || row.length !== SIZE) return null;
    return row.map((value) => Number(value));
  });
  if (board.some((row) => row === null || row.some((v) => !Number.isInteger(v)))) return null;
  return board;
}

function normalizeMoveLog(moveLog) {
  if (!Array.isArray(moveLog)) return [];
  return moveLog
    .map((move) => ({
      rMin: Number(move?.rMin),
      cMin: Number(move?.cMin),
      size: Number(move?.size),
    }))
    .filter((move) => Number.isInteger(move.rMin)
      && Number.isInteger(move.cMin)
      && Number.isInteger(move.size)
      && move.size >= 2
      && move.size <= 3
      && move.rMin >= 0
      && move.cMin >= 0
      && move.rMin + move.size <= SIZE
      && move.cMin + move.size <= SIZE);
}

function toPrettyJson(value) {
  return JSON.stringify(value, null, 2);
}

export default function Home() {
  const [board, setBoard] = useState(() => normalizeBoard(createInitialBoard()));
  const [initialBoard, setInitialBoard] = useState(null);
  const [moveLog, setMoveLog] = useState([]);
  const [moves, setMoves] = useState(0);
  const [dragStart, setDragStart] = useState(null);
  const [dragEnd, setDragEnd] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [tapStart, setTapStart] = useState(null);
  const [gameStartedAt, setGameStartedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const [finalElapsedMs, setFinalElapsedMs] = useState(null);
  const [pendingScore, setPendingScore] = useState(null);
  const [message, setMessage] = useState('');
  const [scoreError, setScoreError] = useState('');
  const [recentPairedKeys, setRecentPairedKeys] = useState([]);
  const [replayBoard, setReplayBoard] = useState(null);
  const [replayTitle, setReplayTitle] = useState('');
  const [replayRunning, setReplayRunning] = useState(false);
  const [rotationFx, setRotationFx] = useState(null);
  const [problemInfo, setProblemInfo] = useState(null);
  const [modelAnswerLoading, setModelAnswerLoading] = useState(false);
  const audioContextRef = useRef(null);
  const recentPairTimeoutRef = useRef(null);
  const replayIntervalRef = useRef(null);

  const safeBoard = useMemo(() => normalizeBoard(board), [board]);
  const displayBoard = replayBoard ? normalizeBoard(replayBoard) : safeBoard;
  const pairedCellKeys = useMemo(() => getPairedCellKeys(displayBoard), [displayBoard]);
  const pairs = useMemo(() => countPairs(displayBoard), [displayBoard]);
  const solved = countPairs(safeBoard) >= PAIR_TARGET;
  const replaying = replayBoard !== null;
  const selection = useMemo(() => getSelection(dragStart, dragEnd), [dragStart, dragEnd]);
  const activeOutline = rotationFx ?? (selection?.valid ? selection : null);
  const problemJson = useMemo(() => toPrettyJson({
    startsAt: Math.floor(gameStartedAt / 1000),
    problem: {
      field: {
        size: SIZE,
        entities: initialBoard ?? safeBoard,
      },
    },
  }), [gameStartedAt, initialBoard, safeBoard]);
  const opsJson = useMemo(() => toPrettyJson({
    ops: normalizeMoveLog(moveLog).map((move) => ({
      x: move.cMin,
      y: move.rMin,
      n: move.size,
    })),
  }), [moveLog]);

  const playTone = (frequency, durationSec, type = 'sine', volume = 0.04) => {
    if (typeof window === 'undefined') return;
    const AudioContextImpl = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextImpl) return;

    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContextImpl();
    }

    const audioContext = audioContextRef.current;
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }

    const nowAt = audioContext.currentTime;
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, nowAt);
    gain.gain.setValueAtTime(0.0001, nowAt);
    gain.gain.exponentialRampToValueAtTime(volume, nowAt + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, nowAt + durationSec);

    oscillator.connect(gain);
    gain.connect(audioContext.destination);
    oscillator.start(nowAt);
    oscillator.stop(nowAt + durationSec);
  };

  const playRotateSound = () => {
    playTone(420, 0.08, 'triangle', 0.03);
  };

  const playNewPairSound = () => {
    playTone(620, 0.1, 'sine', 0.05);
    setTimeout(() => playTone(830, 0.11, 'sine', 0.05), 70);
  };

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!initialBoard) {
      setInitialBoard(cloneBoard(safeBoard));
    }
  }, [initialBoard, safeBoard]);

  useEffect(() => {
    if (solved && finalElapsedMs === null) {
      setFinalElapsedMs(Date.now() - gameStartedAt);
    }
  }, [solved, finalElapsedMs, gameStartedAt]);

  useEffect(() => {
    if (!solved || !initialBoard) return;

    const registerClear = () => {
      const result = calculateMinMoves(initialBoard, { includePath: true, timeoutMs: 15000, maxVisited: 2000000 });

      setProblemInfo({
        minMoves: Number.isInteger(Number(result.minMoves)) ? Number(result.minMoves) : null,
        playerMinMoves: Number.isInteger(Number(moves)) ? Number(moves) : null,
      });
    };

    registerClear();
  }, [solved, initialBoard, moves]);

  const elapsedMs = solved && finalElapsedMs !== null ? finalElapsedMs : now - gameStartedAt;

  const animateRotation = (sel, { withBlink = false, onRotate, onDone } = {}) => {
    clearTimeout(recentPairTimeoutRef.current);
    const runRotate = () => {
      setRotationFx({ ...sel, phase: 'spin' });
      onRotate?.();
      setTimeout(() => {
        setRotationFx(null);
        onDone?.();
      }, 260);
    };

    if (withBlink) {
      setRotationFx({ ...sel, phase: 'blink' });
      setTimeout(runRotate, 240);
      return;
    }

    runRotate();
  };

  const resetGame = () => {
    const next = normalizeBoard(createInitialBoard());
    clearInterval(replayIntervalRef.current);
    setBoard(next);
    setInitialBoard(cloneBoard(next));
    setMoveLog([]);
    setReplayBoard(null);
    setReplayTitle('');
    setReplayRunning(false);
    setRotationFx(null);
    setMoves(0);
    setDragStart(null);
    setDragEnd(null);
    setDragging(false);
    setTapStart(null);
    setGameStartedAt(Date.now());
    setFinalElapsedMs(null);
    setPendingScore(null);
    setMessage('');
    setScoreError('');
    setRecentPairedKeys([]);
    setProblemInfo(null);
    setModelAnswerLoading(false);
  };

  const startGameWithSeed = (seedBoard, problem = null) => {
    const seed = getReplayBoard(seedBoard);
    if (!seed) return;

    clearInterval(replayIntervalRef.current);
    setBoard(cloneBoard(seed));
    setInitialBoard(cloneBoard(seed));
    setMoveLog([]);
    setReplayBoard(null);
    setReplayTitle('');
    setReplayRunning(false);
    setRotationFx(null);
    setMoves(0);
    setDragStart(null);
    setDragEnd(null);
    setDragging(false);
    setTapStart(null);
    setGameStartedAt(Date.now());
    setFinalElapsedMs(null);
    setPendingScore(null);
    setMessage('');
    setScoreError('');
    setRecentPairedKeys([]);
    setProblemInfo(problem && (Number.isInteger(problem.minMoves) || Number.isInteger(problem.playerMinMoves))
      ? {
        minMoves: Number.isInteger(problem.minMoves) ? problem.minMoves : null,
        playerMinMoves: Number.isInteger(problem.playerMinMoves) ? problem.playerMinMoves : null,
      }
      : null);
    setModelAnswerLoading(false);
  };

  const beginDrag = (r, c) => {
    if (solved || replaying) return;
    setDragging(true);
    setTapStart(null);
    setDragStart({ r, c });
    setDragEnd({ r, c });
  };

  const enterCell = (r, c) => {
    if (!dragging) return;
    setDragEnd({ r, c });
  };

  const applyRotation = (sel) => {
    if (!sel?.valid) {
      setDragStart(null);
      setDragEnd(null);
      setTapStart(null);
      return;
    }

    const rotateNow = () => {
      const nextBoard = rotateRight(safeBoard, sel);
      const currentPairedKeys = getPairedCellKeys(safeBoard);
      const nextPairedKeys = getPairedCellKeys(nextBoard);
      const newPaired = Array.from(nextPairedKeys).filter((key) => !currentPairedKeys.has(key));

      setBoard(nextBoard);
      setMoveLog((log) => [...log, { rMin: sel.rMin, cMin: sel.cMin, size: sel.size }]);
      setMoves((m) => m + 1);
      playRotateSound();

      if (newPaired.length > 0) {
        playNewPairSound();
        setRecentPairedKeys(newPaired);
        clearTimeout(recentPairTimeoutRef.current);
        recentPairTimeoutRef.current = setTimeout(() => setRecentPairedKeys([]), 650);
      }
    };

    animateRotation(sel, { onRotate: rotateNow });

    setDragStart(null);
    setDragEnd(null);
    setTapStart(null);
  };

  const endDrag = () => {
    if (!dragging) return;
    setDragging(false);
    applyRotation(selection);
  };

  const handleTapSelection = (r, c) => {
    if (solved || replaying) return;

    if (!tapStart) {
      setTapStart({ r, c });
      setDragStart({ r, c });
      setDragEnd({ r, c });
      return;
    }

    if (tapStart.r === r && tapStart.c === c) {
      setTapStart(null);
      setDragStart(null);
      setDragEnd(null);
      return;
    }

    const nextTap = { r, c };
    const diagonal = Math.abs(tapStart.r - r) === Math.abs(tapStart.c - c);
    const nextSelection = getSelection(tapStart, nextTap);
    if (diagonal && nextSelection?.valid) {
      applyRotation(nextSelection);
      return;
    }

    setTapStart(nextTap);
    setDragStart(nextTap);
    setDragEnd(nextTap);
  };

  useEffect(() => () => {
    clearTimeout(recentPairTimeoutRef.current);
    clearInterval(replayIntervalRef.current);
  }, []);

  const submitHighScore = (event) => {
    event.preventDefault();
    if (!pendingScore) return;

    const trimmedMessage = message.trim();
    if (!trimmedMessage) {
      setScoreError('一言メッセージを入力してください。');
      return;
    }

    setPendingScore(null);
    setMessage('');
    setScoreError('');
  };

  const replaySteps = (seedBoard, steps, title) => {
    const seed = getReplayBoard(seedBoard);
    const normalizedSteps = normalizeMoveLog(steps);
    if (!seed) return;

    clearInterval(replayIntervalRef.current);
    setReplayBoard(cloneBoard(seed));
    setReplayTitle(title);
    if (normalizedSteps.length === 0) {
      setReplayRunning(false);
      setRotationFx(null);
      return;
    }

    let index = 0;
    setReplayRunning(true);
    replayIntervalRef.current = setInterval(() => {
      if (index >= normalizedSteps.length) {
        clearInterval(replayIntervalRef.current);
        setReplayRunning(false);
        setRotationFx(null);
        return;
      }
      const step = normalizedSteps[index];
      animateRotation(step, {
        withBlink: true,
        onRotate: () => {
          setReplayBoard((prev) => rotateRight(getReplayBoard(prev) ?? seed, step));
        },
      });
      index += 1;
    }, 760);
  };

  /*
  const playModelAnswer = async () => {
    if (!MODEL_ANSWER_ENABLED || !initialBoard || modelAnswerLoading) return;
    setModelAnswerLoading(true);
    try {
      const response = await fetch(HIGHSCORES_API_PATH, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'model',
          initialBoard,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setReplayTitle(`模範解答の取得失敗: ${data.error ?? 'unknown error'}`);
        return;
      }
      if (!Array.isArray(data.path)) {
        setReplayTitle('模範解答を計算できませんでした');
        return;
      }
      if (Number.isInteger(data.minMoves)) {
        setProblemInfo((prev) => ({
          minMoves: data.minMoves,
          playerMinMoves: Number.isInteger(prev?.playerMinMoves) ? prev.playerMinMoves : null,
          playerName: String(prev?.playerName ?? ''),
        }));
      }
      replaySteps(initialBoard, data.path, `模範解答（最短 ${data.minMoves ?? '?'} 手）`);
    } finally {
      setModelAnswerLoading(false);
    }
  };
  */

  const playModelAnswer = async () => {
    if (!MODEL_ANSWER_ENABLED || !initialBoard || modelAnswerLoading) return;
    setModelAnswerLoading(true);
    try {
      const result = calculateMinMoves(initialBoard, { includePath: true, timeoutMs: 15000, maxVisited: 2000000 });

      if (!Array.isArray(result.path)) {
        setReplayTitle('模範解答を計算できませんでした');
        return;
      }
      if (Number.isInteger(result.minMoves)) {
        setProblemInfo((prev) => ({
          minMoves: result.minMoves,
          playerMinMoves: Number.isInteger(prev?.playerMinMoves) ? prev.playerMinMoves : null,
        }));
      }
      replaySteps(initialBoard, result.path, `模範解答（最短 ${result.minMoves ?? '?'} 手）`);
    } finally {
      setModelAnswerLoading(false);
    }
  };

  return (
    <main className="container" onMouseUp={endDrag} onMouseLeave={endDrag}>
      <h1>回転型ペア成立ゲーム</h1>
      <p className="desc">PCはドラッグ、スマホは対角の2マスを順番にタップして 2x2 〜 3x3 の正方形を右回転させ、ペアを8組そろえてください。</p>
      
      <div className="status">
        <span>手数: {moves}</span>
        <span>ペア数: {pairs} / {PAIR_TARGET}</span>
        <span>経過時間: {formatElapsed(elapsedMs)}</span>
        <button onClick={resetGame}>新しい盤面</button>
      </div>

      <div className={`board ${rotationFx?.phase === 'spin' ? 'board-rotating' : ''}`}>
        {activeOutline && (
          <div
            className={`rotation-outline ${rotationFx?.phase === 'blink' ? 'blink' : ''} ${rotationFx?.phase === 'spin' ? 'spin' : ''}`}
            style={{
              top: `calc(${activeOutline.rMin} * (var(--size) + var(--gap)) + var(--gap))`,
              left: `calc(${activeOutline.cMin} * (var(--size) + var(--gap)) + var(--gap))`,
              width: `calc(${activeOutline.size} * var(--size) + (${activeOutline.size - 1}) * var(--gap))`,
              height: `calc(${activeOutline.size} * var(--size) + (${activeOutline.size - 1}) * var(--gap))`,
            }}
          />
        )}
        {displayBoard.map((row, r) =>
          row.map((value, c) => {
            const selected = selection?.valid && inSelection(r, c, selection);
            const paired = pairedCellKeys.has(`${r}-${c}`);
            const recentlyPaired = recentPairedKeys.includes(`${r}-${c}`);
            const invalidSelected = selection && !selection.valid && dragStart && dragEnd && inSelection(r, c, {
              rMin: Math.min(dragStart.r, dragEnd.r),
              cMin: Math.min(dragStart.c, dragEnd.c),
              size: Math.max(Math.abs(dragStart.r - dragEnd.r), Math.abs(dragStart.c - dragEnd.c)) + 1,
            });

            const blinkTarget = rotationFx?.phase === 'blink' && inSelection(r, c, rotationFx);

            return (
              <button
                key={`${r}-${c}`}
                className={`tile ${selected ? 'selected' : ''} ${invalidSelected ? 'invalid' : ''} ${paired ? 'paired' : ''} ${recentlyPaired ? 'paired-new' : ''} ${blinkTarget ? 'replay-target' : ''}`}
                onMouseDown={() => beginDrag(r, c)}
                onMouseEnter={() => enterCell(r, c)}
                onTouchEnd={(event) => {
                  event.preventDefault();
                  handleTapSelection(r, c);
                }}
              >
                {value}
              </button>
            );
          })
        )}
      </div>

      <p className="message">
        {solved ? `終了！ペア8組達成です。タイム: ${formatElapsed(finalElapsedMs ?? elapsedMs)}` : '※ 正方形(2x2〜3x3)だけ回転できます'}
      </p>
      {solved && (
        <>
          <p className="hint">
            この盤面の理論最短手数: {Number.isInteger(problemInfo?.minMoves) ? problemInfo.minMoves : '計算中/未確定'}
          </p>
          <p className="hint">
            プレイヤー最短手数: {Number.isInteger(problemInfo?.playerMinMoves) ? problemInfo.playerMinMoves : '未記録'}
            {Number.isInteger(problemInfo?.playerMinMoves) && problemInfo?.playerName ? `（${problemInfo.playerName}）` : ''}
          </p>
        </>
      )}
      <p className="hint">盤面が表示されない場合は「新しい盤面」を押してください。</p>

      <div className="replay-controls">
        <button
          onClick={() => {
            if (!initialBoard) return;
            replaySteps(initialBoard, moveLog, 'あなたのプレイを再生中');
          }}
          disabled={!solved || !initialBoard}
        >
          自分の操作を再生
        </button>
        <button
          onClick={() => {
            clearInterval(replayIntervalRef.current);
            setReplayBoard(null);
            setReplayTitle('');
            setReplayRunning(false);
            setRotationFx(null);
          }}
          disabled={!replaying}
        >
          再生を閉じる
        </button>
        <button
          onClick={() => startGameWithSeed(initialBoard, problemInfo)}
          disabled={!solved || !initialBoard}
        >
          同じ盤面でリプレイ
        </button>
        {MODEL_ANSWER_ENABLED && (
          <button
            onClick={playModelAnswer}
            disabled={!initialBoard || modelAnswerLoading}
          >
            {modelAnswerLoading ? '模範解答を計算中...' : '模範解答'}
          </button>
        )}
        {replaying && <span>{replayTitle}{replayRunning ? '（再生中）' : '（停止中）'}</span>}
      </div>

      <section className="json-tools">
        <h2>プロコン向けJSON</h2>
        <p>募集要項の形式に合わせた問題データと操作データです。コピーして利用できます。</p>
        <details>
          <summary>問題フォーマット（startsAt / problem.field）</summary>
          <pre>{problemJson}</pre>
        </details>
        <details>
          <summary>操作フォーマット（ops: x, y, n）</summary>
          <pre>{opsJson}</pre>
        </details>
      </section>

      {pendingScore && (
        <section className="score-entry">
          <h2>TOP {SCORE_LIMIT} 入り！一言メッセージを入力してください</h2>
          <p>記録: {formatElapsed(pendingScore)}</p>
          <form onSubmit={submitHighScore}>
            <input
              type="text"
              value={message}
              maxLength={40}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="一言メッセージ（40文字まで）"
            />
            <button type="submit">保存</button>
          </form>
          {scoreError && <p className="error">{scoreError}</p>}
        </section>
      )}

    </main>
  );
}
