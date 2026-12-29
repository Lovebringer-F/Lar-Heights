// Pure 2D region geometry tests (holes, rotations, polygons) and gradient projection.

import { toFiniteNumber } from './constants.js';

function rotatePoint(px, py, cx, cy, angleRad) {
    const dx = px - cx;
    const dy = py - cy;
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);
    return {
        x: cx + dx * cos - dy * sin,
        y: cy + dx * sin + dy * cos
    };
}

function pointInPolygon(px, py, points) {
    if (!Array.isArray(points) || points.length < 6) return false;
    let inside = false;
    const n = points.length;
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
        const xi = points[i];
        const yi = points[i + 1];
        const xj = points[j];
        const yj = points[j + 1];
        const intersect = ((yi > py) !== (yj > py))
            && (px < ((xj - xi) * (py - yi)) / ((yj - yi) || 1e-12) + xi);
        if (intersect) inside = !inside;
    }
    return inside;
}

export function isPointInShape(shape, px, py) {
    if (!shape) return false;

    if (Array.isArray(shape.points) && shape.points.length >= 6) {
        return pointInPolygon(px, py, shape.points);
    }

    if (shape.width !== undefined && shape.height !== undefined) {
        const x = toFiniteNumber(shape.x);
        const y = toFiniteNumber(shape.y);
        const w = toFiniteNumber(shape.width);
        const h = toFiniteNumber(shape.height);
        if (w <= 0 || h <= 0) return false;

        const rotDeg = toFiniteNumber(shape.rotation);
        let testX = px;
        let testY = py;
        if (rotDeg) {
            const cx = x + w / 2;
            const cy = y + h / 2;
            const local = rotatePoint(px, py, cx, cy, (-rotDeg * Math.PI) / 180);
            testX = local.x;
            testY = local.y;
        }
        return testX >= x && testX <= x + w && testY >= y && testY <= y + h;
    }

    if (shape.radiusX !== undefined && shape.radiusY !== undefined) {
        const cx = toFiniteNumber(shape.x);
        const cy = toFiniteNumber(shape.y);
        const rx = toFiniteNumber(shape.radiusX);
        const ry = toFiniteNumber(shape.radiusY);
        if (rx <= 0 || ry <= 0) return false;

        const rotDeg = toFiniteNumber(shape.rotation);
        let dx = px - cx;
        let dy = py - cy;
        if (rotDeg) {
            const rad = (-rotDeg * Math.PI) / 180;
            const cos = Math.cos(rad);
            const sin = Math.sin(rad);
            const ldx = dx * cos - dy * sin;
            const ldy = dx * sin + dy * cos;
            dx = ldx;
            dy = ldy;
        }
        return ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry)) <= 1;
    }

    if (shape.radius !== undefined) {
        const cx = toFiniteNumber(shape.x);
        const cy = toFiniteNumber(shape.y);
        const r = toFiniteNumber(shape.radius);
        if (r <= 0) return false;
        const dx = px - cx;
        const dy = py - cy;
        return (dx * dx + dy * dy) <= (r * r);
    }

    return false;
}

export function isPointInRegion(regionDoc, px, py) {
    const shapes = regionDoc?.shapes;
    if (!shapes || !shapes.length) return false;

    let insideSolid = false;
    for (const shape of shapes) {
        if (shape.hole) {
            if (isPointInShape(shape, px, py)) return false;
        } else if (!insideSolid && isPointInShape(shape, px, py)) {
            insideSolid = true;
        }
    }
    return insideSolid;
}

export function calculateGradientElevation(regionDoc, px, py, config) {
    const top = toFiniteNumber(config.topElev, 0);
    const bot = toFiniteNumber(config.bottomElev, 0);
    const dir = toFiniteNumber(config.direction, 0);
    const rad = (dir * Math.PI) / 180;

    const vecX = Math.sin(rad);
    const vecY = -Math.cos(rad);

    const shapes = regionDoc?.shapes;
    if (!shapes || !shapes.length) return top;

    let minP = Infinity;
    let maxP = -Infinity;
    let found = false;

    for (const shape of shapes) {
        if (shape.hole) continue;

        if (Array.isArray(shape.points) && shape.points.length >= 6) {
            found = true;
            for (let i = 0; i < shape.points.length; i += 2) {
                const proj = shape.points[i] * vecX + shape.points[i + 1] * vecY;
                if (proj < minP) minP = proj;
                if (proj > maxP) maxP = proj;
            }
        } else if (shape.width !== undefined && shape.height !== undefined) {
            found = true;
            const x = toFiniteNumber(shape.x);
            const y = toFiniteNumber(shape.y);
            const w = toFiniteNumber(shape.width);
            const h = toFiniteNumber(shape.height);
            const rotRad = (toFiniteNumber(shape.rotation) * Math.PI) / 180;
            const cx = x + w / 2;
            const cy = y + h / 2;
            const rawCorners = [
                [x, y],
                [x + w, y],
                [x, y + h],
                [x + w, y + h]
            ];
            for (const [rx, ry] of rawCorners) {
                const pt = rotRad ? rotatePoint(rx, ry, cx, cy, rotRad) : { x: rx, y: ry };
                const proj = pt.x * vecX + pt.y * vecY;
                if (proj < minP) minP = proj;
                if (proj > maxP) maxP = proj;
            }
        } else if (shape.radiusX !== undefined && shape.radiusY !== undefined) {
            found = true;
            const cx = toFiniteNumber(shape.x);
            const cy = toFiniteNumber(shape.y);
            const rx = toFiniteNumber(shape.radiusX);
            const ry = toFiniteNumber(shape.radiusY);
            const rotRad = (-toFiniteNumber(shape.rotation) * Math.PI) / 180;
            const lvx = vecX * Math.cos(rotRad) - vecY * Math.sin(rotRad);
            const lvy = vecX * Math.sin(rotRad) + vecY * Math.cos(rotRad);
            const centerProj = cx * vecX + cy * vecY;
            const supportR = Math.hypot(rx * lvx, ry * lvy);
            if (centerProj - supportR < minP) minP = centerProj - supportR;
            if (centerProj + supportR > maxP) maxP = centerProj + supportR;
        } else if (shape.radius !== undefined) {
            found = true;
            const cx = toFiniteNumber(shape.x);
            const cy = toFiniteNumber(shape.y);
            const r = toFiniteNumber(shape.radius);
            const centerProj = cx * vecX + cy * vecY;
            if (centerProj - r < minP) minP = centerProj - r;
            if (centerProj + r > maxP) maxP = centerProj + r;
        }
    }

    if (!found || maxP <= minP) return top;
    const currentP = px * vecX + py * vecY;
    const percent = Math.max(0, Math.min(1, (currentP - minP) / (maxP - minP)));
    return Math.round(bot + percent * (top - bot));
}
