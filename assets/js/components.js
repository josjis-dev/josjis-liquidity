
const COMPONENTS = Object.freeze({
    headerUrl: "https://josjis.dev/assets/js/header.js",
    footerUrl: "https://josjis.dev/assets/js/footer.js"
});

const SELECTORS = Object.freeze({
    header: "#site-header",
    footer: "#site-footer",
    notifications: "#app-notifications",
    renderedHeader: "#josjis-shared-header",
    renderedFooter: "#josjis-shared-footer"
});

const SETTINGS = Object.freeze({
    renderTimeout: 20000,
    notificationDuration: 4500,
    maximumNotifications: 5
});

const NOTIFICATION_TYPES = Object.freeze([
    "info",
    "success",
    "warning",
    "error"
]);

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
        container.setAttribute("aria-atomic", "false");

        document.body.appendChild(container);
    }

    return container;
}

// ============================================================
// NOTIFICATIONS
// ============================================================

export function notify(message, type = "info") {
    const container = getNotificationContainer();

    const notificationType = NOTIFICATION_TYPES.includes(type)
        ? type
        : "info";

    const notification = document.createElement("div");

    notification.className =
        `notification notification-${notificationType}`;

    notification.setAttribute(
        "role",
        notificationType === "error" ? "alert" : "status"
    );

    notification.textContent = String(message ?? "");

    while (
        container.children.length >=
        SETTINGS.maximumNotifications
    ) {
        container.firstElementChild?.remove();
    }

    container.appendChild(notification);

    let timeoutId = null;
    let remainingTime = SETTINGS.notificationDuration;
    let startedAt = Date.now();
    let paused = false;

    function removeNotification() {
        if (timeoutId !== null) {
            window.clearTimeout(timeoutId);
            timeoutId = null;
        }

        notification.remove();
    }

    function pauseNotification() {
        if (paused) {
            return;
        }

        paused = true;

        if (timeoutId !== null) {
            window.clearTimeout(timeoutId);
            timeoutId = null;

            remainingTime -= Date.now() - startedAt;
        }
    }

    function resumeNotification() {
        if (!paused || !notification.isConnected) {
            return;
        }

        paused = false;

        if (remainingTime <= 0) {
            removeNotification();
            return;
        }

        startedAt = Date.now();

        timeoutId = window.setTimeout(
            removeNotification,
            remainingTime
        );
    }

    notification.addEventListener(
        "mouseenter",
        pauseNotification
    );

    notification.addEventListener(
        "mouseleave",
        resumeNotification
    );

    notification.addEventListener(
        "focusin",
        pauseNotification
    );

    notification.addEventListener(
        "focusout",
        resumeNotification
    );

    timeoutId = window.setTimeout(
        removeNotification,
        remainingTime
    );

    return notification;
}

// ============================================================
// WAIT FOR ELEMENT
// ============================================================

function waitForElement(
    selector,
    timeout = SETTINGS.renderTimeout
) {
    const existingElement = document.querySelector(selector);

    if (existingElement) {
        return Promise.resolve(existingElement);
    }

    return new Promise((resolve, reject) => {
        let completed = false;

        const observer = new MutationObserver(() => {
            const element = document.querySelector(selector);

            if (element) {
                finish(resolve, element);
            }
        });

        const timeoutId = window.setTimeout(() => {
            finish(
                reject,
                new Error(
                    `Shared component rendering timed out: ${selector}`
                )
            );
        }, timeout);

        function finish(callback, value) {
            if (completed) {
                return;
            }

            completed = true;

            observer.disconnect();
            window.clearTimeout(timeoutId);

            callback(value);
        }

        observer.observe(document.documentElement, {
            childList: true,
            subtree: true
        });

        const element = document.querySelector(selector);

        if (element) {
            finish(resolve, element);
        }
    });
}

// ============================================================
// LAYOUT TARGETS
// ============================================================

function getLayoutTargets() {
    const header = document.querySelector(SELECTORS.header);
    const footer = document.querySelector(SELECTORS.footer);

    if (!header || !footer) {
        throw new Error(
            "Shared header or footer container is missing from index.html."
        );
    }

    return {
        header,
        footer
    };
}

// ============================================================
// VALIDATE SHARED COMPONENTS
// ============================================================

function validateSharedComponents(header, footer) {
    if (!header.querySelector(".site-header")) {
        throw new Error(
            "Central header markup was not rendered correctly."
        );
    }

    if (!footer.querySelector(".site-footer")) {
        throw new Error(
            "Central footer markup was not rendered correctly."
        );
    }

    return true;
}

// ============================================================
// INITIALIZE SHARED LAYOUT
// ============================================================

export function initializeSharedLayout() {
    if (initializationPromise) {
        return initializationPromise;
    }

    initializationPromise = (async () => {
        const targets = getLayoutTargets();

        targets.header.setAttribute(
            "data-josjis-header",
            ""
        );

        targets.footer.setAttribute(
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

        validateSharedComponents(header, footer);

        return true;
    })().catch(error => {
        initializationPromise = null;

        console.error(
            "[josjis Liquidity] Shared layout initialization failed:",
            error
        );

        notify(
            "Unable to load the shared website header or footer.",
            "error"
        );

        throw error;
    });

    return initializationPromise;
}

// ============================================================
// INITIALIZE COMPONENTS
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

if (typeof window !== "undefined") {
    window.JosJisLiquidityComponents = publicAPI;
}

export default publicAPI;
