import { getGame } from '../state/global-game.js';
import { ENEMY_HOTKEYS, ENEMY_SPECIAL_KEYS, ENEMY_UPGRADES, AUTO_WAVE_CONFIG, HAILSTORM_KEY } from '../constants/enemyControls.js';

let attachedDocument = null;

const isTextInput = (target) => {
  if (!target) return false;
  const tag = target.tagName?.toLowerCase();
  return tag === 'input' || tag === 'textarea' || target.isContentEditable;
};

const handleKeyDown = (event) => {
  const game = getGame();
  if (!game || game.gameOver) return;
  if (isTextInput(event.target)) return;

  const { key, code } = event;
  const lowerKey = key.toLowerCase();

  if (code === AUTO_WAVE_CONFIG.keyCode) {
    if (game.triggerEnemyAutoWave()) {
      event.preventDefault();
    }
    return;
  }

  if (lowerKey === HAILSTORM_KEY) {
    if (game.triggerHailstorm()) {
      event.preventDefault();
    }
    return;
  }

  const hotkeyType = ENEMY_HOTKEYS[key];
  if (hotkeyType) {
    if (game.enqueueEnemyByType(hotkeyType)) {
      event.preventDefault();
    }
    return;
  }

  const specialEntry = Object.values(ENEMY_SPECIAL_KEYS).find((entry) => entry.key === lowerKey);
  if (specialEntry) {
    if (game.enqueueEnemyByType(specialEntry.type)) {
      event.preventDefault();
    }
    return;
  }

  const upgradeEntry = Object.entries(ENEMY_UPGRADES).find(([, details]) => details.key === lowerKey);
  if (upgradeEntry) {
    const [upgradeId] = upgradeEntry;
    if (game.applyEnemyUpgrade(upgradeId)) {
      event.preventDefault();
    }
  }
};

export const attachEnemyControls = (documentRef) => {
  if (!documentRef || documentRef === attachedDocument) return;
  if (attachedDocument) {
    attachedDocument.removeEventListener('keydown', handleKeyDown);
  }
  attachedDocument = documentRef;
  attachedDocument.addEventListener('keydown', handleKeyDown);
};
