export function assertRatingConsistency(
  scoreRating: string,
  promptRating: string,
  context: string
): void {
  if (scoreRating !== promptRating) {
    console.warn(
      `[RATING_INCONSISTENCY] ${context}: score gerou "${scoreRating}" ` +
      `mas prompt recebeu "${promptRating}". Usando score como fonte de verdade.`
    );
    // Lança erro apenas se divergência for maior que 1 nível
    const levels = ['AAA','AA','A','BBB','BB','B','CCC','CC','C','D'];
    const diff = Math.abs(levels.indexOf(scoreRating) - levels.indexOf(promptRating));
    if (diff > 1) {
      throw new Error(
        `Rating inconsistency detected: score="${scoreRating}", prompt="${promptRating}" — diff=${diff} levels`
      );
    }
  }
}
