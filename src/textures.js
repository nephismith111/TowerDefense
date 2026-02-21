// Texture patterns for game elements
export const TEXTURES = {
    // Path textures - simple hash patterns
    PATH_PATTERNS: [
        'repeating-linear-gradient(90deg, #6c757d 0 18px, #4b5660 18px 36px)',
        'repeating-linear-gradient(45deg, rgba(255,255,255,0.08) 0 8px, rgba(0,0,0,0.15) 8px 16px)',
        'repeating-linear-gradient(135deg, #5f676d 0 12px, #2d3436 12px 24px)'
    ],
    
    // Background patterns - subtle dot pattern
    BACKGROUND_PATTERNS: [
        'radial-gradient(circle at 16px 16px, rgba(255,255,255,0.04) 0 2px, transparent 2px)',
        'linear-gradient(135deg, rgba(255,255,255,0.02) 0%, rgba(0,0,0,0.35) 100%)'
    ],
    
    // Tower patterns
    TOWER_PATTERNS: {
        DEFAULT: 'linear-gradient(135deg, rgba(255,255,255,0.12) 0%, rgba(0,0,0,0.25) 100%)',
        RAPID: 'conic-gradient(from 0deg, #2ecc71 0%, #1abc9c 40%, #2ecc71 100%)',
        BALANCED: 'linear-gradient(135deg, #2980b9 0%, #6dd5fa 100%)',
        SNIPER: 'repeating-linear-gradient(135deg, #c0392b 0 6px, #8e1f19 6px 12px)',
        SPLASH: 'radial-gradient(circle at center, #f39c12 0%, #e67e22 45%, #d35400 100%)',
        SLOW: 'repeating-conic-gradient(from 45deg, #8e44ad 0 20deg, #663399 20deg 40deg)',
        FREEZE: 'linear-gradient(160deg, #74ebd5 0%, #ACB6E5 100%)',
        POISON: 'repeating-linear-gradient(45deg, #6c3483 0 8px, #512e5f 8px 16px)',
        SPREADSHOT: 'conic-gradient(from 0deg, #f9ca24 0 20deg, #f0932b 20deg 40deg, #f9ca24 40deg 360deg)',
        LASER: 'linear-gradient(90deg, #ffffff 0%, #dcdde1 50%, #ffffff 100%)',
        MONEY: 'linear-gradient(140deg, #f9f586 0%, #fbc531 45%, #f5a623 100%)',
        VELOCITY: 'linear-gradient(120deg, #00c6ff 0%, #0072ff 100%)'
    },
    
    // Enemy patterns
    ENEMY_PATTERNS: {
        DEFAULT: 'linear-gradient(135deg, rgba(255,255,255,0.08), rgba(0,0,0,0.25))',
        STANDARD: 'radial-gradient(circle at center, #ff6b6b 0%, #c0392b 100%)',
        FAST: 'linear-gradient(120deg, #f9d423 0%, #ff4e50 100%)',
        SLOW_TANK: 'linear-gradient(135deg, #2c3e50 0%, #4b79a1 100%)',
        SHIELDED: 'repeating-linear-gradient(135deg, rgba(255,255,255,0.18) 0 8px, rgba(0,0,0,0.18) 8px 16px)',
        REGENERATOR: 'linear-gradient(160deg, #ff7eb3 0%, #ff758c 50%, #ff7eb3 100%)',
        INVISIBLE: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.2) 0 6px, rgba(255,255,255,0.08) 6px 12px)',
        HEALER: 'linear-gradient(135deg, #6dd5ed 0%, #2193b0 100%)',
        STUNNER: 'linear-gradient(135deg, #8e2de2 0%, #4a00e0 100%)',
        SPLITTER: 'linear-gradient(120deg, #56ab2f 0%, #a8e063 100%)',
        DESTROYER: 'linear-gradient(135deg, #c0392b 0%, #8e0e00 100%)',
        SKY_BOMBER: 'linear-gradient(135deg, #7f8c8d 0%, #2c3e50 100%)',
        BOMBER: 'linear-gradient(135deg, #ff416c 0%, #ff4b2b 100%)'
    }
};
