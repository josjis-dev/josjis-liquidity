const Q96 = 1n << 96n;
const UINT160_MAX = (1n << 160n) - 1n;
const UINT128_MAX = (1n << 128n) - 1n;

function toUint(value, name, maximum = UINT160_MAX) {
    let parsed;
    try {
        if (typeof value === "number" && !Number.isSafeInteger(value)) throw new TypeError();
        if (typeof value === "string" && !/^(0|[1-9][0-9]*)$/.test(value)) throw new TypeError();
        parsed = BigInt(value);
    } catch {
        throw new TypeError(`${name} must be an integer value.`);
    }
    if (parsed < 0n || parsed > maximum) throw new RangeError(`${name} is outside its supported range.`);
    return parsed;
}

function ceilDiv(numerator, denominator) {
    if (denominator <= 0n) throw new RangeError("Division denominator must be positive.");
    return numerator === 0n ? 0n : (numerator - 1n) / denominator + 1n;
}

function liquidityForAmount0(sqrtA, sqrtB, amount0) {
    return (amount0 * ((sqrtA * sqrtB) / Q96)) / (sqrtB - sqrtA);
}

function liquidityForAmount1(sqrtA, sqrtB, amount1) {
    return (amount1 * Q96) / (sqrtB - sqrtA);
}

function amount0ForLiquidity(sqrtA, sqrtB, liquidity) {
    return ceilDiv(liquidity * (sqrtB - sqrtA) * Q96, sqrtB * sqrtA);
}

function amount1ForLiquidity(sqrtA, sqrtB, liquidity) {
    return ceilDiv(liquidity * (sqrtB - sqrtA), Q96);
}

function applySlippage(amount, slippageBps) {
    return ceilDiv(amount * BigInt(10000 + slippageBps), 10000n);
}

/**
 * Calculate a single-range quote from validated Q64.96 square-root prices.
 * This module does not fetch state, derive tick ratios, model fees/hooks,
 * simulate transactions, or submit transactions.
 */
export function quoteLiquidity({
    sqrtPriceX96,
    sqrtPriceLowerX96,
    sqrtPriceUpperX96,
    amount0Desired,
    amount1Desired,
    slippageBps = 50
} = {}) {
    const current = toUint(sqrtPriceX96, "sqrtPriceX96");
    const lower = toUint(sqrtPriceLowerX96, "sqrtPriceLowerX96");
    const upper = toUint(sqrtPriceUpperX96, "sqrtPriceUpperX96");
    const desired0 = toUint(amount0Desired, "amount0Desired", UINT128_MAX);
    const desired1 = toUint(amount1Desired, "amount1Desired", UINT128_MAX);

    if (current === 0n || lower === 0n || upper === 0n) {
        throw new RangeError("Square-root prices must be greater than zero.");
    }
    if (lower >= upper) throw new RangeError("Lower square-root price must be less than upper price.");
    if (desired0 === 0n && desired1 === 0n) throw new RangeError("At least one desired token amount must be positive.");
    if (!Number.isSafeInteger(slippageBps) || slippageBps < 0 || slippageBps > 10000) {
        throw new RangeError("slippageBps must be an integer from 0 to 10000.");
    }

    let liquidity;
    let amount0;
    let amount1;
    let priceRange;

    if (current <= lower) {
        liquidity = liquidityForAmount0(lower, upper, desired0);
        priceRange = "below";
        amount0 = amount0ForLiquidity(lower, upper, liquidity);
        amount1 = 0n;
    } else if (current >= upper) {
        liquidity = liquidityForAmount1(lower, upper, desired1);
        priceRange = "above";
        amount0 = 0n;
        amount1 = amount1ForLiquidity(lower, upper, liquidity);
    } else {
        const liquidity0 = liquidityForAmount0(current, upper, desired0);
        const liquidity1 = liquidityForAmount1(lower, current, desired1);
        liquidity = liquidity0 < liquidity1 ? liquidity0 : liquidity1;
        priceRange = "inside";
        amount0 = amount0ForLiquidity(current, upper, liquidity);
        amount1 = amount1ForLiquidity(lower, current, liquidity);
    }

    if (liquidity <= 0n || liquidity > UINT128_MAX) {
        throw new RangeError("Calculated liquidity is zero or exceeds uint128.");
    }

    return Object.freeze({
        liquidity: liquidity.toString(),
        amount0: amount0.toString(),
        amount1: amount1.toString(),
        amount0Max: applySlippage(amount0, slippageBps).toString(),
        amount1Max: applySlippage(amount1, slippageBps).toString(),
        slippageBps,
        priceRange
    });
}
