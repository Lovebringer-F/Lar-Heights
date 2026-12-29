// Elevation resolution engine: flight protection, steep gradients, pass-under bridges, and Levels floor detection.

import {
    MODULE_ID,
    SETTING_ENABLE_BRIDGES,
    SETTING_MAX_STEP_UP,
    SETTING_PROMPT_BRIDGE,
    SETTING_IGNORE_FLYING,
    readRegionConfig,
    toFiniteNumber
} from './constants.js';
import {
    isPointInRegion,
    calculateGradientElevation
} from './geometry.js';

const GROUND_EPS = 2;

export function getElevationSettings() {
    try {
        return {
            enableBridges: Boolean(game.settings.get(MODULE_ID, SETTING_ENABLE_BRIDGES)),
            maxStepUp: Math.max(0, toFiniteNumber(game.settings.get(MODULE_ID, SETTING_MAX_STEP_UP), 5)),
            promptBridgeClimb: Boolean(game.settings.get(MODULE_ID, SETTING_PROMPT_BRIDGE)),
            ignoreFlying: Boolean(game.settings.get(MODULE_ID, SETTING_IGNORE_FLYING))
        };
    } catch (_) {
        return {
            enableBridges: true,
            maxStepUp: 5,
            promptBridgeClimb: false,
            ignoreFlying: true
        };
    }
}

export function isTokenFlying(tokenDoc, settings = null) {
    const cfg = settings || getElevationSettings();
    if (!cfg.ignoreFlying || !tokenDoc) return false;

    if (tokenDoc.movementAction === 'fly') return true;

    const flyKeys = ['fly', 'flying', 'hover'];
    for (const k of flyKeys) {
        if (tokenDoc.hasStatusEffect?.(k)) return true;
        if (tokenDoc.actor?.statuses?.has?.(k)) return true;
    }

    return false;
}

export function getBaseFloorElevation(scene, currentZ, tokenDoc = null) {
    const z = toFiniteNumber(currentZ, 0);

    // 1. Levels module support (scene.flags.levels.sceneLevels)
    const levelsList = scene?.flags?.levels?.sceneLevels;
    if (Array.isArray(levelsList) && levelsList.length > 0) {
        let bestBottom = null;
        for (const entry of levelsList) {
            if (!Array.isArray(entry) || entry.length < 2) continue;
            const bottom = Number(entry[0]);
            const top = Number(entry[1]);
            if (!Number.isFinite(bottom) || !Number.isFinite(top)) continue;
            if (z >= bottom - 0.5 && z <= top + 0.5) {
                if (bestBottom === null || bottom > bestBottom) {
                    bestBottom = bottom;
                }
            }
        }
        if (bestBottom !== null) return bestBottom;
    }

    // 2. Foundry v14 native scene levels support
    if (tokenDoc?.level && typeof tokenDoc.level === 'object') {
        const b = Number(tokenDoc.level.elevation?.bottom);
        if (Number.isFinite(b)) return b;
    }
    if (typeof tokenDoc?.level === 'string' && scene?.levels?.get) {
        const lvl = scene.levels.get(tokenDoc.level);
        const b = Number(lvl?.elevation?.bottom);
        if (Number.isFinite(b)) return b;
    }
    if (scene && canvas?.scene === scene && canvas?.level) {
        const b = Number(canvas.level.elevation?.bottom);
        if (Number.isFinite(b)) return b;
    }

    return 0;
}

export function getRegionsAtPoint(scene, x, y) {
    const regions = scene?.regions;
    if (!regions) return [];

    const results = [];
    for (const regionDoc of regions) {
        const cfg = readRegionConfig(regionDoc);
        if (cfg.type !== 'flat' && cfg.type !== 'stairs') continue;
        if (!isPointInRegion(regionDoc, x, y)) continue;

        const computedElev = cfg.type === 'stairs'
            ? calculateGradientElevation(regionDoc, x, y, cfg)
            : cfg.topElev;
        const minElev = cfg.type === 'stairs' ? Math.min(cfg.topElev, cfg.bottomElev) : cfg.topElev;
        const maxElev = cfg.type === 'stairs' ? Math.max(cfg.topElev, cfg.bottomElev) : cfg.topElev;

        results.push({
            id: regionDoc.id,
            regionDoc,
            type: cfg.type,
            topElev: cfg.topElev,
            bottomElev: cfg.type === 'stairs' ? cfg.bottomElev : cfg.topElev,
            minElev,
            maxElev,
            allowPassUnder: cfg.allowPassUnder,
            computedElev
        });
    }
    return results;
}

function isGroundedOnRegion(regionEntry, z) {
    if (regionEntry.type === 'stairs') {
        return z >= regionEntry.minElev - GROUND_EPS && z <= regionEntry.maxElev + GROUND_EPS;
    }
    return Math.abs(z - regionEntry.topElev) <= GROUND_EPS;
}

/**
 * Resolves the target elevation when moving from (oldX, oldY, currentZ) to (newX, newY).
 * Returns { elevation: number | null, bridgePrompt: object | null }.
 */
