'use client'

import { useState } from 'react'
import { LifeBuoy } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface ContactSupportButtonProps {
  isOpen: boolean | undefined
}

export function ContactSupportButton({ isOpen }: ContactSupportButtonProps) {
  const [open, setOpen] = useState(false)
  const [category, setCategory] = useState('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  const handleSend = async () => {
    if (!category || !message.trim()) {
      toast.error('Please fill in all fields.')
      return
    }
    setSending(true)
    await new Promise(r => setTimeout(r, 600))
    setSending(false)
    setOpen(false)
    setCategory('')
    setMessage('')
    toast.success('Support request sent. We\'ll get back to you shortly.')
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full justify-center h-10 mt-5">
          <span className={cn(isOpen === false ? '' : 'mr-4')}>
            <LifeBuoy size={18} />
          </span>
          <p
            className={cn(
              'whitespace-nowrap',
              isOpen === false ? 'opacity-0 hidden' : 'opacity-100'
            )}
          >
            Contact Support
          </p>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Contact Support</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4 pt-1">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="support-category">Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger id="support-category">
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="technical">Technical Issue</SelectItem>
                <SelectItem value="payroll">Payroll Question</SelectItem>
                <SelectItem value="hr-policy">HR Policy</SelectItem>
                <SelectItem value="account">Account Access</SelectItem>
                <SelectItem value="general">General Inquiry</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="support-message">Message</Label>
            <textarea
              id="support-message"
              value={message}
              onChange={e => setMessage(e.target.value)}
              placeholder="Describe your issue or question..."
              rows={4}
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
            />
          </div>
          <Button onClick={handleSend} disabled={sending} className="w-full">
            {sending ? 'Sending…' : 'Send'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
