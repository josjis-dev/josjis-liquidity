/**
 * Checks whether the configured Uniswap v4 deployment has the verified
 * prerequisites required before an Add Liquidity transaction can be enabled.
 */

const ADDRESS_PATTERN = /^0x[a-fA-F0-9]{40}$/;

export function getAddLiquidityReadiness({ config, registry, wallet } = {}) {
    const missing = [];
    const liquidity = config?.liquidity;

    if (!liquidity || !ADDRESS_PATTERN.test(liquidity.positionManager || "")) {
        missing.push("a verified liquidity.positionManager address in central configuration");
    }

    if (!Array.isArray(registry?.ABIS?.UNISWAP_V4_POSITION_MANAGER) ||
        registry.ABIS.UNISWAP_V4_POSITION_MANAGER.length === 0) {
        missing.push("a reviewed UNISWAP_V4_POSITION_MANAGER ABI in josjis-code");
    }

    if (typeof wallet?.requestTransaction !== "function") {
        missing.push("the central Wallet Broker transaction adapter");
    }

    return Object.freeze({
        ready: missing.length === 0,
        missing: Object.freeze(missing)
    });
}
