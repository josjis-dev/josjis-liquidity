
# josjis Liquidity Center

Official josjis Liquidity Center for the Polygon network.

The josjis Liquidity Center is a web application for accessing and monitoring liquidity pool information within the josjis ecosystem.

- Website: https://liquidity.josjis.dev/
- Main Website: https://josjis.dev/
- Network: Polygon Mainnet

---

## 1. Overview

The josjis Liquidity Center provides a centralized interface for the josjis liquidity ecosystem.

It integrates with the official josjis Web3 infrastructure instead of maintaining a separate wallet connection system or duplicating shared configuration.

The application is built with HTML, CSS, and JavaScript ES modules and is deployed through GitHub Pages.

## 2. Features

### Available Integration

- Liquidity Center dashboard interface.
- Polygon Mainnet configuration.
- Wallet integration through josjis Web3 Core.
- Centralized application configuration.
- Liquidity pool configuration validation.
- On-chain pool reserve and TVL reading through the configured Reserve Lens.
- Pool search and filtering interface.
- Wallet connection and network status.
- Shared josjis header and footer.
- Responsive desktop and mobile layout.
- Dedicated liquidity diagnostic page.

### Development Status

The current implementation supports reading reserve information for the configured liquidity pool when the on-chain request succeeds.

The following functionality is not yet fully implemented:

- Multi-pool discovery and indexing.
- Trading volume indexing.
- Active liquidity provider indexing.
- Wallet liquidity position indexing through a configured Uniswap v4-compatible GraphQL indexer, with position details verified on-chain.
- External Uniswap v4 interface links for creating and managing liquidity positions.

The dashboard must not present unavailable data as verified statistics. A configured pool does not automatically mean that its on-chain activity or liquidity position data has been verified.

Transaction functionality must be implemented and tested before being enabled.

## 3. Network

| Property | Value |
|---|---|
| Network | Polygon Mainnet |
| Chain ID | 137 |
| Chain Hex | `0x89` |
| Native Currency | POL |
| Explorer | https://polygonscan.com/ |

The application is configured for Polygon Mainnet.

## 4. Liquidity Pool Configuration

The application is designed around the following liquidity pool configuration:

| Property | Configuration |
|---|---|
| Token Pair | JJS / USDT0 |
| Protocol | Uniswap V4 |
| Fee | 0.25% |
| Tick Spacing | 25 |
| Network | Polygon Mainnet |

The following parameters are managed through the central josjis configuration:

- Pool Manager address.
- Reserves Lens address.
- Expected Pool ID.
- Currency addresses.
- Pool fee.
- Tick spacing.
- Hooks address.

The application validates these parameters before using them.

The central configuration is the source of truth. Contract addresses and pool parameters must not be duplicated in application files. Wallet position discovery additionally expects `liquidity.positionManager` and `liquidity.positionIndexerUrl` to be supplied by the central configuration. The indexer must expose the Uniswap v4 `positions` entity with `owner`, `tokenId`, and `id` fields. Position pool keys and liquidity are re-read from the configured PositionManager through the shared RPC service; indexer records are not treated as authoritative for live position state.

## 5. Architecture

The application integrates with the centralized josjis infrastructure.

| Component | Source |
|---|---|
| Configuration Loader | https://code.josjis.dev/config/config-loader.js |
| Central Configuration | https://code.josjis.dev/config/app-config.json |
| Registry Module | https://code.josjis.dev/core/public/registry.js |
| RPC Module | https://code.josjis.dev/core/public/rpc.js |
| Wallet Module | https://code.josjis.dev/core/public/wallet.js |
| Transaction Module | https://code.josjis.dev/core/public/transaction.js |
| Shared Header | https://code.josjis.dev/components/header.js |
| Shared Footer | https://code.josjis.dev/components/footer.js |
| Shared Layout Styles | https://code.josjis.dev/css/shared-layout.css |
| Central Navigation and Favicon Configuration | `config.app`, `config.social`, and `config.appKit.metadata.icons` from the central configuration |

### Integration Principles

- Use the central configuration as the source of truth.
- Import only the required Web3 Core public modules.
- Use the central Wallet Broker hosted at `code.josjis.dev` for connect, disconnect, and session reads.
- Receive only sanitized wallet session snapshots; never transfer provider or signer objects across origins.
- Keep liquidity reads on the configured shared RPC infrastructure.
- Route future liquidity transactions through the central broker after transaction operations are implemented and browser-tested.
- Use the centralized RPC infrastructure.
- Reuse the central header and footer.
- Do not initialize a local AppKit wallet or a local transaction provider.
- Avoid duplicating RPC configuration.
- Avoid hardcoding contract addresses and pool parameters.
- Do not silently replace missing or invalid configuration with fallback addresses.

