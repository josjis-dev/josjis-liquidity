import {
    mountHeader
} from "https://code.josjis.dev/components/header.js";

import {
    mountFooter
} from "https://code.josjis.dev/components/footer.js";

import {
    configReady,
    getConfig
} from "https://code.josjis.dev/config/config-loader.js";

const SELECTORS = Object.freeze({
    header: "#site-header",
    footer: "#site-footer",
    notifications: "#app-notifications"
});

const SETTINGS = Object.freeze({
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

    notification.addEventListener("mouseenter", pauseNotification);
    notification.addEventListener("mouseleave", resumeNotification);
    notification.addEventListener("focusin", pauseNotification);
    notification.addEventListener("focusout", resumeNotification);

    timeoutId = window.setTimeout(
        removeNotification,
        remainingTime
    );

    return notification;
}

function getLayoutTargets() {
    const header = document.querySelector(SELECTORS.header);
    const footer = document.querySelector(SELECTORS.footer);

    if (!header) {
        throw new Error("Shared header container is missing from the page.");
    }

    if (!footer) {
        throw new Error("Shared footer container is missing from the page.");
    }

    return { header, footer };
}

function validateSharedComponents(header, footer) {
    const headerRoot = header.querySelector(".jj-site-header");
    const navigation = headerRoot?.querySelector(".jj-main-navigation");
    const menuToggle = headerRoot?.querySelector(".jj-menu-toggle");
    const footerRoot = footer.querySelector(".jj-site-footer");

    if (!headerRoot) {
        throw new Error("Central header component was not mounted correctly.");
    }

    if (
        headerRoot.dataset.headerMode !== "liquidity" ||
        !navigation ||
        !menuToggle
    ) {
        throw new Error(
            "Central Liquidity navigation or mobile menu is incomplete."
        );
    }

    if (!footerRoot) {
        throw new Error("Central footer component was not mounted correctly.");
    }

    return true;
}

export function initializeSharedLayout() {
    if (initializationPromise) {
        return initializationPromise;
    }

    initializationPromise = (async () => {
        await configReady;

        const config = getConfig();
        const app = config.app;
        const social = config.social;
        const iconUrl = config.appKit?.metadata?.icons?.[0];
        const { header, footer } = getLayoutTargets();

        if (
            !app ||
            typeof app !== "object" ||
            typeof app.websiteUrl !== "string" ||
            typeof app.appUrl !== "string" ||
            typeof app.stakingUrl !== "string" ||
            typeof app.liquidityUrl !== "string" ||
            typeof app.docsUrl !== "string" ||
            typeof social?.telegram !== "string"
        ) {
            throw new Error(
                "Central navigation or footer configuration is incomplete."
            );
        }

        const favicon = document.querySelector('link[rel="icon"]');

        if (favicon && typeof iconUrl === "string") {
            favicon.href = iconUrl;
        }

        mountHeader(header, {
            mode: "liquidity"
        });

        mountFooter(footer, {
            brandLabel: "josjis",
            description: app.tagline || "One token. One community. Many possibilities.",
            links: [
                {
                    label: "Website",
                    href: app.websiteUrl
                },
                {
                    label: "Documentation",
                    href: app.docsUrl
                },
                {
                    label: "Telegram",
                    href: social.telegram,
                    external: true
                }
            ]
        });

        validateSharedComponents(header, footer);
        return true;
    })().catch(error => {
        initializationPromise = null;

        console.error(
            "[josjis Liquidity] Shared layout initialization failed:",
            error
        );

        notify(
            `Unable to initialize shared layout: ${error.message}`,
            "error"
        );

        throw error;
    });

    return initializationPromise;
}

export async function initializeComponents() {
    await initializeSharedLayout();

    console.info(
        "[josjis Liquidity] Shared components initialized."
    );

    return true;
}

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
