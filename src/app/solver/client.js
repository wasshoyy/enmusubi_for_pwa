export function calculateMinMovesInWorker(board, options = {}) {
  return new Promise((resolve, reject) => {
    // Workerを起動
    const worker = new Worker(
      new URL('./worker.js', import.meta.url),
      { type: 'module' }
    );

    // 計算結果を受信
    worker.onmessage = (event) => {
      const { success, result, error } = event.data;

      worker.terminate();

      if (success) {
        resolve(result);
      } else {
        reject(new Error(error));
      }
    };

    // Worker自体のエラーを処理
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(event.message));
    };

    // 盤面とオプションを送信
    worker.postMessage({ board, options });
  });
}