## 6. Repository Structure

```text
josjis-liquidity/
├── .github/
│   └── workflows/
│       ├── update-tree.yml
│       └── validate-wallet-broker.yml
├── assets/
│   ├── css/
│   │   └── liquidity.css
│   └── js/
│       ├── components.js
│       ├── liquidity-math.js
│       ├── liquidity-pool-status.js
│       ├── liquidity-position-discovery.js
│       ├── liquidity.js
│       └── wallet-bridge.js
├── test/
│   ├── liquidity-math-test.html
│   ├── liquidity-pool-status-test.html
│   ├── liquidity-position-discovery-test.html
│   └── liquidity-test.html
├── tests/
│   └── automated regression tests
├── CNAME
├── README.md
├── index.html
└── tree.txt
```

### Main Files

| File | Responsibility |
|---|---|
| `index.html` | Main application interface and external Uniswap links |
| `assets/js/liquidity.js` | Application initialization, pool validation, reserve reading, statistics, and wallet integration |
| `assets/js/components.js` | Shared layout and notification integration |
| `assets/js/liquidity-math.js` | Liquidity price and reserve calculations |
| `assets/js/liquidity-pool-status.js` | Pool activity status helpers |
| `assets/js/liquidity-position-discovery.js` | Wallet position discovery and on-chain position reads |
| `assets/js/wallet-bridge.js` | Central wallet broker integration |
| `assets/css/liquidity.css` | Liquidity application styling |
| `test/` | Browser-based diagnostic and regression pages |
| `tests/` | Automated Node.js tests |
| `CNAME` | Custom domain configuration |
| `tree.txt` | Generated repository structure |
| `.github/workflows/` | Repository maintenance and validation workflows |
| `README.md` | Project documentation |

The central header and footer are loaded through `components.js`. The application delegates liquidity creation and position management to the external Uniswap interface; it does not maintain a local Uniswap transaction encoder.

## 7. Liquidity Functionality

The application is designed to support:

- Pool identification and configuration validation.
- On-chain reserve monitoring.
- TVL calculation for the configured pool.
- Wallet connection and network status.
- Liquidity pool information display.
- Wallet liquidity position monitoring.
- Adding liquidity.
- Removing liquidity.

### Current Data Availability

| Data | Status |
|---|---|
| Configured Pool | Available |
| On-chain Reserves | Read through Reserve Lens |
| Pool TVL | Calculated when reserve data is available |
| Configured Pool Count | One configured pool |
| Trading Volume | Not indexed |
| Active Providers | Not indexed |
| Wallet Positions | Requires configured Polygon indexer and PositionManager settings |
| Add Liquidity | Opens the Uniswap v4 position creation interface |
| Remove Liquidity | Opens Uniswap positions for user-managed positions |

TVL is calculated from the configured pool's reserve amounts and on-chain pool price. It represents the configured pool only and must not be interpreted as the total TVL of multiple pools.

Transaction-related functionality must only be enabled after the following have been implemented and verified:

1. Correct smart contract integration.
2. Verified contract ABIs.
3. Token approval handling.
4. Transaction parameter validation.
5. Wallet signature and transaction submission.
6. Transaction receipt verification.
7. Error handling and transaction status updates.

An interface button alone does not establish that a transaction is operational.

## 8. Diagnostic Testing

The project includes a dedicated diagnostic page:

https://liquidity.josjis.dev/test/liquidity-test.html

The diagnostic page checks:

- Central configuration loading.
- Network configuration.
- Liquidity pool parameters.
- Web3 Core module availability.
- Wallet API availability.
- Wallet session snapshot.
- Production HTML structure.
- Shared header integration.
- Shared footer integration.

### Running Diagnostics

1. Open the diagnostic URL.
2. Press Run All Tests.
3. Review the test results.
4. Use Connect Wallet to test wallet connection.
5. Use Open Network Selection to test network selection.
6. Press Copy Test Results to copy the JSON report.

The diagnostic page does not execute liquidity transactions.

The deterministic liquidity math regression tests are available at:

https://liquidity.josjis.dev/test/liquidity-math-test.html

These tests cover sqrtPriceX96 conversion, token decimal adjustment, large integer inputs, and invalid input rejection.

Wallet position decoding regression tests are available at:

https://liquidity.josjis.dev/test/liquidity-position-discovery-test.html

These tests cover signed tick decoding from the packed Uniswap v4 PositionInfo value. Live wallet discovery requires the central indexer and PositionManager configuration.

Pool activity status regression tests are available at:

