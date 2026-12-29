const POSITION_QUERY = `
    query WalletPositions($owner: String!) {
        positions(
            first: 1000
            where: { owner: $owner }
            orderBy: tokenId
            orderDirection: desc
        ) {
            id
            tokenId
            owner
        }
    }
`;

const POSITION_MANAGER_ABI = [
    "function getPoolAndPositionInfo(uint256 tokenId) view returns ((address currency0,address currency1,uint24 fee,int24 tickSpacing,address hooks) poolKey,uint256 info)",
    "function getPositionLiquidity(uint256 tokenId) view returns (uint128 liquidity)"
];

function normalizeAddress(value) {
    return typeof value === "string" ? value.toLowerCase() : "";
}

function decodeSigned24(value) {
    const number = Number(value & 0xffffffn);
    return number >= 0x800000 ? number - 0x1000000 : number;
}

export function decodePositionInfo(value) {
    const packed = BigInt(value);

    return {
        tickLower: decodeSigned24(packed >> 8n),
        tickUpper: decodeSigned24(packed >> 32n)
    };
}

export async function discoverWalletPositions({
    owner,
    config,
    ethers,
    rpcRequest,
    fetchImpl = fetch
}) {
    const indexerUrl = config?.liquidity?.positionIndexerUrl;
    const managerAddress = config?.liquidity?.positionManager;

    if (
        typeof indexerUrl !== "string" ||
        !/^https:\/\//i.test(indexerUrl) ||
        typeof managerAddress !== "string" ||
        !/^0x[a-fA-F0-9]{40}$/.test(managerAddress)
    ) {
        return {
            status: "not-configured",
            positions: []
        };
    }

    if (
        !owner ||
        !/^0x[a-fA-F0-9]{40}$/.test(owner) ||
        typeof ethers?.Contract !== "function" ||
        typeof rpcRequest !== "function"
    ) {
        throw new Error("Wallet position discovery dependencies are unavailable.");
    }

    const response = await fetchImpl(indexerUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
            query: POSITION_QUERY,
            variables: { owner: owner.toLowerCase() }
        })
    });

    if (!response.ok) {
        throw new Error(`Position indexer request failed (HTTP ${response.status}).`);
    }

    const payload = await response.json();

    if (Array.isArray(payload?.errors) && payload.errors.length > 0) {
        throw new Error("Position indexer returned a GraphQL error.");
    }

    const indexed = payload?.data?.positions;

    if (!Array.isArray(indexed)) {
        throw new Error("Position indexer returned an invalid positions response.");
    }

    const uniqueIds = [...new Set(indexed
        .filter(item =>
            item &&
            normalizeAddress(item.owner) === normalizeAddress(owner) &&
            /^(0|[1-9][0-9]*)$/.test(String(item.tokenId ?? item.id))
        )
        .map(item => String(item.tokenId ?? item.id)))];

    if (uniqueIds.length === 0) {
        return { status: "ready", positions: [] };
    }

    const expected = config.liquidity.poolKey;
    const expectedPool = {
        currency0: normalizeAddress(expected.currency0),
        currency1: normalizeAddress(expected.currency1),
        fee: Number(expected.fee),
        tickSpacing: Number(expected.tickSpacing),
        hooks: normalizeAddress(expected.hooks)
    };

    const positions = await rpcRequest(async provider => {
        const manager = new ethers.Contract(
            managerAddress,
            POSITION_MANAGER_ABI,
            provider
        );

        const results = await Promise.all(uniqueIds.map(async tokenId => {
            try {
                const [details, liquidity] = await Promise.all([
                    manager.getPoolAndPositionInfo(tokenId),
                    manager.getPositionLiquidity(tokenId)
                ]);

                const pool = details.poolKey ?? details[0];
                const info = details.info ?? details[1];

                const matchesPool =
                    normalizeAddress(pool.currency0) === expectedPool.currency0 &&
                    normalizeAddress(pool.currency1) === expectedPool.currency1 &&
                    Number(pool.fee) === expectedPool.fee &&
                    Number(pool.tickSpacing) === expectedPool.tickSpacing &&
                    normalizeAddress(pool.hooks) === expectedPool.hooks;

                if (!matchesPool) return null;

                return {
                    tokenId,
                    liquidity: String(liquidity),
                    ...decodePositionInfo(info)
                };
            } catch {
                return null;
            }
        }));

        return results.filter(Boolean);
    });

    return {
        status: "ready",
        positions
    };
}
export function isCurrentWalletPositionRequest({
    requestId,
    currentRequestId,
    wallet,
    requestedAddress
}) {
    return (
        requestId === currentRequestId &&
        wallet?.connected === true &&
        wallet?.correctNetwork === true &&
        normalizeAddress(wallet.address) !== "" &&
        normalizeAddress(wallet.address) === normalizeAddress(requestedAddress)
    );
}
