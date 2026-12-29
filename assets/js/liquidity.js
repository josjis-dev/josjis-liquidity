
import {
    configReady,
    getConfig
} from "https://code.josjis.dev/config/config-loader.js";

import {
    calculateTokenPrice
} from "./liquidity-math.js";

import {
    getPoolActivityStatus
} from "./liquidity-pool-status.js";

import {
    discoverWalletPositions,
    isCurrentWalletPositionRequest
} from "./liquidity-position-discovery.js";

import {
    Registry
} from "https://code.josjis.dev/core/public/registry.js";

import {
    RPC
} from "https://code.josjis.dev/core/public/rpc.js";

import {
    Wallet
} from "https://code.josjis.dev/core/public/wallet.js";

import {
    startCrossOriginWalletSync
} from "./wallet-bridge.js";

import {
    Transaction
} from "https://code.josjis.dev/core/public/transaction.js";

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
    initializing: false,
    config: null,
    wallet: null,
    pool: null,
    unsubscribeWallet: null,
    unsubscribeWalletProvider: null,
    listenersInitialized: false,
    ethers: null,
    refreshTimer: null,
    refreshInProgress: false,
    latestPoolData: null,
    positionRequestId: 0
};

// ============================================================
// SELECTORS
// ============================================================

const SELECTORS = Object.freeze({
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
});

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

    const wrapper = document.createElement("div");
    wrapper.className = "empty-state";

    const paragraph = document.createElement("p");
    paragraph.textContent = message;

    wrapper.appendChild(paragraph);
    container.replaceChildren(wrapper);
}

