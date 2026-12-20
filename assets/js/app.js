/**

* josjis Liquidity Center
* 
* Responsibilities:
* - Initialize shared website components.
* - Load centralized application configuration.
* - Connect to the shared josjis Core.
* - Synchronize wallet and network state.
* - Display configured liquidity pool information.
* - Provide safe placeholders for unfinished features.
* 
* Security:
* - No hardcoded contract addresses.
* - No fabricated liquidity statistics.
* - No liquidity transactions before DEX integration is verified.
    */

import {
configReady,
getConfig
} from "https://josjis.dev/config/config-loader.js";

import * as Core from "https://josjis.dev/assets/js/core/index.js";

import {
initializeComponents,
notify,
escapeHTML
} from "./components.js";

// ============================================================
// APPLICATION STATE
// ============================================================

const state = {
initialized: false,
config: null,
wallet: null,
pool: null,
unsubscribeWallet: null,
listenersInitialized: false
};

// ============================================================
// DOM SELECTORS
// ============================================================

const SELECTORS = {
connectButton: "#connect-wallet",
networkStatus: "#network-status",

totalTvl: "#total-tvl",
totalPools: "#total-pools",
tradingVolume: "#trading-volume",
activeProviders: "#active-providers",

poolList: "#pool-list",
poolSearch: "#pool-search",
poolFilter: "#pool-filter",

liquidityList: "#my-liquidity-list",

addButton: "#add-liquidity",
removeButton: "#remove-liquidity"

};

// ============================================================
// DOM UTILITIES
// ============================================================

function getElement(selector) {
return document.querySelector(selector);
}

function setText(selector, value) {
const element = getElement(selector);

if (element) {
    element.textContent = String(value ?? "");
}

}

function setButtonState(button, text, disabled = false) {
if (!button) {
return;
}

button.textContent = text;
button.disabled = disabled;

}

function showEmptyState(container, message) {
if (!container) {
return;
}

const paragraph = document.createElement("p");

paragraph.textContent = message;

const wrapper = document.createElement("div");

wrapper.className = "empty-state";
wrapper.appendChild(paragraph);

container.replaceChildren(wrapper);

}

// ============================================================
// ADDRESS VALIDATION
// ============================================================

function isValidAddress(address, allowZero = false) {
if (
typeof address !== "string" ||
!/^0x[a-fA-F0-9]{40}$/.test(address)
) {
return false;
}

const isZeroAddress = /^0x0{40}$/i.test(address);

return allowZero || !isZeroAddress;

}

// ============================================================
// CONFIGURATION VALIDATION
// ============================================================

function validateConfiguration(config) {
if (
!config ||
typeof config !== "object" ||
Array.isArray(config)
) {
throw new Error(
"Central application configuration is unavailable."
);
}

const chainId = Number(config.network?.chainId);

if (
    !Number.isSafeInteger(chainId) ||
    chainId <= 0
) {
    throw new Error(
        "Invalid configured blockchain network."
    );
}

if (chainId !== 137) {
    throw new Error(
        "The Liquidity Center currently supports Polygon Mainnet only."
    );
}

const liquidity = config.liquidity;

if (
    !liquidity ||
    Number(liquidity.chainId) !== chainId
) {
    throw new Error(
        "Liquidity configuration does not match the application network."
    );
}

const poolKey = liquidity.poolKey;

if (
    !poolKey ||
    typeof poolKey !== "object"
) {
    throw new Error(
        "Liquidity pool key configuration is missing."
    );
}

/*
 * Zero address is valid for native currency
 * and for a pool without a hooks contract.
 */

if (
    !isValidAddress(poolKey.currency0, true) ||
    !isValidAddress(poolKey.currency1, true) ||
    !isValidAddress(poolKey.hooks, true)
) {
    throw new Error(
        "Invalid configured liquidity pool key."
    );
}

if (
    poolKey.currency0.toLowerCase() ===
    poolKey.currency1.toLowerCase()
) {
    throw new Error(
        "Pool currencies must be different."
    );
}

const fee = Number(poolKey.fee);
const tickSpacing = Number(poolKey.tickSpacing);

if (
    !Number.isSafeInteger(fee) ||
    fee < 0 ||
    fee > 1000000
) {
    throw new Error(
        "Invalid configured pool fee."
    );
}

if (
    !Number.isSafeInteger(tickSpacing) ||
    tickSpacing <= 0
) {
    throw new Error(
        "Invalid configured pool tick spacing."
    );
}

if (
    !isValidAddress(liquidity.poolManager) ||
    !isValidAddress(liquidity.reservesLens)
) {
    throw new Error(
        "Invalid configured liquidity contract address."
    );
}

if (
    typeof liquidity.expectedPoolId !== "string" ||
    !/^0x[a-fA-F0-9]{64}$/.test(
        liquidity.expectedPoolId
    )
) {
    throw new Error(
        "Invalid configured pool identifier."
    );
}

return true;

}

// ============================================================
// TOKEN METADATA
// ============================================================

