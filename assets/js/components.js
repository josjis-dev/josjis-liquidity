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
renderTimeout: 15000,
notificationDuration: 4000,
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
"&": "&",
"<": "<",
">": ">",
'"': """,
"'": "'"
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

const timeoutId = window.setTimeout(() => {
    notification.remove();
}, SETTINGS.notificationDuration);

notification.addEventListener(
    "remove",
    () => {
        window.clearTimeout(timeoutId);
    },
    {
        once: true
    }
);

return notification;

}

// ============================================================
// WAIT FOR DOM ELEMENT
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
// SHARED LAYOUT TARGETS
// ============================================================

function getLayoutTargets() {
const header = document.querySelector(
SELECTORS.header
);

const footer = document.querySelector(
    SELECTORS.footer
);

if (!header || !footer) {
    throw new Error(
        "Shared layout target elements were not found."
    );
}

return {
    header,
    footer
};

}

// ============================================================
// CENTRAL COMPONENT VALIDATION
// ============================================================

function validateSharedComponents(header, footer) {
if (!header.querySelector(".site-header")) {
throw new Error(
"Central header markup is incomplete."
);
}

if (!footer.querySelector(".site-footer")) {
    throw new Error(
        "Central footer markup is incomplete."
    );
}

return true;

}

// ============================================================
// SHARED LAYOUT INITIALIZATION
// ============================================================

export async function initializeSharedLayout() {
if (initializationPromise) {
return initializationPromise;
}

initializationPromise = (async () => {
    const targets = getLayoutTargets();

    /*
     * The central modules detect these attributes
     * and initialize their respective components.
     */

    targets.header.setAttribute(
        "data-josjis-header",
        ""
    );

    targets.footer.setAttribute(
        "data-josjis-footer",
        ""
    );

    /*
     * Import the centralized modules only.
     * Do not duplicate their markup locally.
     */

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
