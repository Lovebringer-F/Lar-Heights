// Module constants, setting keys, and localization helpers for LAR - Heights.

export const MODULE_ID = 'lar-heights';
export const PATREON_URL = 'https://www.patreon.com/larbattlemaps';

export const SETTING_ENABLE_BRIDGES = 'enableBridges';
export const SETTING_MAX_STEP_UP = 'maxStepUp';
export const SETTING_PROMPT_BRIDGE = 'promptBridgeClimb';
export const SETTING_IGNORE_FLYING = 'ignoreFlying';

export const OPT_SKIP_ELEVATION = 'larHeightsSkip';
export const DEFAULT_DRAWING_COLOR = '#808080';

export const DIRECTIONS = [
    { val: 0, key: 'LAR_HEIGHTS.Panel.DirN', arrow: '↑' },
    { val: 45, key: 'LAR_HEIGHTS.Panel.DirNE', arrow: '↗' },
    { val: 90, key: 'LAR_HEIGHTS.Panel.DirE', arrow: '→' },
    { val: 135, key: 'LAR_HEIGHTS.Panel.DirSE', arrow: '↘' },
    { val: 180, key: 'LAR_HEIGHTS.Panel.DirS', arrow: '↓' },
    { val: 225, key: 'LAR_HEIGHTS.Panel.DirSW', arrow: '↙' },
    { val: 270, key: 'LAR_HEIGHTS.Panel.DirW', arrow: '←' },
    { val: 315, key: 'LAR_HEIGHTS.Panel.DirNW', arrow: '↖' }
];

export function toBool(val) {
    return val === true || val === 'true';
}

export function toFiniteNumber(val, fallback = 0) {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
}

export function readRegionConfig(regionDoc) {
    const raw = regionDoc?.flags?.[MODULE_ID] || {};
    const type = (raw.type === 'flat' || raw.type === 'stairs') ? raw.type : 'none';
    const topElev = raw.topElev !== undefined ? toFiniteNumber(raw.topElev, 10) : 10;
    const bottomElev = raw.bottomElev !== undefined ? toFiniteNumber(raw.bottomElev, 0) : 0;
    const direction = raw.direction !== undefined ? toFiniteNumber(raw.direction, 0) : 0;
    const outlineOp = raw.outlineOp !== undefined ? Math.max(0, Math.min(100, toFiniteNumber(raw.outlineOp, 50))) : 50;

    return {
        type,
        topElev,
        bottomElev,
        direction,
        allowPassUnder: type === 'flat' && toBool(raw.allowPassUnder),
        showOutline: toBool(raw.showOutline),
        outlineOp,
        useRegionColor: toBool(raw.useRegionColor),
        visPlayers: toBool(raw.visPlayers)
    };
}

export function loc(key, data = null) {
    try {
        if (data && typeof game?.i18n?.format === 'function' && game.i18n.has?.(key)) {
            return game.i18n.format(key, data);
        }
        if (typeof game?.i18n?.localize === 'function' && (!game.i18n.has || game.i18n.has(key))) {
            const val = game.i18n.localize(key);
            if (val && val !== key) return val;
        }
    } catch (_) {}
    return key;
}
