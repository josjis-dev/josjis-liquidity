
/**
 * Liquidity Center header integration.
 *
 * Uses the centralized josjis website header.
 */

import {
    renderHeader as renderCentralHeader
} from "https://josjis.dev/assets/js/header.js";

/**
 * Initialize the centralized header.
 *
 * @param {string|HTMLElement} target
 * @returns {Promise<HTMLElement>}
 */
export async function initializeHeader(target = "#site-header") {
    const container = typeof target === "string"
        ? document.querySelector(target)
        : target;

    if (!container) {
        throw new Error("Header container was not found.");
    }

    container.setAttribute("data-josjis-header", "");

    return renderCentralHeader(container);
}

export default initializeHeader;
