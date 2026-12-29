// Convert a positive integer to a compact decimal representation without
// first coercing the full BigInt value to Number.
function getLeadingDigits(value, precision = 18) {
    const digits = value.toString();
    const length = Math.min(digits.length, precision);

    return {
        value: Number(digits.slice(0, length)),
        exponent: digits.length - length
    };
}

export function calculateTokenPrice(
    sqrtPriceX96,
    decimals0,
    decimals1
) {
    let sqrtPrice;

    try {
        sqrtPrice = BigInt(sqrtPriceX96);
    } catch {
        throw new Error("Invalid pool square root price.");
    }

    const maxSqrtPrice = (1n << 160n) - 1n;

    if (sqrtPrice <= 0n || sqrtPrice > maxSqrtPrice) {
        throw new Error("Invalid pool square root price.");
    }

    if (
        !Number.isSafeInteger(decimals0) ||
        !Number.isSafeInteger(decimals1) ||
        decimals0 < 0 ||
        decimals1 < 0 ||
        decimals0 > 255 ||
        decimals1 > 255
    ) {
        throw new Error("Invalid token decimal values.");
    }

    const numerator = sqrtPrice * sqrtPrice;
    const denominator = 1n << 192n;

    const leadingNumerator = getLeadingDigits(numerator);
    const leadingDenominator = getLeadingDigits(denominator);

    const mantissa =
        leadingNumerator.value / leadingDenominator.value;

    const exponent =
        leadingNumerator.exponent -
        leadingDenominator.exponent +
        decimals0 -
        decimals1;

    const price = Number(`${mantissa}e${exponent}`);

    if (!Number.isFinite(price) || price <= 0) {
        throw new Error(
            "Unable to calculate the pool token price."
        );
    }

    return price;
}
