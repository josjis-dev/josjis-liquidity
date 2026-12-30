import test from "node:test";
import assert from "node:assert/strict";
import { quoteLiquidity } from "../assets/js/uniswap-v4-quote-engine.js";

const Q96 = 1n << 96n;
const base = {
    sqrtPriceX96: Q96,
    sqrtPriceLowerX96: Q96 / 2n,
    sqrtPriceUpperX96: Q96 * 2n,
    amount0Desired: 1000000n,
    amount1Desired: 1000000n
};

test("quotes an in-range position with rounded-up slippage maxima", () => {
    const quote = quoteLiquidity(base);
    assert.equal(quote.priceRange, "inside");
    assert.ok(BigInt(quote.liquidity) > 0n);
    assert.ok(BigInt(quote.amount0) > 0n);
    assert.ok(BigInt(quote.amount1) > 0n);
    assert.ok(BigInt(quote.amount0Max) >= BigInt(quote.amount0));
    assert.ok(BigInt(quote.amount1Max) >= BigInt(quote.amount1));
    assert.equal(quote.slippageBps, 50);
    assert.equal(Object.isFrozen(quote), true);
});

test("quotes token0 only below the selected range", () => {
    const quote = quoteLiquidity({ ...base, sqrtPriceX96: Q96 / 4n, amount1Desired: 0n });
    assert.equal(quote.priceRange, "below");
    assert.ok(BigInt(quote.amount0) > 0n);
    assert.equal(quote.amount1, "0");
});

test("quotes token1 only above the selected range", () => {
    const quote = quoteLiquidity({ ...base, sqrtPriceX96: Q96 * 3n, amount0Desired: 0n });
    assert.equal(quote.priceRange, "above");
    assert.equal(quote.amount0, "0");
    assert.ok(BigInt(quote.amount1) > 0n);
});

test("zero slippage preserves the calculated amounts", () => {
    const quote = quoteLiquidity({ ...base, slippageBps: 0 });
    assert.equal(quote.amount0Max, quote.amount0);
    assert.equal(quote.amount1Max, quote.amount1);
});

test("rejects invalid prices, ranges, amounts, and slippage", () => {
    assert.throws(() => quoteLiquidity({ ...base, sqrtPriceX96: 0n }), /greater than zero/);
    assert.throws(() => quoteLiquidity({ ...base, sqrtPriceLowerX96: Q96 * 2n }), /less than upper/);
    assert.throws(() => quoteLiquidity({ ...base, amount0Desired: 0n, amount1Desired: 0n }), /At least one/);
    assert.throws(() => quoteLiquidity({ ...base, slippageBps: 10001 }), /slippageBps/);
    assert.throws(() => quoteLiquidity({ ...base, amount0Desired: 1n << 128n }), /amount0Desired/);
    assert.throws(() => quoteLiquidity({ ...base, sqrtPriceUpperX96: 1n << 160n }), /sqrtPriceUpperX96/);
});

test("rejects amounts that round down to zero liquidity", () => {
    assert.throws(() => quoteLiquidity({ ...base, amount0Desired: 1n, amount1Desired: 0n }), /liquidity/);
});
