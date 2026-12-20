josjis-liquidity

Official josjis Liquidity Center on Polygon.

The josjis Liquidity Center is a web application designed to provide access to liquidity pool information and liquidity management features within the josjis ecosystem.

Website: https://liquidity.josjis.dev/

Main Website: https://josjis.dev/

Features

- Liquidity Center interface.
- Polygon network integration.
- Wallet connection through the centralized josjis Web3 Core.
- Centralized application configuration.
- Liquidity pool configuration validation.
- Pool search and filtering interface.
- Wallet liquidity position interface.
- Shared josjis header and footer.
- Responsive layout for desktop and mobile devices.

Network

Property| Value
Network| Polygon Mainnet
Chain ID| 137
Chain Hex| 0x89
Native Currency| POL
Explorer| https://polygonscan.com/

Architecture

This application uses the centralized josjis infrastructure.

- Configuration: "https://josjis.dev/config/config-loader.js"
- Web3 Core: "https://josjis.dev/assets/js/core/index.js"
- Shared Header: "https://josjis.dev/assets/js/header.js"
- Shared Footer: "https://josjis.dev/assets/js/footer.js"
- Shared Styles: "https://josjis.dev/assets/css/shared-layout.css"

The application does not maintain separate copies of the central Web3 configuration.

Repository Structure

```text
josjis-liquidity/
├── CNAME
├── README.md
├── index.html
└── assets/
├── css/
│   ├── liquidity.css
│   └── shared-layout.css
└── js/
├── app.js
├── components.js
└── header.js
```

Application Configuration

The application reads its configuration from the central josjis configuration system.

Liquidity-related settings include:

- Polygon chain ID.
- Pool Manager address.
- Reserves Lens address.
- Expected Pool ID.
- Pool currencies.
- Pool fee.
- Tick spacing.
- Pool hooks.

Contract addresses and pool parameters must be validated before they are used.

The application must not silently replace missing or invalid contract addresses with fallback values.

Liquidity Features

The interface is designed to support:

- Liquidity pool discovery.
- Pool information monitoring.
- Wallet liquidity position monitoring.
- Adding liquidity.
- Removing liquidity.

Actual transaction functionality must only be enabled after the relevant contracts, ABIs, transaction flows, and on-chain validations have been implemented and tested.

Displaying an interface does not mean that a liquidity transaction is currently available.

Security Principles

- Use the official Polygon network.
- Validate contract addresses and pool configuration.
- Never request or store wallet private keys or seed phrases.
- Require wallet confirmation for transactions.
- Verify transaction parameters before submission.
- Do not fabricate TVL, trading volume, pool counts, or liquidity provider statistics.
- Do not silently substitute contract addresses.

Development

This project uses static HTML, CSS, and JavaScript ES modules.

It is deployed through GitHub Pages using the custom domain:

https://liquidity.josjis.dev/

No separate application backend is required for the current frontend architecture.

Risk Notice

Providing liquidity may involve risks, including impermanent loss, price volatility, smart contract vulnerabilities, and changes in pool liquidity.

Always verify pool information and transaction details before interacting with smart contracts.

Official Links

- Website: https://josjis.dev/
- Liquidity Center: https://liquidity.josjis.dev/
- X: https://x.com/JosJisToken
- Telegram: https://t.me/josjis_token
- TikTok: https://www.tiktok.com/@JosJisToken

---

josjis

One token. One community. Many possibilities.
