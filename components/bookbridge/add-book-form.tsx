'use client'

import { FormEvent, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const categories = ['Engineering','Computer Science','Programming','Mathematics','Science','Literature','Fiction','Non-fiction','Competitive Exams','Business','Self-Development','History','Other']

export function AddBookForm() {
  const router = useRouter()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setError('')
    const form = new FormData(event.currentTarget)
    let coverImageUrl: string | null = null
    const file = form.get('cover')
    if (file instanceof File && file.size) {
      if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) { setError('Choose a JPG, PNG, or WebP image up to 5 MB.'); setBusy(false); return }
      const supabase = createClient()
      if (!supabase) { setError('The library connection is not configured.'); setBusy(false); return }
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setError('Sign in before listing a book.'); setBusy(false); return }
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-100)
      const path = `${user.id}/${crypto.randomUUID()}-${safeName}`
      const upload = await supabase.storage.from('book-covers').upload(path, file, { contentType: file.type, upsert: false })
      if (upload.error) { setError('The cover image could not be uploaded. Please try again.'); setBusy(false); return }
      coverImageUrl = supabase.storage.from('book-covers').getPublicUrl(upload.data.path).data.publicUrl
    }
    const body = {
      title: String(form.get('title') || ''), author: String(form.get('author') || ''), category: String(form.get('category') || ''),
      condition: String(form.get('condition') || ''), description: String(form.get('description') || ''), language: String(form.get('language') || ''),
      isbn: String(form.get('isbn') || ''), publisher: String(form.get('publisher') || ''), edition: String(form.get('edition') || ''),
      publicationYear: form.get('publicationYear') ? Number(form.get('publicationYear')) : null,
      lendingDurationDays: form.get('lendingDurationDays') ? Number(form.get('lendingDurationDays')) : null, coverImageUrl,
    }
    const response = await fetch('/api/books', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) { setError(result.error || 'The book could not be listed.'); setBusy(false); return }
    router.push(`/books/${result.id}`); router.refresh()
  }
  return <form className="auth-card" onSubmit={submit}>
    {error && <p role="alert" style={{ color: '#8b392e' }}>{error}</p>}
    <label htmlFor="title">Book title *</label><input id="title" name="title" required maxLength={180}/>
    <label htmlFor="author">Author *</label><input id="author" name="author" required maxLength={160}/>
    <label htmlFor="category">Category *</label><select id="category" name="category" required defaultValue=""><option value="" disabled>Choose a category</option>{categories.map((category) => <option key={category}>{category}</option>)}</select>
    <label htmlFor="condition">Condition *</label><select id="condition" name="condition" required>{['New','Like New','Very Good','Good','Acceptable'].map((condition) => <option key={condition}>{condition}</option>)}</select>
    <label htmlFor="description">Description</label><textarea id="description" name="description" rows={4} maxLength={4000}/>
    <label htmlFor="isbn">ISBN</label><input id="isbn" name="isbn" maxLength={24}/>
    <label htmlFor="publisher">Publisher</label><input id="publisher" name="publisher" maxLength={160}/>
    <label htmlFor="edition">Edition</label><input id="edition" name="edition" maxLength={100}/>
    <label htmlFor="publicationYear">Publication year</label><input id="publicationYear" name="publicationYear" type="number" min="1000" max="2100"/>
    <label htmlFor="language">Language</label><input id="language" name="language" maxLength={80}/>
    <label htmlFor="lendingDurationDays">Usual lending period (days)</label><input id="lendingDurationDays" name="lendingDurationDays" type="number" min="1" max="365"/>
    <label htmlFor="cover">Cover image (JPG, PNG, WebP; up to 5 MB)</label><input id="cover" name="cover" type="file" accept="image/jpeg,image/png,image/webp"/>
    <button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Adding book…' : 'List this book'}</button>
  </form>
}