function getTokenSymbol(address) {
const tokens = state.config?.tokens || {};

for (const token of Object.values(tokens)) {
    if (
        token?.address &&
        typeof token.address === "string" &&
        token.address.toLowerCase() === address.toLowerCase()
    ) {
        return token.symbol || "Unknown Token";
    }
}

if (/^0x0{40}$/i.test(address)) {
    return "Native Token";
}

return "Unknown Token";

}

// ============================================================
// LOAD POOL CONFIGURATION
// ============================================================

function loadPoolConfiguration() {
const liquidity = state.config.liquidity;
const poolKey = liquidity.poolKey;

state.pool = {
    id: liquidity.expectedPoolId,

    manager: liquidity.poolManager,
    reservesLens: liquidity.reservesLens,

    token0: {
        address: poolKey.currency0,
        symbol: getTokenSymbol(poolKey.currency0)
    },

    token1: {
        address: poolKey.currency1,
        symbol: getTokenSymbol(poolKey.currency1)
    },

    fee: Number(poolKey.fee),
    tickSpacing: Number(poolKey.tickSpacing),

    hooks: poolKey.hooks
};

}

// ============================================================
// STATISTICS
// ============================================================

function initializeStatistics() {
setText(SELECTORS.totalTvl, "—");
setText(SELECTORS.totalPools, "—");
setText(SELECTORS.tradingVolume, "—");
setText(SELECTORS.activeProviders, "—");
}

// ============================================================
// POOL DISPLAY
// ============================================================

function renderPool() {
const container = getElement(SELECTORS.poolList);

if (!container || !state.pool) {
    return;
}

const pool = state.pool;

const searchInput = getElement(SELECTORS.poolSearch);
const filterInput = getElement(SELECTORS.poolFilter);

const searchTerm = (
    searchInput?.value || ""
).trim().toLowerCase();

const filter = filterInput?.value || "all";

const pairName =
    `${pool.token0.symbol}/${pool.token1.symbol}`;

const matchesSearch =
    pairName.toLowerCase().includes(searchTerm) ||
    pool.id.toLowerCase().includes(searchTerm);

/*
 * The pool remains unverified until its
 * on-chain existence and status are checked.
 */

if (!matchesSearch || filter === "active") {
    showEmptyState(
        container,
        "No verified liquidity pools match this filter."
    );

    return;
}

const feePercentage = (
    pool.fee / 10000
).toFixed(4);

const card = document.createElement("article");

card.className = "pool-card";

card.innerHTML = `
    <div>
        <h3>${escapeHTML(pairName)}</h3>

        <p>
            Configured pool · On-chain status not verified
        </p>

        <p>
            Pool ID:
            ${escapeHTML(pool.id.slice(0, 10))}...
            ${escapeHTML(pool.id.slice(-8))}
        </p>
    </div>

    <div class="pool-details">

        <div class="pool-detail">
            <span>Fee</span>
            <strong>${escapeHTML(feePercentage)}%</strong>
        </div>

        <div class="pool-detail">
            <span>Tick Spacing</span>
            <strong>${escapeHTML(pool.tickSpacing)}</strong>
        </div>

        <div class="pool-detail">
            <span>Status</span>
            <strong>Unverified</strong>
        </div>

    </div>
`;

const information = document.createElement("div");

information.className = "empty-state";

const message = document.createElement("p");

message.textContent =
    "Live pool reserves, TVL, volume, and provider data are not available yet.";

information.appendChild(message);

container.replaceChildren(card, information);

}

// ============================================================
// WALLET DISPLAY
// ============================================================

function renderWallet(snapshot) {
if (!snapshot || typeof snapshot !== "object") {
throw new Error(
"Invalid wallet session snapshot."
);
}

state.wallet = snapshot;

const connectButton = getElement(
    SELECTORS.connectButton
);

const networkStatus = getElement(
    SELECTORS.networkStatus
);

if (
    !snapshot.connected ||
    !snapshot.address
) {
    setButtonState(
        connectButton,
        "Connect Wallet"
    );

    if (networkStatus) {
        networkStatus.textContent = "Wallet Not Connected";
    }

    renderDisconnectedPositions();

    return;
}

const shortAddress =
    `${snapshot.address.slice(0, 6)}...` +
    `${snapshot.address.slice(-4)}`;

if (snapshot.correctNetwork) {
    setButtonState(
        connectButton,
        shortAddress
    );

    if (networkStatus) {
        networkStatus.textContent =
            "Polygon Mainnet Connected";
    }

    renderConnectedPositions(snapshot);

    return;
}

setButtonState(
    connectButton,
    "Switch to Polygon"
);

if (networkStatus) {
    networkStatus.textContent = "Wrong Network";
}

renderWrongNetworkPositions();

}

// ============================================================
// LIQUIDITY POSITIONS
// ============================================================

function renderDisconnectedPositions() {
const container = getElement(
SELECTORS.liquidityList
);

showEmptyState(
    container,
    "Connect your wallet to view your liquidity positions."
);

}