export function resolveStepElevation({ scene, tokenDoc = null, oldX, oldY, currentZ, newX, newY, settings = null }) {
    const cfg = settings || getElevationSettings();
    const z = toFiniteNumber(currentZ, 0);

    if (!scene?.regions || isTokenFlying(tokenDoc, cfg)) {
        return { elevation: null, bridgePrompt: null };
    }

    const oldRegions = getRegionsAtPoint(scene, oldX, oldY);
    const newRegions = getRegionsAtPoint(scene, newX, newY);
    const baseFloor = getBaseFloorElevation(scene, z, tokenDoc);

    const groundedOldRegions = oldRegions.filter(r => isGroundedOnRegion(r, z));
    const wasGroundedOnRegion = groundedOldRegions.length > 0;
    const isAtBaseFloor = Math.abs(z - baseFloor) <= 1;
    const isAirborneOverEmpty = !wasGroundedOnRegion && !isAtBaseFloor;

    // Collect effective heights reachable from the previous position (including stair endpoints for steep ladders).
    const reachableFromHeights = [z];
    for (const r of groundedOldRegions) {
        if (r.type === 'stairs') {
            reachableFromHeights.push(r.minElev, r.maxElev);
        } else {
            reachableFromHeights.push(r.topElev);
        }
    }
    const maxReachableBase = Math.max(...reachableFromHeights);

    // Stepping off all regions onto empty ground -> auto-descent to floor of current level (if grounded on a region).
    if (newRegions.length === 0) {
        if (wasGroundedOnRegion) {
            let floorProbeZ = z;
            for (const r of groundedOldRegions) {
                if (r.type === 'stairs') {
                    const exitZ = calculateGradientElevation(r.regionDoc, newX, newY, readRegionConfig(r.regionDoc));
                    if (Math.abs(exitZ - r.topElev) <= 1 || Math.abs(exitZ - r.bottomElev) <= 1) {
                        floorProbeZ = exitZ;
                        break;
                    }
                }
            }
            const targetFloor = getBaseFloorElevation(scene, floorProbeZ, tokenDoc);
            if (z !== targetFloor) {
                return { elevation: targetFloor, bridgePrompt: null };
            }
        }
        return { elevation: null, bridgePrompt: null };
    }

    const eligible = [];
    const passedUnderBridges = [];

    for (const cand of newRegions) {
        const alreadyInside = groundedOldRegions.some(r => r.id === cand.id);

        if (cand.type === 'stairs') {
            if (alreadyInside) {
                eligible.push(cand);
                continue;
            }
            // Airborne token above the top of stairs should fly right over.
            if (isAirborneOverEmpty && z > cand.maxElev + GROUND_EPS) {
                continue;
            }
            // Grounded on another region (balcony/platform/adjacent stairs): check endpoint or midpoint connection.
            if (wasGroundedOnRegion) {
                const connects = reachableFromHeights.some(h =>
                    Math.abs(h - cand.bottomElev) <= Math.max(cfg.maxStepUp, GROUND_EPS)
                    || Math.abs(h - cand.topElev) <= Math.max(cfg.maxStepUp, GROUND_EPS)
                    || Math.abs(h - cand.computedElev) <= Math.max(cfg.maxStepUp, GROUND_EPS)
                );
                if (connects) eligible.push(cand);
                continue;
            }
            // Coming from empty space: engage steep ladders only if currentZ matches bottom or top entry
            // (or matches computedElev while grounded on base floor). Prevents mid-air flyers from snagging.
            const nearBottom = Math.abs(z - cand.bottomElev) <= GROUND_EPS;
            const nearTop = Math.abs(z - cand.topElev) <= GROUND_EPS;
            const nearGentleEntry = isAtBaseFloor && Math.abs(z - cand.computedElev) <= Math.max(cfg.maxStepUp, GROUND_EPS);
            if (nearBottom || nearTop || nearGentleEntry) {
                eligible.push(cand);
            }
            continue;
        }

        // Flat region
        const isPassUnder = cfg.enableBridges && cand.allowPassUnder;

        if (alreadyInside) {
            eligible.push(cand);
            continue;
        }

        // Token flying above a region over open air stays airborne.
        if (isAirborneOverEmpty && z > cand.topElev + GROUND_EPS) {
            continue;
        }

        if (isPassUnder) {
            const stepUpNeeded = cand.topElev - maxReachableBase;
            if (stepUpNeeded > cfg.maxStepUp) {
                passedUnderBridges.push(cand);
                continue;
            }
        }

        eligible.push(cand);
    }

    let resolvedElev = null;
    if (eligible.length > 0) {
        // Pick the highest eligible surface (preferring stairs/surfaces closest to current altitude when multiple).
        eligible.sort((a, b) => b.computedElev - a.computedElev);
        resolvedElev = eligible[0].computedElev;
    } else if (wasGroundedOnRegion && z !== baseFloor) {
        // Stepped off a region and passed underneath an overhead bridge onto base ground.
        resolvedElev = baseFloor;
    }

    let bridgePrompt = null;
    if (cfg.enableBridges && cfg.promptBridgeClimb && passedUnderBridges.length > 0) {
        passedUnderBridges.sort((a, b) => a.topElev - b.topElev);
        const lowestBridge = passedUnderBridges[0];
        const underElev = resolvedElev !== null ? resolvedElev : z;
        if (lowestBridge.topElev > underElev + cfg.maxStepUp) {
            bridgePrompt = {
                regionId: lowestBridge.id,
                regionName: lowestBridge.regionDoc?.name || 'Bridge',
                bridgeElev: lowestBridge.topElev,
                underElev
            };
        }
    }

    return {
        elevation: resolvedElev !== null && resolvedElev !== z ? resolvedElev : null,
        bridgePrompt
    };
}
