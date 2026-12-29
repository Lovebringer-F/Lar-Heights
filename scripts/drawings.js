// Synchronizes locked Scene Drawings for LAR - Heights visual outlines and labels.

import {
    MODULE_ID,
    DEFAULT_DRAWING_COLOR,
    DIRECTIONS,
    readRegionConfig
} from './constants.js';

function getDirectionArrow(dir) {
    const found = DIRECTIONS.find(d => d.val === dir);
    return found ? found.arrow : '↑';
}

function getSceneUnits(scene) {
    const u = String(scene?.grid?.units || '').trim();
    return u || 'ft';
}

function resolveDrawingColor(regionDoc, cfg) {
    if (cfg.useRegionColor && regionDoc?.color) {
        const raw = typeof regionDoc.color === 'string'
            ? regionDoc.color
            : (typeof regionDoc.color?.toString === 'function' ? regionDoc.color.toString() : '');
        if (/^#[0-9a-f]{3,6}$/i.test(raw)) return raw;
    }
    return DEFAULT_DRAWING_COLOR;
}

function buildDrawingSignature(regionDoc, cfg, units, color) {
    const shapesSig = (regionDoc.shapes || []).map(s => ({
        t: s.type || '',
        x: s.x,
        y: s.y,
        w: s.width,
        h: s.height,
        rx: s.radiusX,
        ry: s.radiusY,
        r: s.radius,
        rot: s.rotation || 0,
        hole: Boolean(s.hole),
        pts: Array.isArray(s.points) ? s.points : null
    }));

    return JSON.stringify({
        type: cfg.type,
        top: cfg.topElev,
        bot: cfg.bottomElev,
        dir: cfg.direction,
        pass: cfg.allowPassUnder,
        op: cfg.outlineOp,
        vis: cfg.visPlayers,
        color,
        units,
        shapes: shapesSig
    });
}

function buildLabelText(cfg, units) {
    if (cfg.type === 'stairs') {
        const diff = Math.abs(cfg.topElev - cfg.bottomElev);
        return `${getDirectionArrow(cfg.direction)} ▃▅▇ ${diff}${units}`;
    }
    if (cfg.type === 'flat') {
        const prefix = cfg.allowPassUnder ? '⌶' : '●';
        return `${prefix} ${cfg.topElev}${units}`;
    }
    return '';
}

function shapeToDrawingGeometry(shape) {
    if (Array.isArray(shape.points) && shape.points.length >= 6) {
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < shape.points.length; i += 2) {
            minX = Math.min(minX, shape.points[i]);
            minY = Math.min(minY, shape.points[i + 1]);
            maxX = Math.max(maxX, shape.points[i]);
            maxY = Math.max(maxY, shape.points[i + 1]);
        }
        const pts = [];
        for (let i = 0; i < shape.points.length; i += 2) {
            pts.push(Math.round(shape.points[i] - minX), Math.round(shape.points[i + 1] - minY));
        }
        return {
            x: Math.round(minX),
            y: Math.round(minY),
            rotation: 0,
            shape: {
                type: 'p',
                points: pts,
                width: Math.round(maxX - minX),
                height: Math.round(maxY - minY)
            }
        };
    }

    if (shape.width !== undefined && shape.height !== undefined) {
        return {
            x: Math.round(shape.x),
            y: Math.round(shape.y),
            rotation: Number(shape.rotation) || 0,
            shape: {
                type: 'r',
                width: Math.round(shape.width),
                height: Math.round(shape.height)
            }
        };
    }

    if (shape.radiusX !== undefined && shape.radiusY !== undefined) {
        return {
            x: Math.round(shape.x - shape.radiusX),
            y: Math.round(shape.y - shape.radiusY),
            rotation: Number(shape.rotation) || 0,
            shape: {
                type: 'e',
                width: Math.round(shape.radiusX * 2),
                height: Math.round(shape.radiusY * 2)
            }
        };
    }

    if (shape.radius !== undefined) {
        const d = Math.round(shape.radius * 2);
        return {
            x: Math.round(shape.x - shape.radius),
            y: Math.round(shape.y - shape.radius),
            rotation: 0,
            shape: {
                type: 'e',
                width: d,
                height: d
            }
        };
    }

    return null;
}

export async function deleteRegionDrawings(regionDoc) {
    if (!game.user?.isGM) return;
    const scene = regionDoc?.parent;
    if (!scene?.drawings) return;

    const existing = scene.drawings.filter(d => d.getFlag(MODULE_ID, 'regionId') === regionDoc.id);
    if (existing.length > 0) {
        await scene.deleteEmbeddedDocuments('Drawing', existing.map(d => d.id));
    }
}

export async function syncRegionDrawings(regionDoc) {
    if (!game.user?.isGM) return;
    const scene = regionDoc?.parent;
    if (!scene?.drawings) return;

    const cfg = readRegionConfig(regionDoc);
    const existing = scene.drawings.filter(d => d.getFlag(MODULE_ID, 'regionId') === regionDoc.id);

    if (!cfg.showOutline || cfg.type === 'none') {
        if (existing.length > 0) {
            await scene.deleteEmbeddedDocuments('Drawing', existing.map(d => d.id));
        }
        return;
    }

    const units = getSceneUnits(scene);
    const color = resolveDrawingColor(regionDoc, cfg);
    const sig = buildDrawingSignature(regionDoc, cfg, units, color);

    if (existing.length > 0 && existing.every(d => d.getFlag(MODULE_ID, 'sig') === sig)) {
        return;
    }

    if (existing.length > 0) {
        await scene.deleteEmbeddedDocuments('Drawing', existing.map(d => d.id));
    }

    const alpha = cfg.outlineOp / 100;
    const labelText = buildLabelText(cfg, units);
    const newDrawings = [];
    let labelAssigned = false;

    for (const shape of (regionDoc.shapes || [])) {
        const geom = shapeToDrawingGeometry(shape);
        if (!geom) continue;

        const isHole = Boolean(shape.hole);
        const drawData = {
            author: game.user.id,
            x: geom.x,
            y: geom.y,
            rotation: geom.rotation,
            shape: geom.shape,
            strokeWidth: isHole ? 1 : 2,
            strokeColor: color,
            strokeAlpha: isHole ? Math.max(0.15, alpha * 0.65) : alpha,
            fillType: 0,
            fillColor: '#000000',
            locked: true,
            hidden: !cfg.visPlayers,
            flags: {
                [MODULE_ID]: {
                    regionId: regionDoc.id,
                    sig
                }
            }
        };

        if (!isHole && !labelAssigned && labelText) {
            drawData.text = labelText;
            drawData.fontFamily = 'Signika';
            drawData.fontSize = 18;
            drawData.textColor = color;
            drawData.textAlpha = alpha;
            labelAssigned = true;
        }

        newDrawings.push(drawData);
    }

    if (newDrawings.length > 0) {
        try {
            await scene.createEmbeddedDocuments('Drawing', newDrawings);
        } catch (err) {
            console.error(`[${MODULE_ID}] Failed to create outline drawings:`, err);
        }
    }
}
