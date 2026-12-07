
const SIZE = 4;
const CELL_COUNT = SIZE * SIZE;
const PAIR_TARGET = 8;

// 操作と回転後のマスの対応関係を事前計算する
const MOVES = (() => {
  const list = [];

  for (let rMin = 0; rMin < SIZE; rMin++) {
    for (let cMin = 0; cMin < SIZE; cMin++) {
      for (let size = 2; size <= 3; size++) {
        if (rMin + size > SIZE || cMin + size > SIZE) continue;

        // perm[dst] = src
        const perm = Array.from(
          { length: CELL_COUNT },
          (_, i) => i
        );

        for (let i = 0; i < size; i++) {
          for (let j = 0; j < size; j++) {
            const srcRow = rMin + i;
            const srcCol = cMin + j;
            const dstRow = rMin + j;
            const dstCol = cMin + size - 1 - i;

            const src = srcRow * SIZE + srcCol;
            const dst = dstRow * SIZE + dstCol;

            perm[dst] = src;
          }
        }

        list.push({
          move: { rMin, cMin, size },
          perm,
        });
      }
    }
  }

  return list;
})();

// 2つのマスが上下左右に隣接しているか
function areAdjacent(a, b) {
  const diff = Math.abs(a - b);

  return (
    diff === SIZE ||
    (diff === 1 && Math.floor(a / SIZE) === Math.floor(b / SIZE))
  );
}

// 盤面を16文字の文字列に変換する
// 各マスの値は0～65535の整数を想定
function encodeBoard(board) {
  return String.fromCharCode(...board);
}

// 文字列形式の盤面からペア数を計算する
function countPairsEncoded(state, counts, first, second, touched) {
  let uniqueCount = 0;

  for (let i = 0; i < CELL_COUNT; i++) {
    const value = state.charCodeAt(i);

    if (counts[value] === 0) {
      first[value] = i;
      touched[uniqueCount++] = value;
    } else if (counts[value] === 1) {
      second[value] = i;
    }

    counts[value]++;
  }

  let pairs = 0;

  for (let i = 0; i < uniqueCount; i++) {
    const value = touched[i];

    if (
      counts[value] === 2 &&
      areAdjacent(first[value], second[value])
    ) {
      pairs++;
    }

    counts[value] = 0;
  }

  return pairs;
}

// 事前計算した対応関係を使って回転する
function rotateEncoded(state, perm) {
  const next = new Array(CELL_COUNT);

  for (let i = 0; i < CELL_COUNT; i++) {
    next[i] = state.charAt(perm[i]);
  }

  return next.join('');
}

function createResult(minMoves, exact, reason, path = null) {
  return {
    minMoves,
    exact,
    reason,
    path: Array.isArray(path)
      ? path.map((move) => ({ ...move }))
      : null,
  };
}

export function calculateMinMoves(board, options = {}) {
  const maxVisited = Number.isInteger(options.maxVisited)
    ? options.maxVisited
    : 1800000;

  const timeoutMs = Number.isInteger(options.timeoutMs)
    ? options.timeoutMs
    : 10000;

  const includePath = options.includePath === true;

  if (
    !Array.isArray(board) ||
    board.length !== SIZE ||
    board.some((row) => !Array.isArray(row) || row.length !== SIZE)
  ) {
    throw new Error('board must be a 4x4 array.');
  }

  const flatBoard = board.flat();

  if (
    flatBoard.some(
      (value) =>
        !Number.isInteger(value) ||
        value < 0 ||
        value > 65535
    )
  ) {
    throw new Error('Board values must be integers from 0 to 65535.');
  }

  const startKey = encodeBoard(flatBoard);

  const counts = new Uint8Array(65536);
  const first = new Uint8Array(65536);
  const second = new Uint8Array(65536);
  const touched = new Uint16Array(CELL_COUNT);

  if (
    countPairsEncoded(startKey, counts, first, second, touched) >= PAIR_TARGET
  ) {
    return createResult(0, true, '', []);
  }

  const startTime = Date.now();

  // キューには盤面文字列だけを保持する
  const queue = [startKey];
  const depths = [0];
  let head = 0;

  // 訪問済み状態
  const visited = new Set([startKey]);

  // 経路復元用。必要な場合だけ作成する
  const previous = includePath ? new Map() : null;

  while (head < queue.length) {
    // 毎回時刻を取得せず、一定回数ごとに確認する
    if ((head & 1023) === 0) {
      if (Date.now() - startTime > timeoutMs) {
        return createResult(null, false, 'timeout');
      }
    }

    if (visited.size > maxVisited) {
      return createResult(null, false, 'maxVisitedExceeded');
    }

    const current = queue[head];
    const currentDepth = depths[head];
    head++;

    for (const { move, perm } of MOVES) {
      const next = rotateEncoded(current, perm);

      if (visited.has(next)) continue;

      visited.add(next);

      const depth = currentDepth + 1;

      if (includePath) {
        previous.set(next, {
          prevKey: current,
          move,
        });
      }

      if (
        countPairsEncoded(next, counts, first, second, touched) >= PAIR_TARGET
      ) {
        if (!includePath) {
          return createResult(depth, true, '');
        }

        const path = [];
        let key = next;

        while (key !== startKey) {
          const step = previous.get(key);

          if (!step) break;

          path.push(step.move);
          key = step.prevKey;
        }

        path.reverse();

        return createResult(depth, true, '', path);
      }

      queue.push(next);
      depths.push(depth);
    }
  }

  return createResult(null, false, 'notFound');
}
