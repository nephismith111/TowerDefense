export const Logger = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3,
  level: 1,

  debug(msg) {
    if (Logger.level <= Logger.DEBUG) console.debug('[DEBUG]', msg);
  },
  info(msg) {
    if (Logger.level <= Logger.INFO) console.info('[INFO]', msg);
  },
  warn(msg) {
    if (Logger.level <= Logger.WARN) console.warn('[WARN]', msg);
  },
  error(msg) {
    if (Logger.level <= Logger.ERROR) console.error('[ERROR]', msg);
  }
};

export const setLogLevel = (level) => {
  Logger.level = level;
};
