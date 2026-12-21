/**
 * Liquidity Center header integration.
 *
 * Uses the centralized josjis header renderer.
 */

const HEADER_MODULE_URL =
    "https://josjis.dev/assets/js/header.js";

const HEADER_SELECTOR = "#josjis-shared-header";

let initializationPromise = null;

/**
 * Initialize the centralized header.
 *
 * @param {string|HTMLElement} target
 * @returns {Promise<HTMLElement>}
 */
export function initializeHeader(target = "#site-header") {
    if (initializationPromise) {
        return initializationPromise;
    }

    initializationPromise = (async () => {
        const container = typeof target === "string"
            ? document.querySelector(target)
            : target;

        if (!(container instanceof HTMLElement)) {
            throw new Error(
                "Header container was not found."
            );
        }

        container.setAttribute(
            "data-josjis-header",
            ""
        );

        const headerModule = await import(
            HEADER_MODULE_URL
        );

        if (
            !headerModule ||
            typeof headerModule.renderHeader !== "function"
        ) {
            throw new Error(
                "Central header renderer is unavailable."
            );
        }

        await headerModule.renderHeader(container);

        const headerWrapper = document.querySelector(
            HEADER_SELECTOR
        );

        const header = headerWrapper?.querySelector(
            ".site-header"
        );

        if (!header) {
            throw new Error(
                "Central header failed to render."
            );
        }

        return header;
    })().catch(error => {
        initializationPromise = null;

        console.error(
            "[josjis Liquidity] Header initialization failed:",
            error
        );

        throw error;
    });

    return initializationPromise;
}

export default initializeHeader;
