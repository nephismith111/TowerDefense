import { getGame } from '../state/global-game.js';
import { SUPPORT_UPGRADE_KEYS, SUPPORT_SPECIAL_KEYS } from '../constants/supportControls.js';

let attachedDocument = null;

const isTextInput = (target) => {
  if (!target) return false;
  const tag = target.tagName?.toLowerCase();
  if (tag === 'input' || tag === 'textarea') {
    return !target.hasAttribute('readonly');
  }
  return target.isContentEditable;
};

const handleKeyDown = (event) => {
  const game = getGame();
  if (!game || game.gameOver) return;
  if (isTextInput(event.target)) return;

  const key = event.key.toLowerCase();
  const upgradeType = SUPPORT_UPGRADE_KEYS[key];
  if (upgradeType) {
    game.purchasePowerup(upgradeType);
    event.preventDefault();
    return;
  }

  const specialType = SUPPORT_SPECIAL_KEYS[key];
  if (specialType === 'screenBurst') {
    if (game.triggerScreenBurst()) {
      event.preventDefault();
    }
    return;
  }

  if (specialType === 'freezePulse') {
    if (game.armFreezePulse()) {
      event.preventDefault();
    }
  }
};

export const attachSupportControls = (documentRef) => {
  if (!documentRef || documentRef === attachedDocument) return;
  if (attachedDocument) {
    attachedDocument.removeEventListener('keydown', handleKeyDown);
  }
  attachedDocument = documentRef;
  attachedDocument.addEventListener('keydown', handleKeyDown);
};
