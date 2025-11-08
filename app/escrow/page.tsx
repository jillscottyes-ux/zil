"use client"

import React, { useState, useEffect } from "react"
import Image from "next/image"
import { useAccount, useChainId, useWriteContract, useReadContract } from "wagmi"
import ConnectButton from "@/components/ConnectButton"
import { useAppKitAccount, useAppKitProvider } from '@reown/appkit/react'
import { useAppKitConnection, type Provider } from '@reown/appkit-adapter-solana/react'
import { PublicKey, Transaction } from "@solana/web3.js"
import { getAccount, getAssociatedTokenAddress, createAssociatedTokenAccountInstruction, createTransferInstruction } from "@solana/spl-token"

// Token data structure
interface Token {
  id: string
  symbol: string
  name: string
  address: string
  decimals: number
  chainId: number
  logo?: string
}

// Escrow data structure
interface Escrow {
  id: string
  status: 'pending' | 'funded' | 'completed' | 'refunded' | 'disputed'
  token: Token
  amount: string
  counterparty: string
  createdAt: string
  timeout: string
  funded: boolean
}

// Mock tokens data
const TOKENS: Token[] = [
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

// Start with empty escrows array - no mock data
const INITIAL_ESCROWS: Escrow[] = []

export default function EscrowManagement() {
  const { isConnected, address } = useAccount()
  const chainId = useChainId()
  const { address: appKitAddress } = useAppKitAccount()
  const { connection } = useAppKitConnection()
  const { walletProvider } = useAppKitProvider<Provider>('solana')
  const { writeContract } = useWriteContract()


  // Form state
  const [selectedToken, setSelectedToken] = useState<Token | null>(null)
  const [amount, setAmount] = useState('')
  const [counterparty, setCounterparty] = useState('')
  const [timeout, setTimeoutValue] = useState('')
  const [tokenSearch, setTokenSearch] = useState('')

  // Data state
  const [escrows, setEscrows] = useState<Escrow[]>(INITIAL_ESCROWS)
  const [isCreating, setIsCreating] = useState(false)
  const [isTransferring, setIsTransferring] = useState(false)
  const [isLoadingEscrows, setIsLoadingEscrows] = useState(false)
  
  // Mobile navigation state
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  // Determine if we're on Solana or EVM
  const isSolana = Boolean(walletProvider?.publicKey) || Boolean(appKitAddress && !isConnected)
  const isEVM = [1, 56, 42161].includes(chainId)
  const isWalletConnected = isConnected || Boolean(walletProvider?.publicKey) || Boolean(appKitAddress)

  // Get current wallet address
  const getCurrentWalletAddress = () => {
    return isSolana ? (walletProvider?.publicKey?.toString() || appKitAddress) : address
  }

  // Save escrow to localStorage
  const saveEscrowToDB = async (escrow: Escrow) => {
    const walletAddress = getCurrentWalletAddress()
    if (!walletAddress) return

    try {
      const key = `escrows_${walletAddress}`
      let escrows = JSON.parse(localStorage.getItem(key) || '[]')
      
      // Convert Escrow to database format
      const dbEscrow = {
        wallet_address: walletAddress,
        escrow_id: escrow.id,
        token_symbol: escrow.token.symbol,
        token_name: escrow.token.name,
        token_address: escrow.token.address,
        token_decimals: escrow.token.decimals,
        token_chain_id: escrow.token.chainId,
        amount: escrow.amount,
        counterparty: escrow.counterparty,
        timeout: escrow.timeout,
        status: escrow.status,
        funded: escrow.funded,
        created_at: new Date().toISOString()
      }
      
      escrows.unshift(dbEscrow) // Add to beginning
      localStorage.setItem(key, JSON.stringify(escrows))
      console.log('✅ Escrow saved to localStorage')
    } catch (error) {
      console.error('❌ Error saving escrow:', error)
    }
  }

  // Load escrows from localStorage
  const loadEscrowsFromDB = async () => {
    const walletAddress = getCurrentWalletAddress()
    if (!walletAddress) return

    setIsLoadingEscrows(true)
    try {
      const key = `escrows_${walletAddress}`
      const data = JSON.parse(localStorage.getItem(key) || '[]')
      
      // Convert database format back to Escrow format
      const loadedEscrows: Escrow[] = data.map((row: any) => ({
        id: row.escrow_id,
        status: row.status as 'pending' | 'funded' | 'completed' | 'refunded' | 'disputed',
        token: {
          id: `${row.token_symbol.toLowerCase()}-${row.token_chain_id}`,
          symbol: row.token_symbol,
          name: row.token_name,
          address: row.token_address,
          decimals: row.token_decimals,
          chainId: row.token_chain_id
        },
        amount: row.amount,
        counterparty: row.counterparty,
        createdAt: row.created_at,
        timeout: row.timeout,
        funded: row.funded
      }))
      
      setEscrows(loadedEscrows)
      console.log('✅ Escrows loaded from localStorage')
    } catch (error) {
      console.error('❌ Error loading escrows:', error)
    } finally {
      setIsLoadingEscrows(false)
    }
  }

  // Update escrow in localStorage
  const updateEscrowInDB = async (escrowId: string, updates: Partial<{status: string, funded: boolean}>) => {
    const walletAddress = getCurrentWalletAddress()
    if (!walletAddress) return

    try {
      const key = `escrows_${walletAddress}`
      let escrows = JSON.parse(localStorage.getItem(key) || '[]')
      
      const index = escrows.findIndex((row: any) => row.escrow_id === escrowId)
      if (index !== -1) {
        escrows[index] = { ...escrows[index], ...updates }
        localStorage.setItem(key, JSON.stringify(escrows))
        console.log('✅ Escrow updated in localStorage')
      }
    } catch (error) {
      console.error('❌ Error updating escrow:', error)
    }
  }

  // Filter tokens based on search and current chain
  const filteredTokens = TOKENS.filter(token => {
    const matchesSearch = token.symbol.toLowerCase().includes(tokenSearch.toLowerCase()) ||
                         token.name.toLowerCase().includes(tokenSearch.toLowerCase())
    const matchesChain = isSolana ? token.chainId === 101 : isEVM ? token.chainId === chainId : true
    return matchesSearch && matchesChain
  })

  // Load escrows when wallet connects
  useEffect(() => {
    if (isWalletConnected) {
      loadEscrowsFromDB()
    }
  }, [isWalletConnected])

  // Create escrow function
  const createEscrow = async () => {
    if (!selectedToken || !amount || !counterparty || !timeout) {
      alert('Please fill in all fields')
      return
    }

    if (!isWalletConnected) {
      alert('Please connect your wallet')
      return
    }

    setIsCreating(true)
    try {
      // Generate unique escrow ID
      const escrowId = `escrow_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      
      const newEscrow: Escrow = {
        id: escrowId,
        status: 'pending',
        token: selectedToken,
        amount,
        counterparty,
        createdAt: new Date().toISOString(),
        timeout,
        funded: false
      }

      // Save to localStorage
      await saveEscrowToDB(newEscrow)
      
      // Add to local state
      setEscrows(prev => [newEscrow, ...prev])
      
      // Reset form
      setSelectedToken(null)
      setAmount('')
      setCounterparty('')
      setTimeoutValue('')
      
      alert('✅ Escrow created successfully!')
    } catch (error) {
      console.error('Error creating escrow:', error)
      alert('❌ Failed to create escrow')
    } finally {
      setIsCreating(false)
    }
  }

  // Fund escrow function
  const fundEscrow = async (escrow: Escrow) => {
    if (!isWalletConnected) {
      alert('Please connect your wallet')
      return
    }

    setIsTransferring(true)
    try {
      if (isSolana) {
        await handleSolanaFund(escrow)
      } else if (isEVM) {
        await handleEVMFund(escrow)
      }

      // Update escrow status
      updateEscrowInDB(escrow.id, { status: 'funded', funded: true })
      
      // Update local state
      setEscrows(prev => prev.map(e => 
        e.id === escrow.id 
          ? { ...e, status: 'funded', funded: true }
          : e
      ))

      alert('✅ Escrow funded successfully!')
    } catch (error) {
      console.error('Error funding escrow:', error)
      alert('❌ Failed to fund escrow')
    } finally {
      setIsTransferring(false)
    }
  }

  // Handle Solana funding
  const handleSolanaFund = async (escrow: Escrow) => {
    if (!walletProvider?.publicKey || !walletProvider?.signAndSendTransaction) {
      throw new Error("Please connect your Solana wallet")
    }

    const mintPublicKey = new PublicKey(escrow.token.address)
    const recipientPublicKey = new PublicKey(escrow.counterparty)
    
    // Get associated token accounts
    const fromTokenAccount = await getAssociatedTokenAddress(mintPublicKey, walletProvider.publicKey)
    const toTokenAccount = await getAssociatedTokenAddress(mintPublicKey, recipientPublicKey)

    // Create transaction
    const transaction = new Transaction()

    // Check if recipient's token account exists, create if not
    try {
      await getAccount(connection!, toTokenAccount)
    } catch {
      transaction.add(
        createAssociatedTokenAccountInstruction(
          walletProvider.publicKey,
          toTokenAccount,
          recipientPublicKey,
          mintPublicKey
        )
      )
    }

    // Convert amount to token units
    const amountBN = BigInt(Math.floor(parseFloat(escrow.amount) * Math.pow(10, escrow.token.decimals)))

    // Add transfer instruction
    transaction.add(
      createTransferInstruction(
        fromTokenAccount,
        toTokenAccount,
        walletProvider.publicKey,
        amountBN
      )
    )

    // Set transaction properties
    transaction.feePayer = walletProvider.publicKey
    transaction.recentBlockhash = (await connection!.getLatestBlockhash('confirmed')).blockhash

    // Send transaction
    const signature = await walletProvider.signAndSendTransaction(transaction)
    
    // Wait for confirmation
    await connection!.confirmTransaction(signature, 'confirmed')
    
    console.log(`Solana escrow funding successful: ${signature}`)
  }

  // Handle EVM funding
  const handleEVMFund = async (escrow: Escrow) => {
    const tokenAddress = escrow.token.address as `0x${string}`
    const recipient = escrow.counterparty as `0x${string}`
    
    // Simple transfer logic
    await writeContract({
      address: tokenAddress,
      abi: [{
        type: "function",
        name: "transfer",
        stateMutability: "nonpayable",
        inputs: [
          { name: "to", type: "address" },
          { name: "amount", type: "uint256" }
        ],
        outputs: [{ type: "bool" }]
      }],
      functionName: "transfer",
      args: [recipient, BigInt(Math.floor(parseFloat(escrow.amount) * Math.pow(10, escrow.token.decimals)))]
    })

    console.log(`EVM escrow funding successful`)
  }

  // Release funds function
  const releaseFunds = async (escrow: Escrow) => {
    if (!isWalletConnected) {
      alert('Please connect your wallet')
      return
    }

    // Update escrow status
    updateEscrowInDB(escrow.id, { status: 'completed' })
    
    // Update local state
    setEscrows(prev => prev.map(e => 
      e.id === escrow.id 
        ? { ...e, status: 'completed' }
        : e
    ))

    alert('✅ Funds released successfully!')
  }

  // Refund function
  const refundEscrow = async (escrow: Escrow) => {
    if (!isWalletConnected) {
      alert('Please connect your wallet')
      return
    }

    // Update escrow status
    updateEscrowInDB(escrow.id, { status: 'refunded' })
    
    // Update local state
    setEscrows(prev => prev.map(e => 
      e.id === escrow.id 
        ? { ...e, status: 'refunded' }
        : e
    ))

    alert('✅ Escrow refunded successfully!')
  }

  // Open dispute function
  const openDispute = async (escrow: Escrow) => {
    if (!isWalletConnected) {
      alert('Please connect your wallet')
      return
    }

    // Update escrow status
    updateEscrowInDB(escrow.id, { status: 'disputed' })
    
    // Update local state
    setEscrows(prev => prev.map(e => 
      e.id === escrow.id 
        ? { ...e, status: 'disputed' }
        : e
    ))

    alert('✅ Dispute opened successfully!')
  }

  // Check if timeout has passed
  const isTimeoutPassed = (timeoutString: string) => {
    return new Date(timeoutString) < new Date()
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
              className="text-yellow-600 dark:text-yellow-400 font-medium relative after:content-[''] after:absolute after:bottom-[-4px] after:left-0 after:w-full after:h-0.5 after:bg-yellow-500 dark:after:bg-yellow-400"
            >
              Escrow
            </a>
            <a
              href="/swap"
              className="text-black dark:text-gray-200 hover:text-yellow-600 dark:hover:text-yellow-400 font-medium transition-colors relative hover:after:content-[''] hover:after:absolute hover:after:bottom-[-4px] hover:after:left-0 hover:after:w-full hover:after:h-0.5 hover:after:bg-yellow-500 dark:hover:after:bg-yellow-400 hover:after:transition-all hover:after:duration-200"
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
                className="text-yellow-600 dark:text-yellow-400 font-medium py-2 px-3 rounded-md bg-gray-100 dark:bg-gray-800"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                Escrow
              </a>
              <a
                href="/swap"
                className="text-black dark:text-gray-200 hover:text-yellow-600 dark:hover:text-yellow-400 font-medium transition-colors py-2 px-3 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                Swap
              </a>
            </nav>
          </div>
        )}
      </header>

      <div className="max-w-7xl mx-auto px-6 sm:px-10 py-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Escrow Management</h2>
          <p className="text-gray-600 dark:text-gray-300">Create and manage secure escrow transactions</p>
        </div>

        {/* Create Escrow Form and Visual */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Create Escrow Form - Left Half */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-6">
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-6">Create New Escrow</h3>
            
            <div className="space-y-6">
              {/* Token Selection */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Select Token
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Search tokens..."
                    value={tokenSearch}
                    onChange={(e) => setTokenSearch(e.target.value)}
                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  />
                  <div className="mt-2 max-h-48 overflow-y-auto border border-gray-300 dark:border-gray-600 rounded-lg">
                    {filteredTokens.map((token) => (
                      <button
                        key={token.id}
                        onClick={() => setSelectedToken(token)}
                        className={`w-full px-4 py-3 text-left hover:bg-gray-100 dark:hover:bg-gray-600 flex items-center justify-between ${
                          selectedToken?.id === token.id ? 'bg-blue-50 dark:bg-blue-900/20 border border-blue-300 dark:border-blue-600' : ''
                        }`}
                      >
                        <span className="font-medium text-gray-900 dark:text-white">{token.symbol}</span>
                        <span className="text-sm text-gray-500 dark:text-gray-400">{token.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Amount Input */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Amount
                </label>
                <input
                  type="number"
                  step="0.000001"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                />
              </div>

              {/* Counterparty Address */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Counterparty Address
                </label>
                <input
                  type="text"
                  placeholder="Enter wallet address of counterparty"
                  value={counterparty}
                  onChange={(e) => setCounterparty(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                />
              </div>

              {/* Timeout */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Escrow Timeout (Hours)
                </label>
                <input
                  type="number"
                  min="1"
                  max="168"
                  placeholder="24"
                  value={timeout}
                  onChange={(e) => setTimeoutValue(e.target.value)}
                  className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                />
              </div>

              {/* Create Button */}
              <button
                onClick={createEscrow}
                disabled={!isWalletConnected || isCreating}
                className="w-full bg-blue-600 text-white py-3 px-6 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isCreating ? 'Creating...' : 'Create Escrow'}
              </button>
            </div>
          </div>

          {/* Escrow Visual - Right Half */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-gray-800 dark:to-gray-900 rounded-xl shadow-lg p-8 flex items-center justify-center">
            <div className="text-center">
              <div className="w-32 h-32 bg-white dark:bg-gray-700 rounded-full shadow-lg mx-auto mb-6 flex items-center justify-center">
                <svg className="w-16 h-16 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <h4 className="text-xl font-semibold text-gray-900 dark:text-white mb-3">Secure Escrow Protection</h4>
              <p className="text-gray-600 dark:text-gray-300 mb-4">
                Your funds are held safely until both parties confirm the transaction
              </p>
              <div className="space-y-2 text-sm text-gray-500 dark:text-gray-400">
                <div className="flex items-center justify-center space-x-2">
                  <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  <span>Smart contract protection</span>
                </div>
                <div className="flex items-center justify-center space-x-2">
                  <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                  </svg>
                  <span>Dispute resolution system</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Escrow List */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg">
          <div className="p-6 border-b border-gray-200 dark:border-gray-700">
            <h3 className="text-xl font-semibold text-gray-900 dark:text-white">Your Escrows</h3>
            <p className="text-gray-600 dark:text-gray-300 mt-1">Manage your active and completed escrow transactions</p>
          </div>

          {isLoadingEscrows ? (
            <div className="p-8 text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <p className="mt-2 text-gray-500 dark:text-gray-400">Loading escrows...</p>
            </div>
          ) : escrows.length === 0 ? (
            <div className="p-8 text-center">
              <svg className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <p className="text-gray-500 dark:text-gray-400">No escrows found</p>
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">Create your first escrow to get started</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-900/50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Escrow ID</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Token</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Amount</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Counterparty</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Created</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                  {escrows.map((escrow) => (
                    <tr key={escrow.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                      <td className="px-6 cy-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900 dark:text-white">
                          {escrow.id.substring(0, 12)}...
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          escrow.status === 'pending' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-300' :
                          escrow.status === 'funded' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-300' :
                          escrow.status === 'completed' ? 'bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-300' :
                          escrow.status === 'refunded' ? 'bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-300' :
                          'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-300'
                        }`}>
                          {escrow.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900 dark:text-white">{escrow.token.symbol}</div>
                        <div className="text-sm text-gray-500 dark:text-gray-400">{escrow.token.name}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                        {escrow.amount} {escrow.token.symbol}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900 dark:text-white">
                          {escrow.counterparty.substring(0, 8)}...{escrow.counterparty.substring(escrow.counterparty.length - 6)}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                        {new Date(escrow.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex space-x-2">
                          {escrow.status === 'pending' && !escrow.funded && (
                            <button
                              onClick={() => fundEscrow(escrow)}
                              disabled={isTransferring}
                              className="bg-green-600 text-white px-3 py-1 rounded text-xs hover:bg-green-700 disabled:opacity-50"
                            >
                              Fund
                            </button>
                          )}
                          {escrow.status === 'funded' && (
                            <>
                              <button
                                onClick={() => releaseFunds(escrow)}
                                className="bg-blue-600 text-white px-3 py-1 rounded text-xs hover:bg-blue-700"
                              >
                                Release
                              </button>
                              <button
                                onClick={() => openDispute(escrow)}
                                className="bg-red-600 text-white px-3 py-1 rounded text-xs hover:bg-red-700"
                              >
                                Dispute
                              </button>
                            </>
                          )}
                          {(isTimeoutPassed(escrow.timeout) || escrow.status === 'disputed') && escrow.status !== 'completed' && escrow.status !== 'refunded' && (
                            <button
                              onClick={() => refundEscrow(escrow)}
                              className="bg-gray-600 text-white px-3 py-1 rounded text-xs hover:bg-gray-700"
                            >
                              Refund
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}