
/**
 * Shared UI components for the josjis Liquidity Center.
 *
 * Responsibilities:
 * - Load the centralized josjis header.
 * - Load the centralized josjis footer.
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
    notifications: "#app-notifications"
};

let initializationPromise = null;

/**
 * Escape HTML characters.
 *
 * @param {*} value
 * @returns {string}
 */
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

/**
 * Get the notification container.
 *
 * @returns {HTMLElement}
 */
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

/**
 * Display a notification.
 *
 * @param {string} message
 * @param {"info"|"success"|"warning"|"error"} type
 */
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
}

/**
 * Load the centralized josjis header and footer.
 *
 * The central modules handle their own initialization.
 *
 * @returns {Promise<boolean>}
 */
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

/**
 * Initialize shared components.
 */
export async function initializeComponents() {
    await initializeSharedLayout();

    console.info(
        "[josjis Liquidity] Shared components initialized."
    );

    return true;
}

/**
 * Expose public component utilities.
 */
window.JosJisLiquidityComponents = Object.freeze({
    escapeHTML,
    notify,
    initializeSharedLayout,
    initializeComponents
});

export default window.JosJisLiquidityComponents;
