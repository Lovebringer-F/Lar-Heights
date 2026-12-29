// Native DOM UI injection for RegionConfig, optional Bridge Climb DialogV2, and Patreon settings banner.

import {
    MODULE_ID,
    PATREON_URL,
    OPT_SKIP_ELEVATION,
    DIRECTIONS,
    readRegionConfig,
    loc
} from './constants.js';

export function injectRegionConfigPanel(app, htmlElement) {
    const root = htmlElement instanceof HTMLElement ? htmlElement : htmlElement?.[0];
    if (!root || root.querySelector('.lar-heights-panel')) return;

    const colorInput = root.querySelector('[name="color"]');
    const anchorGroup = colorInput?.closest('.form-group');
    if (!anchorGroup) return;

    const cfg = readRegionConfig(app.document);
    const dirOptions = DIRECTIONS.map(d =>
        `<option value="${d.val}" ${cfg.direction === d.val ? 'selected' : ''}>${foundry.utils.escapeHTML(loc(d.key))}</option>`
    ).join('');

    const panel = document.createElement('fieldset');
    panel.className = 'lar-heights-panel';
    panel.style.cssText = 'border:1px solid rgba(212,168,79,0.45);border-radius:6px;padding:10px 12px;margin:10px 0;';

    panel.innerHTML = `
        <legend style="font-weight:bold;padding:0 6px;color:#d4a84f;">
            <i class="fa-solid fa-stairs"></i> ${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Panel.Title'))}
        </legend>

        <div class="form-group">
            <label>${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Panel.Mode'))}</label>
            <div class="form-fields">
                <select name="flags.${MODULE_ID}.type" data-lar-role="mode">
                    <option value="none" ${cfg.type === 'none' ? 'selected' : ''}>${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Panel.ModeNone'))}</option>
                    <option value="flat" ${cfg.type === 'flat' ? 'selected' : ''}>${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Panel.ModeFlat'))}</option>
                    <option value="stairs" ${cfg.type === 'stairs' ? 'selected' : ''}>${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Panel.ModeStairs'))}</option>
                </select>
            </div>
        </div>

        <div class="form-group" data-lar-vis="active">
            <label>${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Panel.TopElev'))}</label>
            <div class="form-fields">
                <input type="number" step="any" name="flags.${MODULE_ID}.topElev" value="${cfg.topElev}" />
            </div>
        </div>

        <div class="form-group" data-lar-vis="stairs">
            <label>${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Panel.BottomElev'))}</label>
            <div class="form-fields">
                <input type="number" step="any" name="flags.${MODULE_ID}.bottomElev" value="${cfg.bottomElev}" />
            </div>
        </div>

        <div class="form-group" data-lar-vis="stairs">
            <label>${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Panel.Direction'))}</label>
            <div class="form-fields">
                <select name="flags.${MODULE_ID}.direction" data-dtype="Number">
                    ${dirOptions}
                </select>
            </div>
        </div>

        <div class="form-group" data-lar-vis="flat">
            <label>${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Panel.PassUnder'))}</label>
            <div class="form-fields">
                <input type="checkbox" name="flags.${MODULE_ID}.allowPassUnder" ${cfg.allowPassUnder ? 'checked' : ''} />
            </div>
            <p class="hint">${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Panel.PassUnderHint'))}</p>
        </div>

        <hr data-lar-vis="active" style="margin:8px 0;opacity:0.35;" />

        <div class="form-group" data-lar-vis="active">
            <label>${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Panel.ShowDrawing'))}</label>
            <div class="form-fields">
                <input type="checkbox" name="flags.${MODULE_ID}.showOutline" data-lar-role="showOutline" ${cfg.showOutline ? 'checked' : ''} />
            </div>
        </div>

        <div class="form-group" data-lar-vis="drawing">
            <label>${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Panel.Opacity'))}</label>
            <div class="form-fields" style="display:flex;align-items:center;gap:8px;">
                <input type="range" min="0" max="100" step="1" name="flags.${MODULE_ID}.outlineOp" data-lar-role="opSlider" value="${cfg.outlineOp}" style="flex:1;" />
                <span data-lar-role="opVal" style="min-width:36px;text-align:right;font-size:12px;">${cfg.outlineOp}%</span>
            </div>
        </div>

        <div class="form-group" data-lar-vis="drawing">
            <label>${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Panel.UseRegionColor'))}</label>
            <div class="form-fields">
                <input type="checkbox" name="flags.${MODULE_ID}.useRegionColor" ${cfg.useRegionColor ? 'checked' : ''} />
            </div>
        </div>

        <div class="form-group" data-lar-vis="drawing">
            <label>${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Panel.VisiblePlayers'))}</label>
            <div class="form-fields">
                <input type="checkbox" name="flags.${MODULE_ID}.visPlayers" ${cfg.visPlayers ? 'checked' : ''} />
            </div>
        </div>
    `;

    anchorGroup.insertAdjacentElement('afterend', panel);

    const modeSelect = panel.querySelector('[data-lar-role="mode"]');
    const showOutlineCb = panel.querySelector('[data-lar-role="showOutline"]');
    const opSlider = panel.querySelector('[data-lar-role="opSlider"]');
    const opVal = panel.querySelector('[data-lar-role="opVal"]');

    const refreshVisibility = () => {
        const mode = modeSelect?.value || 'none';
        const isActive = mode !== 'none';
        const showDraw = isActive && Boolean(showOutlineCb?.checked);

        panel.querySelectorAll('[data-lar-vis="active"]').forEach(el => {
            el.style.display = isActive ? '' : 'none';
        });
        panel.querySelectorAll('[data-lar-vis="flat"]').forEach(el => {
            el.style.display = mode === 'flat' ? '' : 'none';
        });
        panel.querySelectorAll('[data-lar-vis="stairs"]').forEach(el => {
            el.style.display = mode === 'stairs' ? '' : 'none';
        });
        panel.querySelectorAll('[data-lar-vis="drawing"]').forEach(el => {
            el.style.display = showDraw ? '' : 'none';
        });

        if (typeof app.setPosition === 'function') {
            try { app.setPosition({ height: 'auto' }); } catch (_) {}
        }
    };

    modeSelect?.addEventListener('change', refreshVisibility);
    showOutlineCb?.addEventListener('change', refreshVisibility);
    opSlider?.addEventListener('input', () => {
        if (opVal) opVal.textContent = `${opSlider.value}%`;
    });

    refreshVisibility();
}

