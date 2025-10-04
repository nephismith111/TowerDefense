import './styles.css';
import { createGame, runGameLoop, Logger } from './game.js';

const start = () => {
    const game = createGame();
    if (typeof window !== 'undefined') {
        window.game = game;
    }
    Logger.info('Starting game...');
    runGameLoop(game, typeof window !== 'undefined' ? window.requestAnimationFrame.bind(window) : undefined);
};

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
    start();
}