function setPoolLoading(isLoading) {
    const container = getElement(SELECTORS.poolList);

    if (container) {
        container.setAttribute(
            "aria-busy",
            String(isLoading)
        );
    }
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
// CORE API VALIDATION
// ============================================================

function validateCore() {
    if (
        !Registry ||
        !Registry.NETWORK ||
        !Registry.LIQUIDITY
    ) {
        throw new Error(
            "The shared Core Registry is unavailable."
        );
    }

    if (
        !Wallet ||
        typeof Wallet.getSessionSnapshot !== "function" ||
        typeof Wallet.subscribeSession !== "function" ||
        typeof Wallet.openConnectModal !== "function" ||
        typeof Wallet.openNetworkModal !== "function" ||
        typeof Wallet.subscribeProviders !== "function"
    ) {
        throw new Error(
            "The shared Core Wallet API is incomplete."
        );
    }

    if (
        !Transaction ||
        typeof Transaction.setWalletProvider !== "function" ||
        typeof Transaction.getWalletProvider !== "function" ||
        typeof Transaction.clearWalletSession !== "function"
    ) {
        throw new Error(
            "The shared Core Transaction API is incomplete."
        );
    }

    if (
        !RPC ||
        typeof RPC.rpcRequest !== "function"
    ) {
        throw new Error(
            "The shared Core RPC API is unavailable."
        );
    }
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
    const defaultChainId = Number(config.app?.defaultChainId);

    if (
        !Number.isSafeInteger(chainId) ||
        chainId <= 0 ||
        (
            Number.isSafeInteger(defaultChainId) &&
            defaultChainId !== chainId
        )
    ) {
        throw new Error(
            "The configured application network is invalid or inconsistent."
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

    if (!poolKey || typeof poolKey !== "object") {
        throw new Error(
            "Liquidity pool key configuration is missing."
        );
    }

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

    const jjsAddress = config.tokens?.JJS?.address;
    const usdtAddress = config.tokens?.USDT0?.address;

    if (
        !isValidAddress(jjsAddress) ||
        !isValidAddress(usdtAddress)
    ) {
        throw new Error(
            "JJS or USDT0 token configuration is invalid."
        );
    }

    if (
        poolKey.currency0.toLowerCase() !==
            jjsAddress.toLowerCase() ||
        poolKey.currency1.toLowerCase() !==
            usdtAddress.toLowerCase()
    ) {
        throw new Error(
            "Configured pool token order does not match JJS/USDT0."
        );
    }

    if (
        !Number.isInteger(config.tokens.JJS.decimals) ||
        !Number.isInteger(config.tokens.USDT0.decimals)
    ) {
        throw new Error(
            "Invalid token decimal configuration."
        );
    }

    return true;
}

// ============================================================
// CONFIGURATION AND CORE CONSISTENCY
// ============================================================

function validateCoreConfiguration(config) {
    const coreNetwork = Registry.NETWORK;
    const coreLiquidity = Registry.LIQUIDITY;

    if (
        Number(coreNetwork.CHAIN_ID) !==
        Number(config.network.chainId)
    ) {
        throw new Error(
            "Central configuration and Core network do not match."
        );
    }

    if (
        Number(coreLiquidity.NETWORK_CHAIN_ID) !==
        Number(config.liquidity.chainId)
    ) {
        throw new Error(
            "Core liquidity network does not match application configuration."
        );
    }

    const configuredPool = config.liquidity;
    const registeredPool = coreLiquidity;

    const configuredKey = configuredPool.poolKey;
    const registeredKey = registeredPool.POOL_KEY;

    const sameAddress = (first, second) => {
        return (
            typeof first === "string" &&
            typeof second === "string" &&
            first.toLowerCase() === second.toLowerCase()
        );
    };

    if (
        !sameAddress(
            configuredPool.poolManager,
            registeredPool.POOL_MANAGER
        ) ||
        !sameAddress(
            configuredPool.reservesLens,
            registeredPool.RESERVES_LENS
        ) ||
        !sameAddress(
            configuredPool.expectedPoolId,
            registeredPool.EXPECTED_POOL_ID
        ) ||
        !sameAddress(
            configuredKey.currency0,
            registeredKey.currency0
        ) ||
        !sameAddress(
            configuredKey.currency1,
            registeredKey.currency1
        ) ||
        !sameAddress(
            configuredKey.hooks,
            registeredKey.hooks
        ) ||
        Number(configuredKey.fee) !==
            Number(registeredKey.fee) ||
        Number(configuredKey.tickSpacing) !==
            Number(registeredKey.tickSpacing)
    ) {
        throw new Error(
            "Liquidity configuration does not match the Core Registry."
        );
    }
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
        return (
            state.config?.network?.nativeCurrency?.symbol ||
            "Native Token"
        );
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
    setText(SELECTORS.totalTvl, "Loading...");
    setText(SELECTORS.totalPools, "Checking...");
    setText(SELECTORS.tradingVolume, "Not available");
    setText(SELECTORS.activeProviders, "Not indexed");
}

function formatNumber(value, maximumFractionDigits = 2) {
    const number = Number(value);

    if (!Number.isFinite(number)) {
        return "—";
    }

    return new Intl.NumberFormat("en-US", {
        maximumFractionDigits
    }).format(number);
}

function formatUSDT(value) {
    const number = Number(value);

    if (!Number.isFinite(number)) {
        return "—";
    }

    return "$" + formatNumber(number, 2);
}

// ============================================================
// TOKEN PRICE CALCULATION
// ============================================================



// ============================================================
// LIQUIDITY READER
// ============================================================

async function initializeLiquidityReader() {
    const ethersSource =
        Registry.DEPENDENCIES?.ETHERS?.source;

    const abi =
        Registry.ABIS?.UNISWAP_V4_RESERVES_LENS;

    if (
        typeof ethersSource !== "string" ||
        !ethersSource.startsWith("https://")
    ) {
        throw new Error(
            "Ethers.js source is unavailable in Core Registry."
        );
    }

    if (
        !abi ||
        typeof RPC.rpcRequest !== "function"
    ) {
        throw new Error(
            "Core RPC or Reserve Lens ABI is unavailable."
        );
    }

    const ethersModule = await import(ethersSource);

    if (
        typeof ethersModule.Contract !== "function" ||
        typeof ethersModule.formatUnits !== "function"
    ) {
        throw new Error(
            "Required Ethers.js functions are unavailable."
        );
    }

    state.ethers = {
        Contract: ethersModule.Contract,
        formatUnits: ethersModule.formatUnits
    };
}

// ============================================================
// RESERVE RESPONSE VALIDATION
// ============================================================

function validateReserveResponse(data) {
    const requiredFields = [
        "coreAmount0",
        "coreAmount1",
        "hookEffective0",
        "hookEffective1",
        "sqrtPriceX96",
        "blockNumber"
    ];

    if (!data) {
        throw new Error(
            "Reserve Lens returned an empty response."
        );
    }

    for (const field of requiredFields) {
        if (
            data[field] === undefined ||
            data[field] === null
        ) {
            throw new Error(
                `Reserve Lens response is missing field: ${field}`
            );
        }
    }

    try {
        BigInt(data.coreAmount0);
        BigInt(data.coreAmount1);
        BigInt(data.hookEffective0);
        BigInt(data.hookEffective1);
        BigInt(data.sqrtPriceX96);
        BigInt(data.blockNumber);
    } catch {
        throw new Error(
            "Reserve Lens returned invalid numeric data."
        );
    }
}

// ============================================================
// REQUEST POOL RESERVES
// ============================================================

async function requestPoolReserves() {
    if (!state.ethers) {
        throw new Error(
            "Liquidity read services are not initialized."
        );
    }

    return RPC.rpcRequest(async provider => {
        const network = await provider.getNetwork();

        if (
            Number(network.chainId) !==
            Number(state.config.liquidity.chainId)
        ) {
            throw new Error(
                `Wrong network. ${state.config.network?.name || "Configured network"} is required.`
            );
        }

        const lens = new state.ethers.Contract(
            state.pool.reservesLens,
            Registry.ABIS.UNISWAP_V4_RESERVES_LENS,
            provider
        );

        return lens[
            "getPoolTVL(address,(address,address,uint24,int24,address))"
        ](
            state.pool.manager,
            Registry.LIQUIDITY.POOL_KEY
        );
    });
}

// ============================================================
// PROCESS POOL RESERVES
// ============================================================

function processPoolReserves(data) {
    validateReserveResponse(data);

    const jjsDecimals = Number(
        state.config.tokens.JJS.decimals
    );

    const usdtDecimals = Number(
        state.config.tokens.USDT0.decimals
    );

    const jjsRaw =
        BigInt(data.coreAmount0) +
        BigInt(data.hookEffective0);

    const usdtRaw =
        BigInt(data.coreAmount1) +
        BigInt(data.hookEffective1);

    if (jjsRaw < 0n || usdtRaw < 0n) {
        throw new Error(
            "Pool reserves cannot be negative."
        );
    }

    const jjsAmount = Number(
        state.ethers.formatUnits(
            jjsRaw,
            jjsDecimals
        )
    );

    const usdtAmount = Number(
        state.ethers.formatUnits(
            usdtRaw,
            usdtDecimals
        )
    );

    const jjsPriceUSDT = calculateTokenPrice(
        data.sqrtPriceX96,
        jjsDecimals,
        usdtDecimals
    );

    const jjsValueUSDT =
        jjsAmount * jjsPriceUSDT;

    const tvlUSDT =
        jjsValueUSDT + usdtAmount;

    if (
        !Number.isFinite(jjsAmount) ||
        !Number.isFinite(usdtAmount) ||
        !Number.isFinite(jjsPriceUSDT) ||
        !Number.isFinite(tvlUSDT) ||
        jjsAmount < 0 ||
        usdtAmount < 0 ||
        tvlUSDT < 0
    ) {
        throw new Error(
            "Calculated pool reserve value is invalid."
        );
    }

    return {
        tvlUSDT,
        jjsAmount,
        usdtAmount,
        jjsPriceUSDT,
        blockNumber: String(data.blockNumber)
    };
}

// ============================================================
// REFRESH POOL STATISTICS
// ============================================================

async function refreshPoolStatistics() {
    if (
        state.refreshInProgress ||
        !state.pool ||
        !state.ethers
    ) {
        return;
    }

    state.refreshInProgress = true;

    setText(
        SELECTORS.totalTvl,
        "Updating..."
    );

    try {
        const rawData = await requestPoolReserves();

        const result = processPoolReserves(rawData);

        state.latestPoolData = result;
        renderPool();

        setText(
            SELECTORS.totalTvl,
            formatUSDT(result.tvlUSDT)
        );

        setText(
            SELECTORS.totalPools,
            "1 configured"
        );

        setText(
            SELECTORS.tradingVolume,
            "Not available"
        );

        setText(
            SELECTORS.activeProviders,
            "Not indexed"
        );

        const information = getElement(
            SELECTORS.poolList
        )?.querySelector(".pool-information");

        if (information) {
            information.textContent =
                `Reserve data read at block ${result.blockNumber}. ` +
                `JJS: ${formatNumber(result.jjsAmount, 4)} · ` +
                `USDT0: ${formatNumber(result.usdtAmount, 4)}. ` +
                `JJS spot price: ${formatNumber(result.jjsPriceUSDT, 8)} USDT0. ` +
                "TVL is an estimate using effective pool reserves and the current on-chain spot price.";
        }

        console.info(
            "[josjis Liquidity] Pool statistics updated.",
            result
        );

    } catch (error) {
        state.latestPoolData = null;
        renderPool();

        console.error(
            "[josjis Liquidity] Pool statistics update failed:",
            error
        );

        setText(
            SELECTORS.totalTvl,
            "Unavailable"
        );

        setText(
            SELECTORS.totalPools,
            "1 configured"
        );

        setText(
            SELECTORS.tradingVolume,
            "Not indexed"
        );

        setText(
            SELECTORS.activeProviders,
            "Not indexed"
        );

        const information = getElement(
            SELECTORS.poolList
        )?.querySelector(".pool-information");

        if (information) {
            information.textContent =
                `Pool is configured, but live reserve data could not be verified: ${error?.message || String(error)}`;
        }

    } finally {
        state.refreshInProgress = false;
    }
}

// ============================================================
// AUTOMATIC STATISTICS REFRESH
// ============================================================

function startStatisticsRefresh() {
    const interval = Number(
        state.config?.liquidity?.refreshInterval
    );

    if (
        !Number.isSafeInteger(interval) ||
        interval < 10000
    ) {
        throw new Error(
            "Invalid liquidity statistics refresh interval."
        );
    }

    if (state.refreshTimer !== null) {
        window.clearInterval(state.refreshTimer);
    }

    state.refreshTimer = window.setInterval(
        refreshPoolStatistics,
        interval
    );
}

// ============================================================
// POOL DISPLAY
// ============================================================

function renderPool() {
    const container = getElement(SELECTORS.poolList);

    if (!container || !state.pool) {
        setPoolLoading(false);
        return;
    }

    const pool = state.pool;

    const searchTerm = (
        getElement(SELECTORS.poolSearch)?.value || ""
    ).trim().toLowerCase();

    const filter =
        getElement(SELECTORS.poolFilter)?.value || "all";

    const pairName =
        `${pool.token0.symbol}/${pool.token1.symbol}`;

    const matchesSearch =
        pairName.toLowerCase().includes(searchTerm) ||
        pool.id.toLowerCase().includes(searchTerm);

    if (!matchesSearch) {
        showEmptyState(
            container,
            "No configured pools match your search."
        );

        setPoolLoading(false);
        return;
    }

    const activityStatus = getPoolActivityStatus(
        state.latestPoolData
    );

    if (
        filter === "active" &&
        activityStatus !== "active"
    ) {
        const message = activityStatus === "inactive"
            ? "The configured pool was verified on-chain but currently has no effective reserves."
            : "Live pool data is unavailable, so active status cannot be verified.";

        showEmptyState(container, message);
        setPoolLoading(false);
        return;
    }

    const statusLabel = activityStatus === "active"
        ? "Active · Reserves verified"
        : activityStatus === "inactive"
            ? "Inactive · Zero reserves"
            : "Unverified";

    const feePercentage =
        (pool.fee / 10000).toFixed(4);

    const card = document.createElement("article");
    card.className = "pool-card";

    card.innerHTML = `
        <div class="pool-card-main">
            <h3>${escapeHTML(pairName)}</h3>

            <p>
                Configured pool · ${escapeHTML(statusLabel)}
            </p>

            <p class="pool-id">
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
                <strong>${escapeHTML(statusLabel)}</strong>
            </div>
        </div>
    `;

    const information = document.createElement("div");
    information.className = "pool-information";

    information.textContent = state.latestPoolData
        ? `Reserve data verified at block ${state.latestPoolData.blockNumber}. Trading volume and provider indexing are not available yet.`
        : "Loading on-chain reserve data. Trading volume and provider indexing are not available yet.";

    container.replaceChildren(card, information);

    setPoolLoading(false);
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
        !isValidAddress(snapshot.address)
    ) {
        setButtonState(
            connectButton,
            "Connect Wallet"
        );

        if (networkStatus) {
            networkStatus.textContent =
                "Wallet Not Connected";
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
        networkStatus.textContent =
            "Wrong Network";
    }

    renderWrongNetworkPositions();
}

// ============================================================
// LIQUIDITY POSITIONS
// ============================================================

function renderDisconnectedPositions() {
    state.positionRequestId += 1;

    showEmptyState(
        getElement(SELECTORS.liquidityList),
        "Connect your wallet to view your liquidity positions."
    );
}

function renderWrongNetworkPositions() {
    state.positionRequestId += 1;

    showEmptyState(
        getElement(SELECTORS.liquidityList),
        "Please connect to Polygon Mainnet to continue."
    );
}

async function renderConnectedPositions(snapshot) {
    const container = getElement(SELECTORS.liquidityList);
    if (!container) return;

    const requestId = ++state.positionRequestId;
    showEmptyState(container, "Discovering wallet liquidity positions...");

    try {
        const result = await discoverWalletPositions({
            owner: snapshot.address,
            config: state.config,
            ethers: state.ethers,
            rpcRequest: RPC.rpcRequest
        });

        if (!isCurrentWalletPositionRequest({
            requestId,
            currentRequestId: state.positionRequestId,
            wallet: state.wallet,
            requestedAddress: snapshot.address
        })) return;

        if (result.status === "not-configured") {
            showEmptyState(
                container,
                "Wallet connected. Position indexing is awaiting PositionManager and indexer settings in the central configuration."
            );
            return;
        }

        if (result.positions.length === 0) {
            showEmptyState(container, "No JJS/USDT0 Uniswap v4 liquidity positions were found for this wallet.");
            return;
        }

        const fragment = document.createDocumentFragment();

        for (const position of result.positions) {
            const card = document.createElement("article");
            card.className = "position-card";

            const heading = document.createElement("h3");
            heading.textContent = `Position #${position.tokenId}`;

            const range = document.createElement("p");
            range.textContent = `Tick range: ${position.tickLower} to ${position.tickUpper}`;

            const liquidity = document.createElement("p");
            liquidity.textContent = `Liquidity units: ${position.liquidity}`;

            card.append(heading, range, liquidity);
            fragment.appendChild(card);
        }

        container.replaceChildren(fragment);
    } catch (error) {
        if (requestId !== state.positionRequestId) return;

        console.error("[josjis Liquidity] Position discovery failed:", error);
        showEmptyState(
            container,
            `Unable to load wallet positions: ${error?.message || String(error)}`
        );
    }
}

function normalizeAddress(address) {
    return typeof address === "string" ? address.toLowerCase() : "";
}

// ============================================================
// WALLET CONNECTION
// ============================================================

function handleConnectWallet() {
    try {
        const snapshot = Wallet.getSessionSnapshot();

        if (
            snapshot?.connected &&
            !snapshot.correctNetwork
        ) {
            Wallet.openNetworkModal();
            return;
        }

        Wallet.openConnectModal();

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
// SHARED WALLET PROVIDER
// ============================================================

function initializeWalletProvider() {
    if (typeof state.unsubscribeWalletProvider === "function") {
        state.unsubscribeWalletProvider();
        state.unsubscribeWalletProvider = null;
    }

    const unsubscribe = Wallet.subscribeProviders(providers => {
        const provider = providers?.eip155 || null;

        try {
            if (!provider) {
                Transaction.clearWalletSession();
                return;
            }

            if (typeof provider.request !== "function") {
                throw new Error("AppKit returned an invalid EIP-1193 wallet provider.");
            }

            Transaction.setWalletProvider(provider);
        } catch (error) {
            console.error(
                "[josjis Liquidity] Shared wallet provider synchronization failed:",
                error
            );

            notify(
                error?.message || "Unable to synchronize the shared wallet provider.",
                "error"
            );
        }
    });

    if (typeof unsubscribe === "function") {
        state.unsubscribeWalletProvider = unsubscribe;
    }
}

// ============================================================
// WALLET SUBSCRIPTION
// ============================================================

function initializeWallet() {
    const initialSnapshot =
        Wallet.getSessionSnapshot();

    renderWallet(initialSnapshot);

    const unsubscribe = Wallet.subscribeSession(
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

    if (typeof unsubscribe === "function") {
        state.unsubscribeWallet = unsubscribe;
    }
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
    getElement(SELECTORS.liquidityList)?.scrollIntoView({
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

    getElement(SELECTORS.connectButton)?.addEventListener(
        "click",
        handleConnectWallet
    );

    getElement(SELECTORS.addButton)?.addEventListener(
        "click",
        handleAddLiquidity
    );

    getElement(SELECTORS.removeButton)?.addEventListener(
        "click",
        handleRemoveLiquidity
    );

    getElement(SELECTORS.poolSearch)?.addEventListener(
        "input",
        renderPool
    );

    getElement(SELECTORS.poolFilter)?.addEventListener(
        "change",
        renderPool
    );

    state.listenersInitialized = true;
}

// ============================================================
// APPLICATION INITIALIZATION
// ============================================================

async function initializeApplication() {
    if (
        state.initialized ||
        state.initializing
    ) {
        return;
    }

    state.initializing = true;

    setPoolLoading(true);

    try {
        initializeStatistics();

        setText(
            SELECTORS.networkStatus,
            "Initializing"
        );

        await Promise.all([
            configReady,
            initializeComponents()
        ]);

        validateCore();

        state.config = getConfig();

        validateConfiguration(state.config);
        validateCoreConfiguration(state.config);

        loadPoolConfiguration();

        await initializeLiquidityReader();

        renderPool();

        await refreshPoolStatistics();

        startStatisticsRefresh();

        initializeWalletProvider();
        initializeWallet();
        startCrossOriginWalletSync();
        initializeEventListeners();

        state.initialized = true;

        console.info(
            "[josjis Liquidity] Application initialized successfully."
        );

        notify(
            "Liquidity Center is ready.",
            "success"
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

        showEmptyState(
            getElement(SELECTORS.poolList),
            "Unable to initialize the Liquidity Center. Please refresh the page or try again later."
        );

        renderDisconnectedPositions();

        notify(
            error?.message ||
            "Application initialization failed.",
            "error"
        );

    } finally {
        state.initializing = false;
        setPoolLoading(false);
    }
}

// ============================================================
// APPLICATION CLEANUP
// ============================================================

function cleanupApplication() {
    if (typeof state.unsubscribeWalletProvider === "function") {
        state.unsubscribeWalletProvider();
        state.unsubscribeWalletProvider = null;
    }

    if (typeof state.unsubscribeWallet === "function") {
        state.unsubscribeWallet();
        state.unsubscribeWallet = null;
    }

    if (state.refreshTimer !== null) {
        window.clearInterval(state.refreshTimer);
        state.refreshTimer = null;
    }
}

// ============================================================
// APPLICATION START
// ============================================================

window.addEventListener(
    "pagehide",
    cleanupApplication,
    { once: true }
);

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeApplication,
        { once: true }
    );
} else {
    initializeApplication();
}
