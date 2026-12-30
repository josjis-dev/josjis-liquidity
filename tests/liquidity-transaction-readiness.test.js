import test from "node:test";
import assert from "node:assert/strict";
import { getAddLiquidityReadiness } from "../assets/js/liquidity-transaction-readiness.js";

const validConfig = {
    liquidity: {
        positionManager: "0x1111111111111111111111111111111111111111"
    }
};

const validRegistry = {
    ABIS: {
        UNISWAP_V4_POSITION_MANAGER: ["function modifyLiquidities(bytes unlockData,uint256 deadline) payable"]
    }
};

const validWallet = {
    requestTransaction: async () => ({ hash: "0x" + "1".repeat(64) })
};

test("reports missing deployment and transaction prerequisites", () => {
    const result = getAddLiquidityReadiness({
        config: { liquidity: {} },
        registry: { ABIS: {} },
        wallet: {}
    });

    assert.equal(result.ready, false);
    assert.equal(result.missing.length, 3);
});

test("passes only when all verified prerequisites are present", () => {
    const result = getAddLiquidityReadiness({
        config: validConfig,
        registry: validRegistry,
        wallet: validWallet
    });

    assert.equal(result.ready, true);
    assert.deepEqual(result.missing, []);
});

test("rejects malformed position manager addresses", () => {
    const result = getAddLiquidityReadiness({
        config: { liquidity: { positionManager: "not-an-address" } },
        registry: validRegistry,
        wallet: validWallet
    });

    assert.equal(result.ready, false);
    assert.match(result.missing[0], /positionManager/);
});
