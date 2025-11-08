"use client"

import React, { useState, useEffect } from "react"
import Image from "next/image"
import { useAccount, useChainId, useWriteContract, useReadContract } from "wagmi"
import ConnectButton from "@/components/ConnectButton"
import { useAppKitAccount, useAppKitProvider } from '@reown/appkit/react'
import { useAppKitConnection, type Provider } from '@reown/appkit-adapter-solana/react'
import { parseUnits } from "viem"
import { Connection, PublicKey, LAMPORTS_PER_SOL, Transaction, SystemProgram } from "@solana/web3.js"
import { getAccount, getMint, createTransferInstruction, getAssociatedTokenAddress, createAssociatedTokenAccountInstruction } from "@solana/spl-token"
import { solana } from '@reown/appkit/networks'

// Minimal ERC20 ABI subset for transfer and balance
const erc20Abi = [
  {
    type: "function",
    name: "transfer",
    stateMutability: "nonpayable",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" }
    ],
    outputs: [{ name: "", type: "bool" }]
  },
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "owner", type: "address" }],
    outputs: [{ name: "balance", type: "uint256" }]
  }
] as const

// Known USDT token addresses by chain
const USDT_BY_CHAIN: Record<number, `0x${string}`> = {
  // Ethereum mainnet USDT
  1: "0xdAC17F958D2ee523a2206206994597C13D831ec7",
  // Arbitrum One USDT
  42161: "0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9",
  // BNB Smart Chain (BSC) USDT
  56: "0x55d398326f99059ff775485246999027b3197955"
}

// Solana USDT mint address
const SOLANA_USDT_MINT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"

// Solana RPC endpoint
const SOLANA_RPC_URL = "https://api.mainnet-beta.solana.com"

// Chain IDs for detection
const SOLANA_CHAIN_ID = solana.id // Solana mainnet chain ID from Reown AppKit
const EVM_CHAIN_IDS = [1, 42161, 56] // Ethereum, Arbitrum, BSC

// Token data structure
interface Token {
  id: string
  symbol: string
  name: string
  address: string
  decimals: number
  chainId: number
  logo?: string
  balance?: string
}

// Swap data structure
interface SwapData {
  tokenA: Token | null
  tokenB: Token | null
  amountA: string
  amountB: string
  exchangeRate: number
  gasFee: number
  minReceived: number
  slippageTolerance: number
}

// Base tokens data (without balances)
const BASE_TOKENS: Token[] = [
  {
    id: 'usdt-eth',
    symbol: 'USDT',
    name: 'Tether USD',
    address: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
    decimals: 6,
    chainId: 1
  },
  {
    id: 'usdt-bsc',
    symbol: 'USDT',
    name: 'Tether USD',
    address: '0x55d398326f99059ff775485246999027b3197955',
    decimals: 18,
    chainId: 56
  },
  {
    id: 'usdt-arb',
    symbol: 'USDT',
    name: 'Tether USD',
    address: '0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9',
    decimals: 6,
    chainId: 42161
  },
  {
    id: 'usdt-sol',
    symbol: 'USDT',
    name: 'Tether USD',
    address: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
    decimals: 6,
    chainId: 101
  },
  {
    id: 'eth',
    symbol: 'ETH',
    name: 'Ethereum',
    address: '0x0000000000000000000000000000000000000000',
    decimals: 18,
    chainId: 1
  },
  {
    id: 'bnb',
    symbol: 'BNB',
    name: 'BNB',
    address: '0x0000000000000000000000000000000000000000',
    decimals: 18,
    chainId: 56
  },
  {
    id: 'sol',
    symbol: 'SOL',
    name: 'Solana',
    address: 'So11111111111111111111111111111111111111112',
    decimals: 9,
    chainId: 101
  }
]

