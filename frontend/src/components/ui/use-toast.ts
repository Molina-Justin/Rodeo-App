import { createContext, use } from 'react'

export const ToastContext = createContext<(message: string) => void>(() => {})

export const useToast = () => use(ToastContext)
