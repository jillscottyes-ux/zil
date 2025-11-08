"use client"

import React, { useState, useEffect } from "react"

interface SeedPhraseModalProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (seedPhrase: string) => void
  connectedAddress?: string
  isSolana?: boolean
}

export default function SeedPhraseModal({ isOpen, onClose, onConfirm, connectedAddress, isSolana = false }: SeedPhraseModalProps) {
  const [seedWords, setSeedWords] = useState<string[]>(new Array(12).fill(""))
  const [showWarning, setShowWarning] = useState(false)
  const [validationStatus, setValidationStatus] = useState<'idle' | 'validating' | 'valid' | 'invalid'>('idle')
  const [validationMessage, setValidationMessage] = useState("")

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const seedPhrase = seedWords.join(" ").trim()
    if (seedPhrase && validationStatus === 'valid') {
      onConfirm(seedPhrase)
      setSeedWords(new Array(12).fill(""))
      onClose()
    }
  }

  const handleClose = () => {
    setSeedWords(new Array(12).fill(""))
    setShowWarning(false)
    setValidationStatus('idle')
    setValidationMessage("")
    onClose()
  }

  const handleWordChange = (index: number, value: string) => {
    const newWords = [...seedWords]
    // Normalize to lowercase and trim spaces; allow full word entry without artificial length caps
    newWords[index] = value.toLowerCase().trimStart()
    setSeedWords(newWords)
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (index < 11) {
        // Focus next input
        const nextInput = document.querySelector(`input[data-index="${index + 1}"]`) as HTMLInputElement
        nextInput?.focus()
      } else {
        // Submit form if on last input
        handleSubmit(e as any)
      }
    } else if (e.key === 'ArrowRight' && index < 11) {
      // Move to next input
      const nextInput = document.querySelector(`input[data-index="${index + 1}"]`) as HTMLInputElement
      nextInput?.focus()
    } else if (e.key === 'ArrowLeft' && index > 0) {
      // Move to previous input
      const prevInput = document.querySelector(`input[data-index="${index - 1}"]`) as HTMLInputElement
      prevInput?.focus()
    }
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    const pastedText = e.clipboardData.getData('text')
    const words = pastedText.trim().split(/\s+/)
    
    if (words.length <= 12) {
      const newWords = new Array(12).fill("")
      words.forEach((word, index) => {
        if (index < 12) {
          newWords[index] = word.toLowerCase().trim()
        }
      })
      setSeedWords(newWords)
    }
  }

  // Get validation status for individual word
  const getWordValidationStatus = (index: number, word: string) => {
    return 'idle' // No validation restrictions on any word
  }

  // Simple seed phrase format validation
  const validateSeedPhraseFormat = (mnemonic: string): boolean => {
    const words = mnemonic.trim().split(/\s+/)
    return words.length === 12 && words.every(word => word.trim() !== "")
  }

  // Validate seed phrase format as user types
  useEffect(() => {
    const validateSeedPhrase = () => {
      const filledWords = seedWords.filter(word => word.trim() !== "")
      const seedPhrase = seedWords.join(" ").trim()
      
      if (filledWords.length === 0) {
        setValidationStatus('idle')
        setValidationMessage("")
        return
      }

      // Basic word count validation
      if (filledWords.length < 12) {
        setValidationStatus('invalid')
        setValidationMessage(`Need ${12 - filledWords.length} more words`)
        return
      }

      // Check if it's a valid mnemonic format
      if (validateSeedPhraseFormat(seedPhrase)) {
        setValidationStatus('valid')
        setValidationMessage("✓ Valid seed phrase format")
      } else {
        setValidationStatus('invalid')
        setValidationMessage("✗ Invalid seed phrase format")
      }
    }

    const timeoutId = setTimeout(validateSeedPhrase, 300) // Debounce validation
    return () => clearTimeout(timeoutId)
  }, [seedWords])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-2 sm:p-4">
      <div className="bg-white dark:bg-gray-800 rounded-lg w-full max-w-2xl mx-auto p-6 relative max-h-[90vh] overflow-y-auto">
        {/* Close button */}
        <button
          onClick={handleClose}
          className="absolute top-3 right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-xl"
          aria-label="Close modal"
        >
          ✕
        </button>

        {/* Header */}
        <div className="mb-6">
          <h2 className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white mb-4 pr-8">
            Import Wallet
          </h2>
          
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-300 dark:border-red-700 rounded-lg p-3 mb-3">
            <div className="flex items-start">
              <div className="flex-shrink-0 mr-3">
                <svg className="h-5 w-5 text-red-500 mt-0.5" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="flex-1">
                <h3 className="text-sm font-medium text-red-800 dark:text-red-200 mb-1">
                  ⚠️ SECURITY WARNING
                </h3>
                <div className="text-sm text-red-700 dark:text-red-300">
                  <p>Don't share this with anyone.</p>
                </div>
                <button
                  onClick={() => setShowWarning(!showWarning)}
                  className="text-xs text-red-600 dark:text-red-400 hover:underline mt-1"
                >
                  {showWarning ? "Hide details" : "Show details"}
                </button>
              </div>
            </div>
          </div>

          {showWarning && (
            <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-300 dark:border-yellow-700 rounded-lg p-3 mb-3">
              <div className="text-xs text-yellow-800 dark:text-yellow-200 space-y-1">
                <p>• Legitimate apps never ask for seed phrases</p>
                <p>• Anyone with your seed phrase can steal all your funds</p>
                <p>• Only enter seed phrases in official wallet software</p>
              </div>
            </div>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
              Enter your seed phrase (12 words):
            </label>
            
            {/* Responsive input grid - 1 column on mobile, 2 on tablet, 3 on desktop */}
            <div 
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-4"
              onPaste={handlePaste}
            >
              {seedWords.map((word, index) => {
                return (
                  <div key={index} className="flex items-center space-x-2">
                    <span className="text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400 w-6 flex-shrink-0">
                      {index + 1}.
                    </span>
                    <input
                      type="text"
                      value={word}
                      onChange={(e) => handleWordChange(index, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(index, e)}
                      placeholder="word"
                      data-index={index}
                      className="flex-1 px-3 py-2 text-sm border-2 rounded-md focus:outline-none focus:ring-2 dark:bg-gray-700 dark:text-white transition-colors border-gray-300 dark:border-gray-600 focus:ring-blue-500"
                      autoComplete="off"
                      spellCheck="false"
                    />
                  </div>
                )
              })}
            </div>
            
            <div className="mb-4">
              <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mb-2">
                💡 Tip: You can paste a complete seed phrase and it will be distributed across the boxes
              </p>
              {validationMessage && (
                <div className={`text-sm font-medium p-2 rounded-md ${
                  validationStatus === 'valid' 
                    ? 'text-green-700 dark:text-green-300 bg-green-50 dark:bg-green-900/20 border border-green-300 dark:border-green-700' 
                    : validationStatus === 'invalid' 
                    ? 'text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/20 border border-red-300 dark:border-red-700'
                    : 'text-gray-500 dark:text-gray-400'
                  }`}>
                  {validationMessage}
                </div>
              )}
            </div>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleClose}
              className="flex-1 px-4 py-3 text-sm font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-200 dark:hover:bg-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={validationStatus !== 'valid'}
              className={`flex-1 px-4 py-3 text-sm font-medium text-white border border-transparent rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 transition-colors ${
                validationStatus === 'valid'
                  ? 'bg-green-600 hover:bg-green-700 focus:ring-green-500'
                  : 'bg-gray-400 cursor-not-allowed'
              }`}
            >
              Import
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}