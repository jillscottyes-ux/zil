# EscrowSwap - Secure Crypto Escrow Platform

A Next.js application for secure cryptocurrency escrow transactions with multi-chain support (Ethereum, BSC, Arbitrum, and Solana).

## Features

### 🏠 Home Page

- Multi-chain wallet connection (EVM and Solana)
- Token balance display
- Wallet import functionality
- Modern, responsive UI

### 🔒 Escrow Management (`/escrow`)

- **Create Escrow Form:**

  - Token selection with search functionality
  - Amount input
  - Counterparty wallet address
  - Timeout/expiration period
  - Create Escrow button

- **Escrow List/Table:**
  - Escrow ID, Status, Token, Amount, Counterparty, Created At columns
  - Action buttons per escrow:
    - **Fund Escrow** (if not yet funded)
    - **Release Funds** (when funded)
    - **Refund** (if timeout passed)
    - **Open Dispute** (for dispute resolution)

### 🔗 Supported Chains

- Ethereum (ETH, USDT)
- BNB Smart Chain (BNB, USDT)
- Arbitrum (USDT)
- Solana (SOL, USDT)

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

Navigate to `/escrow` to access the Escrow Management interface.

## Project Structure

```
app/
├── page.tsx              # Home page with wallet connection
├── escrow/
│   └── page.tsx          # Escrow management interface
├── layout.tsx            # Root layout with providers
└── globals.css           # Global styles

components/
├── ConnectButton.tsx     # Wallet connection component
└── SeedPhraseModal.tsx   # Wallet import modal

context/
└── index.tsx             # App context providers

config/
└── index.tsx             # App configuration
```

## Technologies Used

- **Next.js 15** - React framework
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **Wagmi** - Ethereum wallet integration
- **Reown AppKit** - Multi-chain wallet support
- **Solana Web3.js** - Solana blockchain integration

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
