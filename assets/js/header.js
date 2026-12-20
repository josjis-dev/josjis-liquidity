/**
 * Liquidity Center header integration.
 *
 * Loads the centralized josjis header after marking its target container.
 */

const HEADER_MODULE_URL = "https://josjis.dev/assets/js/header.js";
const HEADER_WRAPPER_ID = "josjis-shared-header";
const HEADER_TIMEOUT = 15000;

let initializationPromise = null;

/**
 * Wait for the centralized header to render.
 *
 * @returns {Promise<HTMLElement>}
 */
function waitForHeader() {
    const existingHeader = document.querySelector(
        `#${HEADER_WRAPPER_ID} .site-header`
    );

    if (existingHeader) {
        return Promise.resolve(existingHeader);
    }

    return new Promise((resolve, reject) => {
        const observer = new MutationObserver(() => {
            const header = document.querySelector(
                `#${HEADER_WRAPPER_ID} .site-header`
            );

            if (header) {
                cleanup();
                resolve(header);
            }
        });

        const timeoutId = window.setTimeout(() => {
            cleanup();
            reject(new Error("The shared header did not render in time."));
        }, HEADER_TIMEOUT);

        function cleanup() {
            observer.disconnect();
            window.clearTimeout(timeoutId);
        }

        observer.observe(document.documentElement, {
            childList: true,
            subtree: true
        });

        const header = document.querySelector(
            `#${HEADER_WRAPPER_ID} .site-header`
        );

        if (header) {
            cleanup();
            resolve(header);
        }
    });
}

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
            throw new Error("Header container was not found.");
        }

        container.setAttribute("data-josjis-header", "");

        await import(HEADER_MODULE_URL);

        return waitForHeader();
    })().catch(error => {
        initializationPromise = null;
        throw error;
    });

    return initializationPromise;
}

export default initializeHeader;
