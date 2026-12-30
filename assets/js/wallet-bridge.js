/**
 * Provides the Liquidity Center wallet adapter for the central JosJis broker.
 * Only sanitized session snapshots cross the origin boundary.
 */

import {
    createCrossOriginWalletBridge
} from "https://code.josjis.dev/core/public/wallet.js";

let activeBridge = null;
let startupPromise = null;
let pollTimer = null;

let currentSession = Object.freeze({
    connected: false,
    address: null,
    chainId: null,
    correctNetwork: false,
    ready: false
});

const sessionListeners = new Set();

function normalizeSession(snapshot = {}) {
    const address = typeof snapshot.address === "string"
        && /^0x[a-fA-F0-9]{40}$/.test(snapshot.address)
        ? snapshot.address
        : null;

    return Object.freeze({
        connected: snapshot.connected === true && Boolean(address),
        address,
        chainId: snapshot.chainId ?? null,
        correctNetwork: snapshot.correctNetwork === true,
        ready: snapshot.ready === true
    });
}

function emitSession(snapshot) {
    currentSession = normalizeSession(snapshot);

    for (const listener of [...sessionListeners]) {
        try {
            listener(currentSession);
        } catch (error) {
            console.error("[josjis Liquidity] Wallet session listener failed:", error);
        }
    }
}

async function refreshBrokerSession() {
    if (!activeBridge?.connected) {
        return currentSession;
    }

    const snapshot = await activeBridge.request("getSession");
    emitSession(snapshot);
    return currentSession;
}

export function startCrossOriginWalletSync() {
    if (startupPromise) {
        return startupPromise;
    }

    startupPromise = (async () => {
        activeBridge = createCrossOriginWalletBridge({
            onSession() {
                void refreshBrokerSession().catch(error => {
                    console.warn(
                        "[josjis Liquidity] Unable to refresh central wallet session:",
                        error?.message || String(error)
                    );
                });
            }
        });

        try {
            await activeBridge.ready;
            await refreshBrokerSession();

            pollTimer = window.setInterval(() => {
                void refreshBrokerSession().catch(error => {
                    console.warn(
                        "[josjis Liquidity] Central wallet session polling failed:",
                        error?.message || String(error)
                    );
                });
            }, 10000);

            return activeBridge;
        } catch (error) {
            activeBridge?.destroy();
            activeBridge = null;
            startupPromise = null;
            throw error;
        }
    })();

    return startupPromise;
}

async function requestWallet(method) {
    await startCrossOriginWalletSync();

    if (!activeBridge?.connected) {
        throw new Error("Central wallet broker is not connected.");
    }

    const snapshot = await activeBridge.request(method);
    emitSession(snapshot);
    return currentSession;
}

function subscribe(callback, emitCurrent = false) {
    if (typeof callback !== "function") {
        throw new TypeError("Wallet subscriber must be a function.");
    }

    sessionListeners.add(callback);

    if (emitCurrent) {
        callback(currentSession);
    }

    return () => sessionListeners.delete(callback);
}

export const Wallet = Object.freeze({
    getSessionSnapshot() {
        return currentSession;
    },

    subscribeSession(callback, options = {}) {
        return subscribe(callback, options.emitCurrent === true);
    },

    openConnectModal() {
        return requestWallet("connect");
    },

    disconnectWallet() {
        return requestWallet("disconnect");
    },

    async requestTransaction(transaction) {
        if (!transaction || typeof transaction !== "object" || Array.isArray(transaction)) {
            throw new TypeError("A valid transaction object is required.");
        }

        await startCrossOriginWalletSync();

        if (!activeBridge?.connected) {
            throw new Error("Central wallet broker is not connected.");
        }

        return activeBridge.request("sendTransaction", { transaction });
    },

    async switchNetwork(chainId) {
        if (!Number.isSafeInteger(chainId) || chainId <= 0) {
            throw new TypeError("A valid target chain ID is required.");
        }

        await startCrossOriginWalletSync();

        if (!activeBridge?.connected) {
            throw new Error("Central wallet broker is not connected.");
        }

        await activeBridge.request("switchChain", { chainId });
        return refreshBrokerSession();
    }
});

function cleanupWalletBroker() {
    if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
    }

    activeBridge?.destroy();
    activeBridge = null;
    startupPromise = null;
}

window.addEventListener("pagehide", cleanupWalletBroker, { once: true });
