'use client'

import { FormEvent, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

const categories = ['Engineering','Computer Science','Programming','Mathematics','Science','Literature','Fiction','Non-fiction','Competitive Exams','Business','Self-Development','History','Other']

type BookDraft = {
  id: string
  title: string
  author: string
  category: string
  description: string | null
  condition: 'New' | 'Like New' | 'Very Good' | 'Good' | 'Acceptable'
  language: string | null
  isbn: string | null
  publisher: string | null
  edition: string | null
  publication_year: number | null
  lending_duration_days: number | null
  cover_image_url: string | null
}

export function AddBookForm({ book }: { book?: BookDraft }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setError('')
    const form = new FormData(event.currentTarget)
    let coverImageUrl: string | null = book?.cover_image_url ?? null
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
    const response = await fetch(book ? `/api/books/${book.id}` : '/api/books', { method: book ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) { setError(result.error || 'The book could not be saved.'); setBusy(false); return }
    router.push(`/books/${result.id}`); router.refresh()
  }
  return <form className="auth-card" onSubmit={submit}>
    {error && <p role="alert" style={{ color: '#8b392e' }}>{error}</p>}
    <label htmlFor="title">Book title *</label><input id="title" name="title" required maxLength={180} defaultValue={book?.title ?? ''}/>
    <label htmlFor="author">Author *</label><input id="author" name="author" required maxLength={160} defaultValue={book?.author ?? ''}/>
    <label htmlFor="category">Category *</label><select id="category" name="category" required defaultValue={book?.category ?? ''}><option value="" disabled>Choose a category</option>{categories.map((category) => <option key={category}>{category}</option>)}</select>
    <label htmlFor="condition">Condition *</label><select id="condition" name="condition" required defaultValue={book?.condition ?? 'New'}>{['New','Like New','Very Good','Good','Acceptable'].map((condition) => <option key={condition}>{condition}</option>)}</select>
    <label htmlFor="description">Description</label><textarea id="description" name="description" rows={4} maxLength={4000} defaultValue={book?.description ?? ''}/>
    <label htmlFor="isbn">ISBN</label><input id="isbn" name="isbn" maxLength={24} defaultValue={book?.isbn ?? ''}/>
    <label htmlFor="publisher">Publisher</label><input id="publisher" name="publisher" maxLength={160} defaultValue={book?.publisher ?? ''}/>
    <label htmlFor="edition">Edition</label><input id="edition" name="edition" maxLength={100} defaultValue={book?.edition ?? ''}/>
    <label htmlFor="publicationYear">Publication year</label><input id="publicationYear" name="publicationYear" type="number" min="1000" max="2100" defaultValue={book?.publication_year ?? ''}/>
    <label htmlFor="language">Language</label><input id="language" name="language" maxLength={80} defaultValue={book?.language ?? ''}/>
    <label htmlFor="lendingDurationDays">Usual lending period (days)</label><input id="lendingDurationDays" name="lendingDurationDays" type="number" min="1" max="365" defaultValue={book?.lending_duration_days ?? ''}/>
    {book?.cover_image_url && <p>Current cover image will be kept unless you choose a replacement.</p>}
    <label htmlFor="cover">Cover image (JPG, PNG, WebP; up to 5 MB)</label><input id="cover" name="cover" type="file" accept="image/jpeg,image/png,image/webp"/>
    <button className="button button-primary" type="submit" disabled={busy}>{busy ? (book ? 'Saving changes…' : 'Adding book…') : (book ? 'Save changes' : 'List this book')}</button>
  </form>
}
