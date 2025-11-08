'use client'

import { wagmiAdapter, solanaAdapter, projectId } from '@/config'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createAppKit } from '@reown/appkit/react'
import { mainnet, arbitrum, bsc, solana } from '@reown/appkit/networks'
import React, { type ReactNode } from 'react'
import { cookieToInitialState, WagmiProvider, type Config } from 'wagmi'

// Set up queryClient
const queryClient = new QueryClient()

if (!projectId) {
  throw new Error('Project ID is not defined')
}

// Set up metadata
const metadata = {
  name: 'appkit-example',
  description: 'AppKit Example',
  url: 'https://appkitexampleapp.com', // origin must match your domain & subdomain
  icons: ['https://avatars.githubusercontent.com/u/179229932']
}

// Create the modal
const appkitThemeVariables = {
  '--apkt-accent': '#facc15',
  '--apkt-color-mix': '#000000',
  '--apkt-color-mix-strength': '0',
  // optional aliases
  '--w3m-accent-color': '#facc15',
  '--w3m-accent-fill-color': '#000000',
  '--w3m-color-accent': '#facc15',
  '--w3m-color-accent-foreground': '#000000',
  '--wui-color-accent': '#facc15',
  '--wui-color-on-accent': '#000000'
} as Record<string, string>

const modal = createAppKit({
  adapters: [wagmiAdapter, solanaAdapter],
  projectId,
  networks: [mainnet, arbitrum, bsc, solana],
  defaultNetwork: mainnet,
  metadata: metadata,
  themeMode: 'light',
  themeVariables: appkitThemeVariables as any,
  features: {
    analytics: true // Optional - defaults to your Cloud configuration
  }
})

function ContextProvider({ children, cookies }: { children: ReactNode; cookies: string | null }) {
  const initialState = cookieToInitialState(wagmiAdapter.wagmiConfig as Config, cookies)

  return (
    <WagmiProvider config={wagmiAdapter.wagmiConfig as Config} initialState={initialState}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </WagmiProvider>
  )
}

export default ContextProvider