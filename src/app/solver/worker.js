import { calculateMinMoves } from './main';

self.onmessage = (event) => {
  const { board, options } = event.data;

  try {
    // 最短手数・経路を計算
    const result = calculateMinMoves(board, options);

    // 計算結果をメインスレッドに返す
    self.postMessage({
      success: true,
      result,
    });
  } catch (error) {
    self.postMessage({
      success: false,
      error: error.message,
    });
  }
};