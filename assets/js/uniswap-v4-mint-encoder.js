const ADDRESS_PATTERN = /^0x[a-fA-F0-9]{40}$/;
const HEX_BYTES_PATTERN = /^0x(?:[a-fA-F0-9]{2})*$/;
const UINT256_MAX = (1n << 256n) - 1n;
const UINT128_MAX = (1n << 128n) - 1n;
const INT24_MIN = -(1 << 23);
const INT24_MAX = (1 << 23) - 1;
const UNISWAP_MIN_TICK = -887272;
const UNISWAP_MAX_TICK = 887272;
const MAX_TICK_SPACING = 32767;
const MAX_STATIC_LP_FEE = 1000000;
const DYNAMIC_LP_FEE_FLAG = 0x800000;

export const MINT_POSITION_ACTION = "0x02";

function requireAddress(value, name) {
    if (typeof value !== "string" || !ADDRESS_PATTERN.test(value)) {
        throw new TypeError(`${name} must be a valid address.`);
    }
}

function requireInteger(value, name, minimum, maximum) {
    if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
        throw new RangeError(`${name} is outside its supported range.`);
    }
}

function requireUint(value, name, maximum) {
    let parsed;
    try {
        if (typeof value === "number" && !Number.isSafeInteger(value)) {
            throw new TypeError();
        }
        if (typeof value === "string" && !/^(0|[1-9][0-9]*)$/.test(value)) {
            throw new TypeError();
        }
        parsed = BigInt(value);
    } catch {
        throw new TypeError(`${name} must be an integer value.`);
    }

    if (parsed < 0n || parsed > maximum) {
        throw new RangeError(`${name} is outside its supported range.`);
    }

    return parsed;
}

function normalizePoolKey(poolKey) {
    if (!poolKey || typeof poolKey !== "object" || Array.isArray(poolKey)) {
        throw new TypeError("A valid Uniswap v4 pool key is required.");
    }

    const { currency0, currency1, fee, tickSpacing, hooks } = poolKey;
    requireAddress(currency0, "currency0");
    requireAddress(currency1, "currency1");
    requireAddress(hooks, "hooks");

    if (currency0.toLowerCase() >= currency1.toLowerCase()) {
        throw new RangeError("Pool currencies must be distinct and sorted.");
    }

    requireInteger(fee, "fee", 0, 0xffffff);
    if (fee > MAX_STATIC_LP_FEE && fee !== DYNAMIC_LP_FEE_FLAG) {
        throw new RangeError("Pool fee must be a valid static fee or the dynamic fee flag.");
    }

    requireInteger(tickSpacing, "tickSpacing", 1, MAX_TICK_SPACING);

    return { currency0, currency1, fee, tickSpacing, hooks };
}

function validateTick(tick, name, tickSpacing) {
    requireInteger(tick, name, UNISWAP_MIN_TICK, UNISWAP_MAX_TICK);

    if (tick % tickSpacing !== 0) {
        throw new RangeError(`${name} must be aligned to pool tickSpacing.`);
    }
}

/**
 * Build calldata for a single Uniswap v4 MINT_POSITION action.
 * Liquidity and amount maxima must come from a separately reviewed quote.
 * This encoder does not estimate prices, liquidity, or slippage.
 */
export function buildMintPositionTransaction({
    AbiCoder,
    Interface,
    positionManager,
    chainId,
    poolKey,
    tickLower,
    tickUpper,
    liquidity,
    amount0Max,
    amount1Max,
    recipient,
    hookData = "0x",
    deadline,
    value = 0n
} = {}) {
    requireAddress(positionManager, "positionManager");
    requireAddress(recipient, "recipient");

    if (typeof AbiCoder?.defaultAbiCoder !== "function" ||
        typeof Interface !== "function") {
        throw new TypeError("Ethers v6 AbiCoder and Interface are required.");
    }

    requireInteger(chainId, "chainId", 1, Number.MAX_SAFE_INTEGER);

    const normalizedPoolKey = normalizePoolKey(poolKey);
    validateTick(tickLower, "tickLower", normalizedPoolKey.tickSpacing);
    validateTick(tickUpper, "tickUpper", normalizedPoolKey.tickSpacing);

    if (tickLower >= tickUpper) {
        throw new RangeError("tickLower must be less than tickUpper.");
    }

    const liquidityValue = requireUint(liquidity, "liquidity", UINT256_MAX);
    const amount0Value = requireUint(amount0Max, "amount0Max", UINT128_MAX);
    const amount1Value = requireUint(amount1Max, "amount1Max", UINT128_MAX);
    const deadlineValue = requireUint(deadline, "deadline", UINT256_MAX);
    const transactionValue = requireUint(value, "value", UINT256_MAX);

    if (liquidityValue === 0n) {
        throw new RangeError("liquidity must be greater than zero.");
    }

    if (amount0Value === 0n && amount1Value === 0n) {
        throw new RangeError("At least one maximum token amount must be greater than zero.");
    }

    if (deadlineValue === 0n) {
        throw new RangeError("deadline must be a positive Unix timestamp.");
    }

    if (typeof hookData !== "string" || !HEX_BYTES_PATTERN.test(hookData)) {
        throw new TypeError("hookData must be valid hexadecimal bytes.");
    }

    const coder = AbiCoder.defaultAbiCoder();
    const params = coder.encode(
        [
            "tuple(address currency0,address currency1,uint24 fee,int24 tickSpacing,address hooks)",
            "int24",
            "int24",
            "uint256",
            "uint128",
            "uint128",
            "address",
            "bytes"
        ],
        [
            [
                normalizedPoolKey.currency0,
                normalizedPoolKey.currency1,
                normalizedPoolKey.fee,
                normalizedPoolKey.tickSpacing,
                normalizedPoolKey.hooks
            ],
            tickLower,
            tickUpper,
            liquidityValue,
            amount0Value,
            amount1Value,
            recipient,
            hookData
        ]
    );

    const unlockData = coder.encode(
        ["bytes", "bytes[]"],
        [MINT_POSITION_ACTION, [params]]
    );

    const positionManagerInterface = new Interface([
        "function modifyLiquidities(bytes unlockData,uint256 deadline) payable"
    ]);

    const data = positionManagerInterface.encodeFunctionData(
        "modifyLiquidities",
        [unlockData, deadlineValue]
    );

    if (typeof data !== "string" || !HEX_BYTES_PATTERN.test(data) || data === "0x") {
        throw new Error("Ethers returned invalid PositionManager calldata.");
    }

    return Object.freeze({
        to: positionManager,
        data,
        value: `0x${transactionValue.toString(16)}`,
        chainId
    });
}