https://liquidity.josjis.dev/test/liquidity-pool-status-test.html

The pool filter marks a pool active only when a successful live reserve read reports positive effective reserves. A successful read with zero reserves is inactive; missing, invalid, or failed reserve data remains unverified.

A successful diagnostic report confirms the tested integration checks only. It does not guarantee that adding or removing liquidity is operational.

## 9. Security Principles

The project follows these principles:

- Never request or store private keys or seed phrases.
- Use the official Polygon network configuration.
- Validate contract addresses before interacting with contracts.
- Validate pool parameters before using them.
- Require wallet authorization for transactions.
- Verify transaction parameters before submission.
- Handle transaction errors explicitly.
- Do not fabricate TVL, trading volume, pool counts, or provider statistics.
- Never silently substitute invalid contract addresses.

## 10. Development and Deployment

### Technology Stack

- HTML5
- CSS3
- JavaScript ES Modules
- ethers.js through centralized josjis Web3 infrastructure
- Reown AppKit through centralized wallet integration
- GitHub Pages

### Production Domain

https://liquidity.josjis.dev/

The current frontend architecture does not require a separate application backend.

### Configuration Changes

Changes to network settings, contract addresses, and liquidity pool parameters should be made in the central josjis configuration.

Do not duplicate these values inside application files unless a specific implementation requires a validated local representation.

## 11. Risk Disclosure

Providing liquidity involves risks, including:

- Impermanent loss.
- Token price volatility.
- Smart contract vulnerabilities.
- Liquidity changes.
- Transaction fees.
- Network congestion.
- Potential loss of deposited assets.

Always verify pool information, token addresses, and transaction details before interacting with smart contracts.

## 12. Official Links

- [josjis Website](https://josjis.dev/)
- [Liquidity Center](https://liquidity.josjis.dev/)
- [Polygon Explorer](https://polygonscan.com/)
- [X](https://x.com/JosJisToken)
- [Telegram](https://t.me/josjis_token)
- [TikTok](https://www.tiktok.com/@JosJisToken)

---

**josjis**

One token. One community. Many possibilities.


## Add Liquidity Transaction Readiness

The central wallet adapter exposes a narrowly scoped `requestTransaction(transaction)`
method that delegates to the central Wallet Broker `sendTransaction` operation.
It does not expose a provider or signer to this application.

The Add Liquidity action currently performs a prerequisite check and remains blocked
unless all of the following are available:

- A verified Uniswap v4 PositionManager address in central configuration.
- A reviewed PositionManager ABI registered in `josjis-code`.
- The central Wallet Broker transaction adapter.

Passing this prerequisite check is not sufficient to execute a liquidity operation.
A reviewed Uniswap v4 action encoder, token approval sequence, slippage/deadline
validation, simulation or equivalent preflight, and transaction receipt verification
must also be implemented and tested before Add Liquidity can be enabled.

No PositionManager address or ABI is guessed or added by this change. Existing
liquidity positions and read-only reserve functionality remain unchanged.


## Uniswap v4 mint encoder validation

The mint calldata builder validates the pool fee mode, tick bounds, tick-spacing alignment, non-zero liquidity, token amount maxima, deadline, and hexadecimal hook data before encoding a single `MINT_POSITION` action. Static LP fees are limited to the Uniswap v4 static-fee range; the dynamic-fee flag is accepted explicitly.

The encoder is deliberately not a quote engine and does not calculate liquidity, token amounts, price impact, slippage, or approvals. Its output must only be populated from a separately reviewed quote and submitted through the central Wallet Broker after the call payload has been independently verified against the deployed PositionManager implementation. Unit tests use injected ABI interfaces and do not constitute a live Polygon or deployed-contract integration test.


## External Liquidity Management

Liquidity Center does not construct or submit Uniswap transactions. The action links open the Uniswap web application in a separate tab:

- Open the configured pool: `https://app.uniswap.org/explore/pools/{network}/{poolId}`; the Add Liquidity link builds this URL from `network.rpcNetwork` and `liquidity.expectedPoolId` in the central configuration.
- Manage positions: https://app.uniswap.org/positions

The Add Liquidity link opens the configured JJS/USDT0 Uniswap v4 pool detail page using the central Pool ID. Users must still verify the Polygon network, token pair, pool settings, price range, amounts, approvals, and transaction details in Uniswap before signing. The pool link does not itself create a position or guarantee that Uniswap will offer a supported add-liquidity flow for the pool. Uniswap availability and supported routes may change independently of this application.

The josjis Liquidity Center remains a read-only dashboard for its configured pool and wallet session status. It does not receive transaction authority from Uniswap, and it does not verify transactions initiated on the external application.
