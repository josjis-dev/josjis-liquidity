import test from "node:test";
import assert from "node:assert/strict";
import {
    buildMintPositionTransaction,
    MINT_POSITION_ACTION
} from "../assets/js/uniswap-v4-mint-encoder.js";

const poolKey = {
    currency0: "0x1111111111111111111111111111111111111111",
    currency1: "0x2222222222222222222222222222222222222222",
    fee: 3000,
    tickSpacing: 60,
    hooks: "0x0000000000000000000000000000000000000000"
};

const input = {
    AbiCoder: {
        defaultAbiCoder: () => ({
            encode: (types, values) => JSON.stringify({ types, values }, (_, value) =>
                typeof value === "bigint" ? value.toString() : value)
        })
    },
    Interface: class {
        encodeFunctionData(name, values) {
            assert.equal(name, "modifyLiquidities");
            assert.equal(values.length, 2);
            return "0x1234";
        }
    },
    positionManager: "0x3333333333333333333333333333333333333333",
    chainId: 137,
    poolKey,
    tickLower: -120,
    tickUpper: 120,
    liquidity: 1000n,
    amount0Max: 2000n,
    amount1Max: 3000n,
    recipient: "0x4444444444444444444444444444444444444444",
    hookData: "0x",
    deadline: 1900000000n
};

test("encodes one MINT_POSITION action and returns a broker-safe transaction", () => {
    let calls = 0;
    const AbiCoder = {
        defaultAbiCoder: () => ({
            encode: (types, values) => {
                calls += 1;
                if (calls === 1) {
                    assert.equal(types.length, 8);
                    assert.equal(values[1], -120);
                    assert.equal(values[2], 120);
                    assert.equal(values[3], 1000n);
                } else {
                    assert.deepEqual(types, ["bytes", "bytes[]"]);
                    assert.equal(values[0], MINT_POSITION_ACTION);
                    assert.equal(values[1].length, 1);
                }
                return calls === 1 ? "0xabcd" : "0xfeed";
            }
        })
    };
    const tx = buildMintPositionTransaction({ ...input, AbiCoder });

    assert.equal(calls, 2);
    assert.deepEqual(tx, {
        to: input.positionManager,
        data: "0x1234",
        value: "0x0",
        chainId: 137
    });
    assert.equal(Object.isFrozen(tx), true);
});

test("rejects unsorted or duplicate pool currencies", () => {
    assert.throws(() => buildMintPositionTransaction({
        ...input,
        poolKey: { ...poolKey, currency0: poolKey.currency1 }
    }), /sorted/);
});

test("rejects invalid or unaligned tick ranges", () => {
    assert.throws(() => buildMintPositionTransaction({
        ...input,
        tickLower: 120,
        tickUpper: -120
    }), /tickLower/);

    assert.throws(() => buildMintPositionTransaction({
        ...input,
        tickLower: -887280,
        tickUpper: 120
    }), /tickLower/);

    assert.throws(() => buildMintPositionTransaction({
        ...input,
        tickLower: -121,
        tickUpper: 120
    }), /tickLower.*tickSpacing/);
});

test("rejects zero or invalid liquidity", () => {
    assert.throws(() => buildMintPositionTransaction({
        ...input,
        liquidity: 0n
    }), /liquidity/);

    assert.throws(() => buildMintPositionTransaction({
        ...input,
        liquidity: -1n
    }), /liquidity/);
});

test("rejects uint128 amount overflow and two zero maxima", () => {
    assert.throws(() => buildMintPositionTransaction({
        ...input,
        amount0Max: 1n << 128n
    }), /amount0Max/);

    assert.throws(() => buildMintPositionTransaction({
        ...input,
        amount0Max: 0n,
        amount1Max: 0n
    }), /At least one/);
});

test("accepts the Uniswap v4 dynamic fee flag and rejects unsupported fee values", () => {
    assert.doesNotThrow(() => buildMintPositionTransaction({
        ...input,
        poolKey: { ...poolKey, fee: 0x800000 }
    }));

    assert.throws(() => buildMintPositionTransaction({
        ...input,
        poolKey: { ...poolKey, fee: 1000001 }
    }), /Pool fee/);
});

test("rejects malformed hook data and expired zero deadline", () => {
    assert.throws(() => buildMintPositionTransaction({
        ...input,
        hookData: "0xzz"
    }), /hookData/);

    assert.throws(() => buildMintPositionTransaction({
        ...input,
        deadline: 0n
    }), /deadline/);
});

test("rejects an invalid PositionManager address", () => {
    assert.throws(() => buildMintPositionTransaction({
        ...input,
        positionManager: "0x123"
    }), /positionManager/);
});

test("rejects unsafe numeric integer inputs", () => {
    assert.throws(() => buildMintPositionTransaction({
        ...input,
        liquidity: Number.MAX_SAFE_INTEGER + 1
    }), /liquidity/);
});
