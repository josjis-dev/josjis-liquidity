josjis Liquidity Center

Official josjis Liquidity Center for the Polygon network.

The josjis Liquidity Center is a web application for accessing and monitoring liquidity pool information within the josjis ecosystem.

Website: https://liquidity.josjis.dev/

Main Website: https://josjis.dev/

---

1. Overview

The project provides a centralized interface for the josjis liquidity ecosystem.

It integrates with the official josjis Web3 infrastructure instead of maintaining a separate wallet connection system or duplicating shared configuration.

The application is built with HTML, CSS, and JavaScript ES modules and is deployed through GitHub Pages.

2. Features

Current application interface and integration:

- Liquidity Center dashboard.
- Polygon Mainnet integration.
- Wallet connection through josjis Web3 Core.
- Centralized application configuration.
- Liquidity pool configuration validation.
- Pool search and filtering interface.
- Wallet liquidity position interface.
- Shared josjis header and footer.
- Responsive desktop and mobile layout.
- Dedicated liquidity diagnostic test page.

Important: The presence of an interface does not mean that its underlying functionality is fully implemented. Actual liquidity transactions must be implemented and verified separately.

3. Network

Property| Value
Network| Polygon Mainnet
Chain ID| 137
Chain Hex| "0x89"
Native Currency| POL
Explorer| https://polygonscan.com/

The application is configured for Polygon Mainnet.

4. Liquidity Pool

The central configuration defines the liquidity pool parameters.

Property| Configuration
Token Pair| JJS / USDT0
Protocol| Uniswap V4
Fee| 0.25%
Tick Spacing| 25
Network| Polygon Mainnet

The following values are managed through the central configuration:

- Pool Manager address.
- Reserves Lens address.
- Expected Pool ID.
- Currency addresses.
- Pool fee.
- Tick spacing.
- Hooks address.

The application must validate these parameters before using them.

The README intentionally does not maintain separate contract-address copies. The central configuration is the source of truth.

5. Architecture

The application uses the centralized josjis infrastructure.

Component| Source
Configuration Loader| "https://josjis.dev/config/config-loader.js"
Central Configuration| "https://josjis.dev/config/app-config.json"
Web3 Core| "https://josjis.dev/assets/js/core/index.js"
Shared Header| "https://josjis.dev/assets/js/header.js"
Shared Footer| "https://josjis.dev/assets/js/footer.js"
Shared Styles| "https://josjis.dev/assets/css/shared-layout.css"

Integration Principles

- Use the central configuration as the source of truth.
- Use the shared Web3 Core for wallet and blockchain operations.
- Use the shared header and footer.
- Avoid duplicating RPC configuration.
- Avoid hardcoding contract addresses and pool parameters.
- Do not silently replace missing or invalid configuration with fallback addresses.

6. Repository Structure

josjis-liquidity/
├── .github/
│   └── workflows/
├── test/
│   └── liquidity-test.html
├── assets/
│   ├── css/
│   │   ├── liquidity.css
│   │   └── shared-layout.css
│   └── js/
│       ├── app.js
│       ├── components.js
│       └── header.js
├── CNAME
├── README.md
└── index.html

Main Files

File| Responsibility
"index.html"| Main application interface
"assets/js/app.js"| Application initialization and integration
"assets/js/components.js"| Shared layout and notification integration
"assets/js/header.js"| Header-related application integration
"assets/css/liquidity.css"| Liquidity application styling
"assets/css/shared-layout.css"| Shared layout styling
"test/liquidity-test.html"| Integration and diagnostic testing
"README.md"| Project documentation

7. Liquidity Functionality

The application interface is designed to support the following areas:

- Pool discovery and identification.
- Pool configuration validation.
- Liquidity information monitoring.
- Wallet liquidity position monitoring.
- Adding liquidity.
- Removing liquidity.

Transaction-related functionality must only be enabled after the following have been implemented and verified:

1. Correct smart contract integration.
2. Verified contract ABIs.
3. Token approval handling.
4. Transaction parameter validation.
5. Wallet signature and transaction submission.
6. Transaction receipt verification.
7. Error handling and transaction status updates.

An interface button alone does not establish that a transaction is operational.

8. Diagnostic Testing

The project includes a dedicated diagnostic page:

https://liquidity.josjis.dev/test/liquidity-test.html

The test page checks:

- Central configuration loading.
- Network configuration.
- Liquidity pool parameters.
- Web3 Core module availability.
- Wallet API availability.
- Wallet session snapshot.
- Production HTML structure.
- Shared header integration.
- Shared footer integration.

Running Diagnostics

1. Open the diagnostic URL.
2. Press Run All Tests.
3. Review the test results.
4. Use Connect Wallet to test wallet connection.
5. Use Open Network Selection to test network selection.
6. Press Copy Test Results to copy the JSON report.

The diagnostic page does not execute liquidity transactions.

A successful diagnostic report confirms the tested integration checks only. It does not guarantee that adding or removing liquidity is operational.

9. Security Principles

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

10. Development

The project uses:

- HTML5
- CSS3
- JavaScript ES Modules
- ethers.js through the centralized josjis Web3 infrastructure
- Reown AppKit through the centralized wallet integration
- GitHub Pages

Deployment

The application is deployed through GitHub Pages.

Production domain:

https://liquidity.josjis.dev/

The current frontend architecture does not require a separate application backend.

Configuration Changes

Changes to network settings, contract addresses, and liquidity pool parameters should be made in the central josjis configuration.

Do not duplicate these values inside application files unless a specific implementation requires a validated local representation.

11. Risk Disclosure

Providing liquidity involves risks, including:

- Impermanent loss.
- Token price volatility.
- Smart contract vulnerabilities.
- Liquidity changes.
- Transaction fees.
- Network congestion.
- Potential loss of deposited assets.

Always verify pool information, token addresses, and transaction details before interacting with smart contracts.

12. Official Links

- Website: https://josjis.dev/
- Liquidity Center: https://liquidity.josjis.dev/
- Polygon Explorer: https://polygonscan.com/
- X: https://x.com/JosJisToken
- Telegram: https://t.me/josjis_token
- TikTok: https://www.tiktok.com/@JosJisToken

---

josjis

One token. One community. Many possibilities.
