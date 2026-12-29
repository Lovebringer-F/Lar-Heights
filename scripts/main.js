// Entry point for LAR - Heights: registers settings, movement path patch, and Foundry hooks.

import {
    MODULE_ID,
    SETTING_ENABLE_BRIDGES,
    SETTING_MAX_STEP_UP,
    SETTING_PROMPT_BRIDGE,
    SETTING_IGNORE_FLYING,
    OPT_SKIP_ELEVATION
} from './constants.js';
import {
    isTokenFlying,
    resolveStepElevation
} from './elevation.js';
import {
    syncRegionDrawings,
    deleteRegionDrawings
} from './drawings.js';
import {
    injectRegionConfigPanel,
    promptBridgeClimbDialog,
    injectPatreonBanner
} from './ui.js';

Hooks.once('init', () => {
    game.settings.register(MODULE_ID, SETTING_ENABLE_BRIDGES, {
        name: 'LAR_HEIGHTS.Settings.EnableBridges.Name',
        hint: 'LAR_HEIGHTS.Settings.EnableBridges.Hint',
        scope: 'world',
        config: true,
        type: Boolean,
        default: true
    });

    game.settings.register(MODULE_ID, SETTING_MAX_STEP_UP, {
        name: 'LAR_HEIGHTS.Settings.MaxStepUp.Name',
        hint: 'LAR_HEIGHTS.Settings.MaxStepUp.Hint',
        scope: 'world',
        config: true,
        type: Number,
        default: 5
    });

    game.settings.register(MODULE_ID, SETTING_PROMPT_BRIDGE, {
        name: 'LAR_HEIGHTS.Settings.PromptBridgeClimb.Name',
        hint: 'LAR_HEIGHTS.Settings.PromptBridgeClimb.Hint',
        scope: 'world',
        config: true,
        type: Boolean,
        default: false
    });

    game.settings.register(MODULE_ID, SETTING_IGNORE_FLYING, {
        name: 'LAR_HEIGHTS.Settings.IgnoreFlying.Name',
        hint: 'LAR_HEIGHTS.Settings.IgnoreFlying.Hint',
        scope: 'world',
        config: true,
        type: Boolean,
        default: true
    });
});

Hooks.once('ready', () => {
    const TokenClass = foundry.canvas?.placeables?.Token ?? globalThis.Token;
    const originalMethod = TokenClass?.prototype?.createTerrainMovementPath;
    if (typeof originalMethod !== 'function') return;

    TokenClass.prototype.createTerrainMovementPath = function (waypoints, ...args) {
        const tokenDoc = this.document;
        const scene = tokenDoc?.parent ?? canvas?.scene;
        if (!tokenDoc || !scene?.regions?.size || !Array.isArray(waypoints) || !waypoints.length || isTokenFlying(tokenDoc)) {
            return originalMethod.apply(this, [waypoints, ...args]);
        }

        const originX = tokenDoc.x || 0;
        const originY = tokenDoc.y || 0;
        const isMoving = waypoints.some(wp =>
            Math.abs((wp.x ?? originX) - originX) > 1 || Math.abs((wp.y ?? originY) - originY) > 1
        );
        if (!isMoving) {
            return originalMethod.apply(this, [waypoints, ...args]);
        }

        const gridSize = scene.grid?.size || canvas?.grid?.size || 100;
        const halfW = ((tokenDoc.width || 1) * gridSize) / 2;
        const halfH = ((tokenDoc.height || 1) * gridSize) / 2;

        let simX = originX + halfW;
        let simY = originY + halfH;
        let simZ = tokenDoc.elevation || 0;

        const modifiedWaypoints = waypoints.map((wp) => {
            const clone = { ...wp };
            const nextX = (clone.x ?? originX) + halfW;
            const nextY = (clone.y ?? originY) + halfH;

            if (Math.abs(nextX - simX) > 1 || Math.abs(nextY - simY) > 1) {
                const res = resolveStepElevation({
                    scene,
                    tokenDoc,
                    oldX: simX,
                    oldY: simY,
                    currentZ: simZ,
                    newX: nextX,
                    newY: nextY
                });
                if (res.elevation !== null) {
                    clone.elevation = res.elevation;
                    simZ = res.elevation;
                } else if (clone.elevation !== undefined) {
                    simZ = clone.elevation;
                }
                simX = nextX;
                simY = nextY;
            }
            return clone;
        });

        return originalMethod.apply(this, [modifiedWaypoints, ...args]);
    };
});

Hooks.on('preUpdateToken', (tokenDoc, updates, options) => {
    try {
        if (updates.x === undefined && updates.y === undefined) return;
        if (options?.[OPT_SKIP_ELEVATION]) return;

        const scene = tokenDoc.parent;
        if (!scene?.regions?.size) return;

        const gridSize = scene.grid?.size || canvas?.grid?.size || 100;
        const halfW = ((tokenDoc.width || 1) * gridSize) / 2;
        const halfH = ((tokenDoc.height || 1) * gridSize) / 2;

        const oldX = tokenDoc.x + halfW;
        const oldY = tokenDoc.y + halfH;
        const newX = (updates.x ?? tokenDoc.x) + halfW;
        const newY = (updates.y ?? tokenDoc.y) + halfH;

        const res = resolveStepElevation({
            scene,
            tokenDoc,
            oldX,
            oldY,
            currentZ: tokenDoc.elevation || 0,
            newX,
            newY
        });

        if (res.elevation !== null) {
            updates.elevation = res.elevation;
        }
        if (res.bridgePrompt) {
            options.larBridgePrompt = res.bridgePrompt;
        }
    } catch (err) {
        console.error(`[${MODULE_ID}] Error in preUpdateToken:`, err);
    }
});

Hooks.on('updateToken', (tokenDoc, _changed, options, userId) => {
    if (game.user?.id !== userId) return;
    if (options?.[OPT_SKIP_ELEVATION]) return;
    if (options?.larBridgePrompt) {
        promptBridgeClimbDialog(tokenDoc, options.larBridgePrompt);
    }
});

Hooks.on('renderRegionConfig', (app, html) => injectRegionConfigPanel(app, html));
Hooks.on('createRegion', (regionDoc) => syncRegionDrawings(regionDoc));
Hooks.on('updateRegion', (regionDoc) => syncRegionDrawings(regionDoc));
Hooks.on('deleteRegion', (regionDoc) => deleteRegionDrawings(regionDoc));
Hooks.on('renderSettingsConfig', (_app, html) => injectPatreonBanner(html));
