# Implementation Log

## 2024-XX-XX
- Starting rewrite toward coop spec alignment.
- Plan: update domain/balance modules first, then rework UI/HUD, then gameplay systems, then tests.
- Constraint: keep wave counts capped near 100; scale difficulty via HP (+15%) and speed (+10%) per wave.
- Combo affects only passive income (money towers + support bounty).
- Upgrade costs scale by a percentage per purchase (no fixed cost lists).
- Added domain helpers for wave planning, combo, and upgrade economics; GameState now uses wave queues and wave bounty.
- Reworked HUD/layout for coop: support lane, team upgrades, specials, wave queue stats.
- Added support math lane, combo tracking, economy upgrade, and specials scaffolding (screen burst + freeze pulse).
- Removed versus-only control modules and legacy enemy economy constants.
- Math lane now uses global digit capture (no focus/Enter required) with reward popups; support controls show key hints.
- Specials now double in price per purchase (screen burst + freeze pulse).
