let currentGame = null;

export const setGame = (instance) => {
  currentGame = instance;
};

export const getGame = () => currentGame;
