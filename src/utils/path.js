export const generateOrthogonalPath = ({
  width,
  height,
  gridSize,
  random = Math.random,
  minHorizontal = 1,
  maxHorizontal = 3,
  minVertical = 2,
  maxVertical = 5
}) => {
  const cols = Math.floor(width / gridSize);
  const rows = Math.floor(height / gridSize);
  const clampRow = (row) => Math.max(1, Math.min(rows - 2, row));
  const extraTurnChance = 0.4;

  let row = clampRow(Math.floor(random() * (rows - 4)) + 2);
  let col = 0;

  const toPoint = (c, r) => ({ x: c * gridSize, y: r * gridSize });
  const points = [toPoint(col, row)];

  while (col < cols) {
    const horizontalSteps = Math.max(
      1,
      Math.min(
        maxHorizontal,
        Math.floor(random() * (maxHorizontal - minHorizontal + 1)) + minHorizontal
      )
    );
    col = Math.min(cols, col + horizontalSteps);
    points.push(toPoint(col, row));
    if (col >= cols) break;

    const directions = [];
    if (row > 1) directions.push(-1);
    if (row < rows - 2) directions.push(1);

    if (directions.length > 0) {
      let turns = 0;
      let lastDirection = null;
      do {
        const directionOptions = directions.filter((dir) => dir !== lastDirection);
        const directionPool = directionOptions.length > 0 ? directionOptions : directions;
        const direction = directionPool[Math.floor(random() * directionPool.length)];
        const verticalSteps = Math.floor(random() * (maxVertical - minVertical + 1)) + minVertical;
        row = clampRow(row + direction * verticalSteps);
        points.push(toPoint(col, row));
        lastDirection = direction;
        turns += 1;
      } while (turns < 2 && random() < extraTurnChance);
    }
  }

  if (points[points.length - 1].x !== width) {
    points.push({ x: width, y: points[points.length - 1].y });
  }

  return points;
};