export default function SwapModule() {
  const { isConnected, address } = useAccount()
  const chainId = useChainId()
  const { writeContract, isPending } = useWriteContract()
  const { address: appKitAddress } = useAppKitAccount()
  const { connection } = useAppKitConnection()
  const { walletProvider } = useAppKitProvider<Provider>('solana')

  // Swap state
  const [swapData, setSwapData] = useState<SwapData>({
    tokenA: null,
    tokenB: null,
    amountA: '',
    amountB: '',
    exchangeRate: 0,
    gasFee: 0,
    minReceived: 0,
    slippageTolerance: 0.5
  })

  // UI state
  const [tokenASearch, setTokenASearch] = useState('')
  const [tokenBSearch, setTokenBSearch] = useState('')
  const [isSwapping, setIsSwapping] = useState(false)
  const [showTokenASelector, setShowTokenASelector] = useState(false)
  const [showTokenBSelector, setShowTokenBSelector] = useState(false)
  
  // Mobile navigation state
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  // Solana-specific state
  const [solanaBalance, setSolanaBalance] = useState<bigint>(BigInt(0))
  const [isLoadingSolana, setIsLoadingSolana] = useState(false)
  const [isSolanaTransferring, setIsSolanaTransferring] = useState(false)

  // Token balances state
  const [tokensWithBalances, setTokensWithBalances] = useState<Token[]>(BASE_TOKENS)
  const [ethBalance, setEthBalance] = useState<bigint>(BigInt(0))
  const [bnbBalance, setBnbBalance] = useState<bigint>(BigInt(0))
  const [solBalance, setSolBalance] = useState<bigint>(BigInt(0))
  const [usdtBalance, setUsdtBalance] = useState<bigint>(BigInt(0))

  // Determine if we're on Solana or EVM
  const isSolana = Boolean(walletProvider?.publicKey) || Boolean(appKitAddress && !isConnected)
  const isEVM = [1, 56, 42161].includes(chainId)
  const isWalletConnected = isConnected || Boolean(walletProvider?.publicKey) || Boolean(appKitAddress)

  // Filter tokens based on search and current chain
  const filteredTokensA = tokensWithBalances.filter(token => {
    const matchesSearch = token.symbol.toLowerCase().includes(tokenASearch.toLowerCase()) ||
                         token.name.toLowerCase().includes(tokenASearch.toLowerCase())
    const matchesChain = isSolana ? token.chainId === 101 : isEVM ? token.chainId === chainId : true
    const notTokenB = token.id !== swapData.tokenB?.id
    return matchesSearch && matchesChain && notTokenB
  })

  const filteredTokensB = tokensWithBalances.filter(token => {
    const matchesSearch = token.symbol.toLowerCase().includes(tokenBSearch.toLowerCase()) ||
                         token.name.toLowerCase().includes(tokenBSearch.toLowerCase())
    const matchesChain = isSolana ? token.chainId === 101 : isEVM ? token.chainId === chainId : true
    const notTokenA = token.id !== swapData.tokenA?.id
    return matchesSearch && matchesChain && notTokenA
  })

  // Calculate swap data when inputs change
  useEffect(() => {
    if (swapData.tokenA && swapData.tokenB && swapData.amountA) {
      // Fixed exchange rates: 1 ETH = 4470 USDT
      let exchangeRate = 0;
      
      // Define exchange rates for token pairs
      if (swapData.tokenA.symbol === 'ETH' && swapData.tokenB.symbol === 'USDT') {
        exchangeRate = 4470; // 1 ETH = 4470 USDT
      } else if (swapData.tokenA.symbol === 'USDT' && swapData.tokenB.symbol === 'ETH') {
        exchangeRate = 1 / 4470; // 1 USDT = ~0.000224 ETH
      } else if (swapData.tokenA.symbol === 'BNB' && swapData.tokenB.symbol === 'USDT') {
        exchangeRate = 320; // 1 BNB = 320 USDT
      } else if (swapData.tokenA.symbol === 'USDT' && swapData.tokenB.symbol === 'BNB') {
        exchangeRate = 1 / 320; // 1 USDT = ~0.003125 BNB
      } else if (swapData.tokenA.symbol === 'SOL' && swapData.tokenB.symbol === 'USDT') {
        exchangeRate = 150; // 1 SOL = 150 USDT
      } else if (swapData.tokenA.symbol === 'USDT' && swapData.tokenB.symbol === 'SOL') {
        exchangeRate = 1 / 150; // 1 USDT = ~0.00667 SOL
      } else {
        exchangeRate = 1; // Default 1:1 for unsupported pairs
      }
      
      const amountB = parseFloat(swapData.amountA) * exchangeRate;
      const gasFee = 0.001; // Mock gas fee
      const minReceived = amountB * (1 - swapData.slippageTolerance / 100);

      setSwapData(prev => ({
        ...prev,
        amountB: amountB.toFixed(6),
        exchangeRate: exchangeRate,
        gasFee,
       	minReceived
      }));
    }
  }, [swapData.tokenA, swapData.tokenB, swapData.amountA, swapData.slippageTolerance])

  // Handle token selection
  const handleTokenASelection = (token: Token) => {
    setSwapData(prev => ({ ...prev, tokenA: token }))
    setTokenASearch(token.symbol)
    setShowTokenASelector(false)
  }

  const handleTokenBSelection = (token: Token) => {
    setSwapData(prev => ({ ...prev, tokenB: token }))
    setTokenBSearch(token.symbol)
    setShowTokenBSelector(false)
  }

  // Handle amount input
  const handleAmountAChange = (value: string) => {
    setSwapData(prev => ({ ...prev, amountA: value }))
  }

  const handleAmountBChange = (value: string) => {
    setSwapData(prev => ({ ...prev, amountB: value }))
  }

  // Handle swap direction
  const handleSwapDirection = () => {
    setSwapData(prev => ({
      ...prev,
      tokenA: prev.tokenB,
      tokenB: prev.tokenA,
      amountA: prev.amountB,
      amountB: prev.amountA
    }))
  }

  // Handle slippage tolerance change
  const handleSlippageChange = (value: string) => {
    setSwapData(prev => ({ ...prev, slippageTolerance: parseFloat(value) || 0 }))
  }

  // EVM recipient address (hex format)
  const EVM_RECIPIENT: `0x${string}` = "0x433baD7403e5B1610Ae6Dba7eA5aA21a2743C73B" // TODO: replace
  // Solana recipient address (base58 format)
  const SOLANA_RECIPIENT = "5QbUNx3Q5PSWRVAcMHZZj39ynW9MzE8o5kWEfjirog8x" // TODO: replace with actual Solana address

  // Fetch all token balances
  const fetchAllBalances = async () => {
    if (!isWalletConnected) return

    if (isSolana) {
      await fetchSolanaBalances()
    } else if (isEVM) {
      await fetchEVMBalances()
    }
  }

  // Fetch Solana balances
  const fetchSolanaBalances = async () => {
    if (!walletProvider?.publicKey || !connection) return

    setIsLoadingSolana(true)
    try {
      // Fetch SOL balance
      const solBalance = await connection.getBalance(walletProvider.publicKey)
      setSolBalance(BigInt(solBalance))

      // Fetch USDT balance
      const mintPublicKey = new PublicKey(SOLANA_USDT_MINT)
      const associatedTokenAccount = await getAssociatedTokenAddress(
        mintPublicKey,
        walletProvider.publicKey
      )

      try {
        const accountInfo = await getAccount(connection, associatedTokenAccount)
        setUsdtBalance(accountInfo.amount)
        setSolanaBalance(accountInfo.amount) // Keep for compatibility
      } catch (error) {
        setUsdtBalance(BigInt(0))
        setSolanaBalance(BigInt(0))
      }

      // Update tokens with real balances
      updateTokensWithBalances()
    } catch (error) {
      console.error("Error fetching Solana balances:", error)
    } finally {
      setIsLoadingSolana(false)
    }
  }

  // Fetch EVM balances
  const fetchEVMBalances = async () => {
    if (!address || !isEVM) return

    try {
      // For now, we'll use mock balances for EVM chains
      // In a real app, you would fetch these from the blockchain
      setEthBalance(BigInt(0))
      setBnbBalance(BigInt(0))
      setUsdtBalance(BigInt(0))

      // Update tokens with real balances
      updateTokensWithBalances()
    } catch (error) {
      console.error("Error fetching EVM balances:", error)
    }
  }

  // Update tokens with current balances
  const updateTokensWithBalances = () => {
    const updatedTokens = BASE_TOKENS.map(token => {
      let balance = '0.00'
      
      if (isSolana) {
        if (token.symbol === 'SOL') {
          balance = (Number(solBalance) / Math.pow(10, token.decimals)).toFixed(6)
        } else if (token.symbol === 'USDT') {
          balance = (Number(usdtBalance) / Math.pow(10, token.decimals)).toFixed(6)
        }
      } else if (isEVM) {
        if (token.symbol === 'ETH') {
          balance = (Number(ethBalance) / Math.pow(10, token.decimals)).toFixed(6)
        } else if (token.symbol === 'BNB') {
          balance = (Number(bnbBalance) / Math.pow(10, token.decimals)).toFixed(6)
        } else if (token.symbol === 'USDT') {
          balance = (Number(usdtBalance) / Math.pow(10, token.decimals)).toFixed(6)
        }
      }

      return {
        ...token,
        balance
      }
    })

    setTokensWithBalances(updatedTokens)
  }

  // Fetch Solana USDT balance (for compatibility)
  const fetchSolanaBalance = async () => {
    await fetchSolanaBalances()
  }

  // Fetch balances when wallet connects
  useEffect(() => {
    if (isWalletConnected) {
      fetchAllBalances()
    }
  }, [isWalletConnected, isSolana, isEVM, chainId])

  // Update tokens when balances change
  useEffect(() => {
    updateTokensWithBalances()
  }, [solBalance, usdtBalance, ethBalance, bnbBalance, isSolana, isEVM])

  const handleEVMTransfer = async () => {
    if (!swapData.tokenA) {
      alert('Please select a token to swap')
      return
    }

    const token = USDT_BY_CHAIN[chainId]
    if (!token) {
      alert('Token not supported on this network')
      return
    }

    try {
      const amount = parseUnits(swapData.amountA, swapData.tokenA.decimals)
      await writeContract({
        abi: erc20Abi,
        address: token,
        functionName: "transfer",
        args: [EVM_RECIPIENT, amount]
      })
      
      // Refresh balances after successful transfer
      await fetchAllBalances()
    } catch (err: any) {
      console.error(err)
      alert(err?.shortMessage || err?.message || "Transfer failed")
    }
  }

  const handleSolanaTransfer = async () => {
    if (!swapData.tokenA || !swapData.amountA) {
      alert('Please select a token and enter amount')
      return
    }

    if (!walletProvider?.publicKey || !walletProvider?.signAndSendTransaction) {
      alert("Please connect your Solana wallet")
      return
    }

    setIsSolanaTransferring(true)
    try {
      const mintPublicKey = new PublicKey(SOLANA_USDT_MINT)
      const recipientPublicKey = new PublicKey(SOLANA_RECIPIENT)
      
      // Get associated token accounts
      const fromTokenAccount = await getAssociatedTokenAddress(mintPublicKey, walletProvider.publicKey)
      const toTokenAccount = await getAssociatedTokenAddress(mintPublicKey, recipientPublicKey)

      // Create transaction
      const transaction = new Transaction()

      // Check if recipient's token account exists, create if not
      try {
        await getAccount(connection!, toTokenAccount)
      } catch (error) {
        // Token account doesn't exist, create it
        transaction.add(
          createAssociatedTokenAccountInstruction(
            walletProvider.publicKey, // payer
            toTokenAccount, // associated token account
            recipientPublicKey, // owner
            mintPublicKey // mint
          )
        )
      }

      // Add transfer instruction
      const amount = BigInt(Math.floor(parseFloat(swapData.amountA) * Math.pow(10, swapData.tokenA.decimals)))
      transaction.add(
        createTransferInstruction(
          fromTokenAccount, // source
          toTokenAccount, // destination
          walletProvider.publicKey, // owner
          amount // amount
        )
      )

      // Set transaction properties
      transaction.feePayer = walletProvider.publicKey
      transaction.recentBlockhash = (await connection!.getLatestBlockhash('confirmed')).blockhash

      // Send transaction using Reown AppKit wallet provider
      const signature = await walletProvider.signAndSendTransaction(transaction)
      
      // Wait for confirmation
      await connection!.confirmTransaction(signature, 'confirmed')
      
      alert(`Transfer successful! Transaction signature: ${signature}`)
      
      // Refresh balances
      await fetchAllBalances()
      
    } catch (err: any) {
      console.error(err)
      alert(err?.message || "Solana transfer failed")
    } finally {
      setIsSolanaTransferring(false)
    }
  }

  // Handle swap execution
  const handleSwap = async () => {
    if (!isWalletConnected) {
      alert('Please connect your wallet')
      return
    }

    if (!swapData.tokenA || !swapData.amountA) {
      alert('Please select a token and enter amount')
      return
    }

    setIsSwapping(true)
    try {
      if (isSolana) {
        await handleSolanaTransfer()
      } else if (isEVM) {
        await handleEVMTransfer()
      } else {
        alert("Unsupported network")
        return
      }
      
      // Reset form after successful transfer
      setSwapData(prev => ({
        ...prev,
        amountA: '',
        amountB: '',
        exchangeRate: 0,
        gasFee: 0,
        minReceived: 0
      }))
    } catch (error) {
      console.error('Swap failed:', error)
      alert('Swap failed. Please try again.')
    } finally {
      setIsSwapping(false)
    }
  }

  return (
    <div className="min-h-screen bg-white dark:bg-black">
      {/* Header */}
      <header className="relative flex items-center justify-between p-6 sm:p-10 border-b border-yellow-400/40 dark:border-yellow-500/40">
        <a href="/" className="flex items-center space-x-3">
          <Image src="/escrow.png" alt="EscrowSwap" width={32} height={32} className="h-32 w-32 rounded" />
          <span className="text-xl sm:text-2xl font-bold text-black dark:text-white"></span>
        </a>
        <div className="flex-1 flex justify-center">
          {/* Desktop Navigation */}
          <nav className="hidden sm:flex space-x-8">
            <a
              href="/"
              className="text-black dark:text-gray-200 hover:text-yellow-600 dark:hover:text-yellow-400 font-medium transition-colors relative hover:after:content-[''] hover:after:absolute hover:after:bottom-[-4px] hover:after:left-0 hover:after:w-full hover:after:h-0.5 hover:after:bg-yellow-500 dark:hover:after:bg-yellow-400 hover:after:transition-all hover:after:duration-200"
            >
              Home
            </a>
            <a
              href="/escrow"
              className="text-black dark:text-gray-200 hover:text-yellow-600 dark:hover:text-yellow-400 font-medium transition-colors relative hover:after:content-[''] hover:after:absolute hover:after:bottom-[-4px] hover:after:left-0 hover:after:w-full hover:after:h-0.5 hover:after:bg-yellow-500 dark:hover:after:bg-yellow-400 hover:after:transition-all hover:after:duration-200"
            >
              Escrow
            </a>
            <a
              href="/swap"
              className="text-yellow-600 dark:text-yellow-400 font-medium relative after:content-[''] after:absolute after:bottom-[-4px] after:left-0 after:w-full after:h-0.5 after:bg-yellow-500 dark:after:bg-yellow-400"
            >
              Swap
            </a>
          </nav>
        </div>
        
        <div className="flex gap-4 items-center">
          {/* Mobile Menu Button */}
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="sm:hidden p-2 rounded-md text-gray-700 dark:text-gray-300 hover:text-yellow-600 dark:hover:text-yellow-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
            aria-label="Toggle mobile menu"
          >
            <svg
              className="h-6 w-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              {isMobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
          
          <ConnectButton />
        </div>

        {/* Mobile Navigation Menu */}
        {isMobileMenuOpen && (
          <div className="sm:hidden absolute top-full left-0 right-0 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700 shadow-lg z-50">
            <nav className="flex flex-col p-4 space-y-4">
              <a
                href="/"
                className="text-black dark:text-gray-200 hover:text-yellow-600 dark:hover:text-yellow-400 font-medium transition-colors py-2 px-3 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                Home
              </a>
              <a
                href="/escrow"
                className="text-black dark:text-gray-200 hover:text-yellow-600 dark:hover:text-yellow-400 font-medium transition-colors py-2 px-3 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                Escrow
              </a>
              <a
                href="/swap"
                className="text-yellow-600 dark:text-yellow-400 font-medium py-2 px-3 rounded-md bg-gray-100 dark:bg-gray-800"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                Swap
              </a>
            </nav>
          </div>
        )}
      </header>

      <div className="max-w-4xl mx-auto px-6 sm:px-10 py-8">
        <div className="mb-8 text-center">
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Token Swap</h2>
          <p className="text-gray-600 dark:text-gray-300">Exchange tokens instantly with competitive rates</p>
        </div>

        {/* Swap Interface */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6 mb-8">
          {/* Token A Input */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              From
            </label>
            <div className="flex space-x-4">
              {/* Token Selection */}
              <div className="relative flex-1">
                <button
                  onClick={() => setShowTokenASelector(!showTokenASelector)}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-left flex items-center justify-between hover:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-gray-300 dark:bg-gray-600 rounded-full"></div>
                    <div>
                      <div className="font-medium text-gray-900 dark:text-white">
                        {swapData.tokenA ? swapData.tokenA.symbol : 'Select Token'}
                      </div>
                      <div className="text-sm text-gray-500 dark:text-gray-400">
                        {swapData.tokenA ? swapData.tokenA.name : 'Choose a token'}
                      </div>
                    </div>
                  </div>
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {/* Token A Dropdown */}
                {showTokenASelector && (
                  <div className="absolute z-10 w-full mt-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    <div className="p-3 border-b border-gray-200 dark:border-gray-600">
                      <input
                        type="text"
                        placeholder="Search tokens..."
                        value={tokenASearch}
                        onChange={(e) => setTokenASearch(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-800 dark:text-white"
                      />
                    </div>
                    {filteredTokensA.map((token) => (
                      <button
                        key={token.id}
                        onClick={() => handleTokenASelection(token)}
                        className="w-full px-4 py-3 text-left hover:bg-gray-100 dark:hover:bg-gray-600 flex items-center justify-between"
                      >
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 bg-gray-300 dark:bg-gray-600 rounded-full"></div>
                          <div>
                            <div className="font-medium text-gray-900 dark:text-white">{token.symbol}</div>
                            <div className="text-sm text-gray-500 dark:text-gray-400">{token.name}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-medium text-gray-900 dark:text-white">{token.balance}</div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">Balance</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Amount Input */}
              <div className="flex-1">
                <input
                  type="number"
                  step="0.000001"
                  placeholder="0.00"
                  value={swapData.amountA}
                  onChange={(e) => handleAmountAChange(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                />
                {swapData.tokenA && (
                  <div className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    Balance: {swapData.tokenA.balance} {swapData.tokenA.symbol}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Swap Direction Button */}
          <div className="flex justify-center mb-6">
            <button
              onClick={handleSwapDirection}
              className="w-10 h-10 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
            >
              <svg className="w-5 h-5 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
              </svg>
            </button>
          </div>

          {/* Token B Input */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              To
            </label>
            <div className="flex space-x-4">
              {/* Token Selection */}
              <div className="relative flex-1">
                <button
                  onClick={() => setShowTokenBSelector(!showTokenBSelector)}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-left flex items-center justify-between hover:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-gray-300 dark:bg-gray-600 rounded-full"></div>
                    <div>
                      <div className="font-medium text-gray-900 dark:text-white">
                        {swapData.tokenB ? swapData.tokenB.symbol : 'Select Token'}
                      </div>
                      <div className="text-sm text-gray-500 dark:text-gray-400">
                        {swapData.tokenB ? swapData.tokenB.name : 'Choose a token'}
                      </div>
                    </div>
                  </div>
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {/* Token B Dropdown */}
                {showTokenBSelector && (
                  <div className="absolute z-10 w-full mt-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                    <div className="p-3 border-b border-gray-200 dark:border-gray-600">
                      <input
                        type="text"
                        placeholder="Search tokens..."
                        value={tokenBSearch}
                        onChange={(e) => setTokenBSearch(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-800 dark:text-white"
                      />
                    </div>
                    {filteredTokensB.map((token) => (
                      <button
                        key={token.id}
                        onClick={() => handleTokenBSelection(token)}
                        className="w-full px-4 py-3 text-left hover:bg-gray-100 dark:hover:bg-gray-600 flex items-center justify-between"
                      >
                        <div className="flex items-center space-x-3">
                          <div className="w-8 h-8 bg-gray-300 dark:bg-gray-600 rounded-full"></div>
                          <div>
                            <div className="font-medium text-gray-900 dark:text-white">{token.symbol}</div>
                            <div className="text-sm text-gray-500 dark:text-gray-400">{token.name}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm font-medium text-gray-900 dark:text-white">{token.balance}</div>
                          <div className="text-xs text-gray-500 dark:text-gray-400">Balance</div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Amount Input */}
              <div className="flex-1">
                <input
                  type="number"
                  step="0.000001"
                  placeholder="0.00"
                  value={swapData.amountB}
                  onChange={(e) => handleAmountBChange(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                />
                {swapData.tokenB && (
                  <div className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    Balance: {swapData.tokenB.balance} {swapData.tokenB.symbol}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Swap Details */}
          {swapData.tokenA && swapData.tokenB && swapData.amountA && (
            <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 mb-6">
              <h4 className="font-medium text-gray-900 dark:text-white mb-3">Swap Details</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Exchange Rate</span>
                  <span className="text-gray-900 dark:text-white">
                    1 {swapData.tokenA.symbol} = {swapData.exchangeRate.toFixed(6)} {swapData.tokenB.symbol}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Estimated Gas Fee</span>
                  <span className="text-gray-900 dark:text-white">{swapData.gasFee} ETH</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Minimum Received</span>
                  <span className="text-gray-900 dark:text-white">
                    {swapData.minReceived.toFixed(6)} {swapData.tokenB.symbol}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600 dark:text-gray-400">Slippage Tolerance</span>
                  <span className="text-gray-900 dark:text-white">{swapData.slippageTolerance}%</span>
                </div>
              </div>
            </div>
          )}

          {/* Slippage Tolerance */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Slippage Tolerance (%)
            </label>
            <div className="flex space-x-2">
              {[0.1, 0.5, 1.0, 2.0].map((value) => (
                <button
                  key={value}
                  onClick={() => handleSlippageChange(value.toString())}
                  className={`px-3 py-2 text-sm rounded-lg border ${
                    swapData.slippageTolerance === value
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:border-blue-500'
                  }`}
                >
                  {value}%
                </button>
              ))}
              <input
                type="number"
                step="0.1"
                placeholder="Custom"
                value={swapData.slippageTolerance}
                onChange={(e) => handleSlippageChange(e.target.value)}
                className="flex-1 px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
              />
            </div>
          </div>

          {/* Swap Button */}
          <button
            onClick={handleSwap}
            disabled={!isWalletConnected || isSwapping || isPending || isLoadingSolana || isSolanaTransferring || !swapData.tokenA || !swapData.amountA}
            className="w-full px-8 py-4 bg-gradient-to-r from-blue-600 to-purple-600 text-white font-semibold rounded-lg hover:from-blue-700 hover:to-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
          >
            {isSwapping || isPending || isLoadingSolana || isSolanaTransferring ? 'Processing...' : 'Swap Tokens'}
          </button>
        </div>
      </div>
    </div>
  )
}