function renderWrongNetworkPositions() {
const container = getElement(
SELECTORS.liquidityList
);

showEmptyState(
    container,
    "Please connect to Polygon Mainnet to continue."
);

}

function renderConnectedPositions(snapshot) {
const container = getElement(
SELECTORS.liquidityList
);

if (!container) {
    return;
}

const wrapper = document.createElement("div");

wrapper.className = "empty-state";

const address = document.createElement("p");

address.textContent =
    `Wallet connected: ${snapshot.address}`;

const information = document.createElement("p");

information.textContent =
    "Liquidity position indexing has not been integrated yet.";

wrapper.append(address, information);

container.replaceChildren(wrapper);

}

// ============================================================
// WALLET CONNECTION
// ============================================================

async function handleConnectWallet() {
try {
const snapshot =
Core.Wallet.getSessionSnapshot();

    if (
        snapshot.connected &&
        !snapshot.correctNetwork
    ) {
        Core.Wallet.openNetworkModal();

        return;
    }

    Core.Wallet.openConnectModal();

} catch (error) {
    console.error(
        "[josjis Liquidity] Wallet connection failed:",
        error
    );

    notify(
        error?.message ||
        "Unable to open wallet connection.",
        "error"
    );
}

}

// ============================================================
// WALLET SUBSCRIPTION
// ============================================================

function initializeWallet() {
if (
!Core.Wallet ||
typeof Core.Wallet.getSessionSnapshot !== "function" ||
typeof Core.Wallet.subscribeSession !== "function"
) {
throw new Error(
"The shared josjis Wallet Core is unavailable."
);
}

const initialSnapshot =
    Core.Wallet.getSessionSnapshot();

renderWallet(initialSnapshot);

state.unsubscribeWallet =
    Core.Wallet.subscribeSession(
        snapshot => {
            try {
                renderWallet(snapshot);
            } catch (error) {
                console.error(
                    "[josjis Liquidity] Wallet update failed:",
                    error
                );
            }
        },
        {
            emitCurrent: false
        }
    );

}

// ============================================================
// ACTION HANDLERS
// ============================================================

function handleAddLiquidity() {
notify(
"Add Liquidity is not available yet. DEX transaction integration is pending.",
"warning"
);
}

function handleRemoveLiquidity() {
const section = getElement(
SELECTORS.liquidityList
);

section?.scrollIntoView({
    behavior: "smooth",
    block: "center"
});

notify(
    "Liquidity position management is not available yet.",
    "info"
);

}

// ============================================================
// EVENT LISTENERS
// ============================================================

function initializeEventListeners() {
if (state.listenersInitialized) {
return;
}

const connectButton = getElement(
    SELECTORS.connectButton
);

const addButton = getElement(
    SELECTORS.addButton
);

const removeButton = getElement(
    SELECTORS.removeButton
);

const searchInput = getElement(
    SELECTORS.poolSearch
);

const filterInput = getElement(
    SELECTORS.poolFilter
);

connectButton?.addEventListener(
    "click",
    handleConnectWallet
);

addButton?.addEventListener(
    "click",
    handleAddLiquidity
);

removeButton?.addEventListener(
    "click",
    handleRemoveLiquidity
);

searchInput?.addEventListener(
    "input",
    renderPool
);

filterInput?.addEventListener(
    "change",
    renderPool
);

state.listenersInitialized = true;

}

// ============================================================
// APPLICATION INITIALIZATION
// ============================================================

async function initializeApplication() {
if (state.initialized) {
return;
}

try {
    initializeStatistics();

    await initializeComponents();

    await configReady;

    state.config = getConfig();

    validateConfiguration(state.config);

    loadPoolConfiguration();

    renderPool();

    initializeWallet();

    initializeEventListeners();

    state.initialized = true;

    console.info(
        "[josjis Liquidity] Application initialized successfully."
    );

} catch (error) {
    console.error(
        "[josjis Liquidity] Application initialization failed:",
        error
    );

    if (typeof state.unsubscribeWallet === "function") {
        state.unsubscribeWallet();
        state.unsubscribeWallet = null;
    }

    setText(
        SELECTORS.networkStatus,
        "Initialization Failed"
    );

    const poolContainer = getElement(
        SELECTORS.poolList
    );

    showEmptyState(
        poolContainer,
        "Unable to initialize the Liquidity Center. Please refresh the page or try again later."
    );

    notify(
        error?.message ||
        "Application initialization failed.",
        "error"
    );
}

}

// ============================================================
// APPLICATION CLEANUP
// ============================================================

function cleanupApplication() {
if (typeof state.unsubscribeWallet === "function") {
state.unsubscribeWallet();

    state.unsubscribeWallet = null;
}

}

// ============================================================
// APPLICATION START
// ============================================================

window.addEventListener(
"pagehide",
cleanupApplication,
{
once: true
}
);

if (document.readyState === "loading") {
document.addEventListener(
"DOMContentLoaded",
initializeApplication,
{
once: true
}
);
} else {
initializeApplication();
}
