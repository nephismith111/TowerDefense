export const generateOrthogonalPath = ({
  width,
  height,
  gridSize,
  random = Math.random,
  edgePadding = 2,
  selfPadding = 2,
  maxAttempts = 60,
  maxVerticalRun = 6,
  minVerticalMoves = 6,
  minVerticalBursts = 2,
  minVerticalBurst = 4,
  minRightBurst = 4
}) => {
  const cols = Math.floor(width / gridSize);
  const rows = Math.floor(height / gridSize);

  const minRow = Math.max(1, edgePadding);
  const maxRow = Math.max(minRow, rows - 1 - edgePadding);
  const tailExclusion = Math.max(1, selfPadding + 1);
  const maxSteps = cols * (rows + cols);

  const toPoint = (cell) => ({ x: cell.col * gridSize, y: cell.row * gridSize });
  const toKey = (col, row) => `${col},${row}`;

  const weightedPick = (entries) => {
    const total = entries.reduce((sum, entry) => sum + entry.weight, 0);
    if (total <= 0) return entries[0]?.value;
    const roll = random() * total;
    let cursor = 0;
    for (let i = 0; i < entries.length; i += 1) {
      cursor += entries[i].weight;
      if (roll <= cursor) return entries[i].value;
    }
    return entries[entries.length - 1]?.value;
  };

  const isCellClear = (nextCol, nextRow, cells, occupied) => {
    if (nextCol < 0 || nextCol > cols || nextRow < minRow || nextRow > maxRow) return false;
    const key = toKey(nextCol, nextRow);
    if (occupied.has(key)) return false;

    const safeUpperBound = Math.max(0, cells.length - tailExclusion);
    for (let i = 0; i < safeUpperBound; i += 1) {
      const prev = cells[i];
      if (
        Math.abs(prev.col - nextCol) <= selfPadding
        && Math.abs(prev.row - nextRow) <= selfPadding
      ) {
        return false;
      }
    }
    return true;
  };

  const compressCells = (cells) => {
    if (cells.length === 0) return [];
    if (cells.length === 1) return [toPoint(cells[0])];

    const points = [toPoint(cells[0])];
    let lastDx = cells[1].col - cells[0].col;
    let lastDy = cells[1].row - cells[0].row;

    for (let i = 2; i < cells.length; i += 1) {
      const dx = cells[i].col - cells[i - 1].col;
      const dy = cells[i].row - cells[i - 1].row;
      if (dx !== lastDx || dy !== lastDy) {
        points.push(toPoint(cells[i - 1]));
        lastDx = dx;
        lastDy = dy;
      }
    }

    points.push(toPoint(cells[cells.length - 1]));
    return points;
  };

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    let col = 0;
    let row = Math.floor(random() * (maxRow - minRow + 1)) + minRow;
    const cells = [{ col, row }];
    const occupied = new Set([toKey(col, row)]);
    let lastDirection = 'right';
    let verticalMoves = 0;
    let verticalBursts = 0;
    let sawUp = false;
    let sawDown = false;
    let activeVerticalDirection = null;
    let verticalBurstRemaining = 0;
    let mustGoRight = 0;
    let steps = 0;

    while (col < cols && steps < maxSteps) {
      const remainingCols = cols - col;
      const candidates = [];
      const options = [
        { value: 'right', dc: 1, dr: 0 },
        { value: 'up', dc: 0, dr: -1 },
        { value: 'down', dc: 0, dr: 1 }
      ];

      for (let i = 0; i < options.length; i += 1) {
        const option = options[i];
        if (mustGoRight > 0 && option.value !== 'right') continue;
        if (activeVerticalDirection && option.value !== 'right' && option.value !== activeVerticalDirection) continue;
        if (
          option.value !== 'right'
          && activeVerticalDirection
          && option.value === activeVerticalDirection
          && verticalBurstRemaining <= 0
        ) {
          continue;
        }

        const nextCol = col + option.dc;
        const nextRow = row + option.dr;
        if (!isCellClear(nextCol, nextRow, cells, occupied)) continue;

        let weight = 1;
        if (option.value === 'right') {
          weight = 2.2;
          if (lastDirection !== 'right') weight += 1.3;
          if (remainingCols <= 4) weight += 6;
          if (mustGoRight > 0) weight += 8;
        } else {
          weight = 2.4;
          if (lastDirection === 'right') weight += 0.8;
          if (remainingCols <= 3) weight *= 0.25;
          if (activeVerticalDirection && option.value === activeVerticalDirection) weight += 6;
        }
        candidates.push({ value: option.value, weight, nextCol, nextRow });
      }

      if (candidates.length === 0) {
        break;
      }

      const chosenDirection = weightedPick(candidates);
      const chosen = candidates.find((entry) => entry.value === chosenDirection) || candidates[0];
      col = chosen.nextCol;
      row = chosen.nextRow;
      cells.push({ col, row });
      occupied.add(toKey(col, row));

      if (chosen.value === 'right') {
        if (mustGoRight > 0) {
          mustGoRight -= 1;
        }
        if (activeVerticalDirection && verticalBurstRemaining <= 0) {
          activeVerticalDirection = null;
        }
      } else {
        verticalMoves += 1;
        if (!activeVerticalDirection) {
          activeVerticalDirection = chosen.value;
          verticalBursts += 1;
          if (chosen.value === 'up') sawUp = true;
          if (chosen.value === 'down') sawDown = true;
          const burstRange = Math.max(1, maxVerticalRun - minVerticalBurst + 1);
          const burstLength = Math.min(
            maxVerticalRun,
            minVerticalBurst + Math.floor(random() * burstRange)
          );
          verticalBurstRemaining = Math.max(0, burstLength - 1);
        } else {
          verticalBurstRemaining = Math.max(0, verticalBurstRemaining - 1);
        }
        if (verticalBurstRemaining === 0) {
          mustGoRight = minRightBurst;
        }
      }
      lastDirection = chosen.value;
      steps += 1;
    }

    const hasUSShape = verticalBursts >= minVerticalBursts && sawUp && sawDown;
    if (col === cols && verticalMoves >= minVerticalMoves && hasUSShape) {
      return compressCells(cells);
    }
  }

  const midRow = Math.floor((minRow + maxRow) / 2);
  const verticalSpan = Math.max(selfPadding + 2, Math.floor((maxRow - minRow) / 3));
  const upperRow = Math.max(minRow, midRow - verticalSpan);
  const lowerRow = Math.min(maxRow, midRow + verticalSpan);
  const firstTurnCol = Math.max(2, Math.floor(cols * 0.35));
  const secondTurnCol = Math.max(firstTurnCol + 2, Math.floor(cols * 0.7));

  return [
    { x: 0, y: midRow * gridSize },
    { x: firstTurnCol * gridSize, y: midRow * gridSize },
    { x: firstTurnCol * gridSize, y: upperRow * gridSize },
    { x: secondTurnCol * gridSize, y: upperRow * gridSize },
    { x: secondTurnCol * gridSize, y: lowerRow * gridSize },
    { x: width, y: lowerRow * gridSize }
  ];
};

export const expandPathToCells = (points, gridSize) => {
  if (!Array.isArray(points) || points.length === 0) return [];
  const cells = [{ col: points[0].x / gridSize, row: points[0].y / gridSize }];

  for (let i = 0; i < points.length - 1; i += 1) {
    const start = points[i];
    const end = points[i + 1];
    const startCol = start.x / gridSize;
    const startRow = start.y / gridSize;
    const endCol = end.x / gridSize;
    const endRow = end.y / gridSize;

    if (startCol === endCol) {
      const step = startRow < endRow ? 1 : -1;
      for (let row = startRow + step; row !== endRow + step; row += step) {
        cells.push({ col: startCol, row });
      }
    } else if (startRow === endRow) {
      const step = startCol < endCol ? 1 : -1;
      for (let col = startCol + step; col !== endCol + step; col += step) {
        cells.push({ col, row: startRow });
      }
    }
  }
  return cells;
};
