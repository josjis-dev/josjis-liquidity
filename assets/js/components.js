/**
 * Shared UI components for the josjis Liquidity Center.
 *
 * Responsibilities:
 * - Initialize the centralized josjis header.
 * - Initialize the centralized josjis footer.
 * - Wait for shared components to finish rendering.
 * - Provide notification utilities.
 * - Provide reusable HTML escaping.
 */

const COMPONENTS = {
    headerUrl: "https://josjis.dev/assets/js/header.js",
    footerUrl: "https://josjis.dev/assets/js/footer.js"
};

const SELECTORS = {
    header: "#site-header",
    footer: "#site-footer",
    notifications: "#app-notifications",
    renderedHeader: "#josjis-shared-header",
    renderedFooter: "#josjis-shared-footer"
};

const RENDER_TIMEOUT = 15000;

let initializationPromise = null;

// ============================================================
// HTML UTILITIES
// ============================================================

export function escapeHTML(value) {
    return String(value ?? "").replace(
        /[&<>"']/g,
        character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]
    );
}

// ============================================================
// NOTIFICATION CONTAINER
// ============================================================

function getNotificationContainer() {
    let container = document.querySelector(
        SELECTORS.notifications
    );

    if (!container) {
        container = document.createElement("div");

        container.id = "app-notifications";
        container.className = "notification-container";
        container.setAttribute("aria-live", "polite");
        container.setAttribute("aria-atomic", "true");

        document.body.appendChild(container);
    }

    return container;
}

// ============================================================
// NOTIFICATIONS
// ============================================================

export function notify(message, type = "info") {
    const container = getNotificationContainer();

    const allowedTypes = [
        "info",
        "success",
        "warning",
        "error"
    ];

    const notificationType = allowedTypes.includes(type)
        ? type
        : "info";

    const notification = document.createElement("div");

    notification.className = `notification ${notificationType}`;
    notification.textContent = String(message ?? "");

    container.appendChild(notification);

    window.setTimeout(() => {
        notification.remove();
    }, 4000);

    return notification;
}

// ============================================================
// WAIT FOR CENTRAL COMPONENT
// ============================================================

function waitForElement(selector, timeout = RENDER_TIMEOUT) {
    const existingElement = document.querySelector(selector);

    if (existingElement) {
        return Promise.resolve(existingElement);
    }

    return new Promise((resolve, reject) => {
        const observer = new MutationObserver(() => {
            const element = document.querySelector(selector);

            if (!element) {
                return;
            }

            cleanup();
            resolve(element);
        });

        const timeoutId = window.setTimeout(() => {
            cleanup();

            reject(
                new Error(
                    `Shared component rendering timed out: ${selector}`
                )
            );
        }, timeout);

        function cleanup() {
            observer.disconnect();
            window.clearTimeout(timeoutId);
        }

        observer.observe(document.documentElement, {
            childList: true,
            subtree: true
        });

        const element = document.querySelector(selector);

        if (element) {
            cleanup();
            resolve(element);
        }
    });
}

// ============================================================
// SHARED LAYOUT INITIALIZATION
// ============================================================

export async function initializeSharedLayout() {
    if (initializationPromise) {
        return initializationPromise;
    }

    initializationPromise = (async () => {
        const headerTarget = document.querySelector(
            SELECTORS.header
        );

        const footerTarget = document.querySelector(
            SELECTORS.footer
        );

        if (!headerTarget || !footerTarget) {
            throw new Error(
                "Shared layout target elements were not found."
            );
        }

        headerTarget.setAttribute(
            "data-josjis-header",
            ""
        );

        footerTarget.setAttribute(
            "data-josjis-footer",
            ""
        );

        await Promise.all([
            import(COMPONENTS.headerUrl),
            import(COMPONENTS.footerUrl)
        ]);

        const [header, footer] = await Promise.all([
            waitForElement(SELECTORS.renderedHeader),
            waitForElement(SELECTORS.renderedFooter)
        ]);

        if (
            !header.querySelector(".site-header") ||
            !footer.querySelector(".site-footer")
        ) {
            throw new Error(
                "Shared header or footer markup is incomplete."
            );
        }

        return true;
    })().catch(error => {
        initializationPromise = null;

        console.error(
            "[josjis Liquidity] Shared layout initialization failed:",
            error
        );

        notify(
            "Unable to load the shared website layout.",
            "error"
        );

        throw error;
    });

    return initializationPromise;
}

// ============================================================
// COMPONENT INITIALIZATION
// ============================================================

export async function initializeComponents() {
    await initializeSharedLayout();

    console.info(
        "[josjis Liquidity] Shared components initialized."
    );

    return true;
}

// ============================================================
// PUBLIC API
// ============================================================

const publicAPI = Object.freeze({
    escapeHTML,
    notify,
    initializeSharedLayout,
    initializeComponents
});

window.JosJisLiquidityComponents = publicAPI;

export default publicAPI;
