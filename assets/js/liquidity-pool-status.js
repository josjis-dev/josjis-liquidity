export function getPoolActivityStatus(poolData) {
    if (!poolData || typeof poolData !== "object") {
        return "unverified";
    }

    const jjsAmount = Number(poolData.jjsAmount);
    const usdtAmount = Number(poolData.usdtAmount);

    if (
        !Number.isFinite(jjsAmount) ||
        !Number.isFinite(usdtAmount) ||
        jjsAmount < 0 ||
        usdtAmount < 0
    ) {
        return "unverified";
    }

    return jjsAmount > 0 || usdtAmount > 0
        ? "active"
        : "inactive";
}
