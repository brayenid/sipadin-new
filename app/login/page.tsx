/* eslint-disable @next/next/no-img-element */
'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Eye, EyeOff, Loader2, LogIn } from 'lucide-react'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import SetupSuperadminModal from './SetupSuperadminModal'
import { toast } from 'sonner'

const loginSchema = z.object({
  username: z.string().min(1, 'Username wajib diisi'),
  password: z.string().min(1, 'Password wajib diisi')
})

type LoginFormValues = z.infer<typeof loginSchema>

export default function LoginPage() {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema)
  })

  const onSubmit = async (data: LoginFormValues) => {
    setErrorMsg(null)
    const cleanUsername = data.username.trim().replace(/^@+/, '')

    // Cek apakah akun sedang terkunci karena rate limit
    try {
      const { checkRateLimitStatus } = await import('@/app/actions/akun')
      const status = await checkRateLimitStatus(cleanUsername)
      if (!status.allowed) {
        setErrorMsg(status.message || 'Terlalu banyak percobaan login gagal. Silakan coba lagi nanti.')
        return
      }
    } catch {
      // Lanjutkan jika pengecekan gagal
    }

    const result = await signIn('credentials', {
      username: cleanUsername,
      password: data.password,
      redirect: false
    })

    if (result?.error) {
      // Cek kembali status rate limit setelah percobaan gagal
      try {
        const { checkRateLimitStatus } = await import('@/app/actions/akun')
        const status = await checkRateLimitStatus(cleanUsername)
        if (!status.allowed) {
          setErrorMsg(status.message || 'Batas percobaan login terlampaui. Akun dibatasi sementara.')
        } else if (status.remainingAttempts <= 2) {
          setErrorMsg(`Username atau password salah. Sisa kesempatan: ${status.remainingAttempts} kali sebelum dibatasi.`)
        } else {
          setErrorMsg('Username atau password salah. Silakan coba lagi.')
        }
      } catch {
        setErrorMsg('Username atau password salah. Silakan coba lagi.')
      }
    } else {
      toast.success('Login Berhasil', {
        description: 'Selamat datang kembali!',
      })
      router.push('/dashboard')
      router.refresh()
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-white from-60% to-blue-100 p-4">
      <motion.div 
        className="w-full max-w-sm"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.4, ease: "easeOut" }}
      >
        <div className="overflow-hidden">
          <div className="pb-6 pt-10 px-8">
            <div className="flex justify-center mb-8">
              <div className="w-32">
                <img src="/sipadin.png" alt="SIPADIN Logo" className="w-full h-full object-contain drop-shadow-sm" />
              </div>
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-800 text-center">Masuk ke Sipadin</h1>
          </div>
          <div className="px-8 pb-10">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {/* Error message */}
              {errorMsg && (
                <div className="flex items-start gap-3 rounded-md border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {errorMsg}
                </div>
              )}

              {/* Username */}
              <div className="space-y-1">
                <Input
                  id="username"
                  type="text"
                  placeholder="Username"
                  autoComplete="username"
                  className="h-10"
                  {...register('username')}
                />
                {errors.username && <p className="text-xs text-destructive">{errors.username.message}</p>}
              </div>

              {/* Password */}
              <div className="space-y-1">
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Password"
                    autoComplete="current-password"
                    className="h-10 pr-10"
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}>
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
              </div>

              {/* Submit button */}
              <Button id="btn-login" type="submit" disabled={isSubmitting} className="w-full h-10 mt-2">
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Memverifikasi...
                  </>
                ) : (
                  'Masuk'
                )}
              </Button>
            </form>
          </div>
        </div>

        <p className="text-center text-slate-500 text-xs mt-8">
          Dikembangkan Tim PPTL
        </p>
      </motion.div>
      <SetupSuperadminModal />
    </div>
  )
}