export async function promptBridgeClimbDialog(tokenDoc, promptInfo) {
    if (!tokenDoc || !promptInfo) return;
    const units = String(tokenDoc.parent?.grid?.units || '').trim() || 'ft';
    const content = `<p style="text-align:center;margin:8px 0;">${loc('LAR_HEIGHTS.BridgeDialog.Content', {
        token: foundry.utils.escapeHTML(tokenDoc.name || 'Token'),
        region: foundry.utils.escapeHTML(promptInfo.regionName || 'Bridge'),
        bridgeElev: promptInfo.bridgeElev,
        underElev: promptInfo.underElev,
        units: foundry.utils.escapeHTML(units)
    })}</p>`;

    const passLabel = loc('LAR_HEIGHTS.BridgeDialog.PassUnder', { underElev: promptInfo.underElev, units });
    const climbLabel = loc('LAR_HEIGHTS.BridgeDialog.ClimbUp', { bridgeElev: promptInfo.bridgeElev, units });

    const DialogV2 = foundry.applications?.api?.DialogV2;
    if (DialogV2) {
        const choice = await DialogV2.wait({
            window: { title: loc('LAR_HEIGHTS.BridgeDialog.Title') },
            content,
            buttons: [
                {
                    action: 'under',
                    icon: 'fa-solid fa-arrow-right',
                    label: passLabel,
                    default: true
                },
                {
                    action: 'climb',
                    icon: 'fa-solid fa-arrow-up',
                    label: climbLabel
                }
            ],
            rejectClose: false
        });

        if (choice === 'climb') {
            await tokenDoc.update({ elevation: promptInfo.bridgeElev }, { [OPT_SKIP_ELEVATION]: true });
        }
        return;
    }

    const LegacyDialog = globalThis.Dialog ?? foundry.appv1?.api?.Dialog;
    if (!LegacyDialog) return;

    new LegacyDialog({
        title: loc('LAR_HEIGHTS.BridgeDialog.Title'),
        content,
        buttons: {
            under: {
                icon: '<i class="fas fa-arrow-right"></i>',
                label: passLabel
            },
            climb: {
                icon: '<i class="fas fa-arrow-up"></i>',
                label: climbLabel,
                callback: async () => {
                    await tokenDoc.update({ elevation: promptInfo.bridgeElev }, { [OPT_SKIP_ELEVATION]: true });
                }
            }
        },
        default: 'under'
    }).render(true);
}

export function injectPatreonBanner(htmlElement) {
    const root = htmlElement instanceof HTMLElement ? htmlElement : htmlElement?.[0];
    if (!root) return;

    const section = root.querySelector(`section[data-tab="${MODULE_ID}"], section[data-category="${MODULE_ID}"], [data-category-id="${MODULE_ID}"]`);
    if (!section || section.querySelector('.lar-patreon-banner')) return;

    const banner = document.createElement('div');
    banner.className = 'lar-patreon-banner';
    banner.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;margin:0 0 12px;border:1px solid rgba(212,168,79,0.45);border-radius:6px;background:rgba(20,22,30,0.65);';
    banner.innerHTML = `
        <div style="min-width:0;">
            <div style="font-weight:bold;color:#f0c050;font-size:13px;">${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Patreon.Title'))}</div>
            <div style="font-size:11.5px;opacity:0.85;margin-top:2px;">${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Patreon.Desc'))}</div>
        </div>
        <a href="${PATREON_URL}" target="_blank" rel="noopener noreferrer" style="flex-shrink:0;display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:5px;background:#d4a84f;color:#14151b;font-weight:bold;font-size:12px;text-decoration:none;">
            <i class="fa-brands fa-patreon"></i> ${foundry.utils.escapeHTML(loc('LAR_HEIGHTS.Patreon.Btn'))}
        </a>
    `;

    const heading = section.querySelector('h2, h3, .module-header');
    if (heading) heading.insertAdjacentElement('afterend', banner);
    else section.prepend(banner);
}
