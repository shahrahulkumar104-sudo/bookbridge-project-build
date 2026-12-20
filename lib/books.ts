import { z } from 'zod'

export const BOOK_CATEGORIES = [
  'Engineering',
  'Computer Science',
  'Programming',
  'Mathematics',
  'Science',
  'Literature',
  'Fiction',
  'Non-fiction',
  'Competitive Exams',
  'Business',
  'Self-Development',
  'History',
  'Other',
] as const

export const BOOK_CONDITIONS = ['New', 'Like New', 'Good', 'Fair'] as const
export const ALL_BOOK_CONDITIONS = ['New', 'Like New', 'Very Good', 'Good', 'Fair', 'Acceptable'] as const
export const SHARING_TYPES = ['Borrow', 'Give Away', 'Exchange'] as const
export const INITIAL_AVAILABILITY_OPTIONS = [
  { value: 'available', label: 'Available' },
  { value: 'unavailable', label: 'Unavailable' },
] as const

export const BOOK_AVAILABILITY_STATUSES = [
  'available',
  'pending_request',
  'lent_out',
  'unavailable',
] as const

export const MAX_COVER_IMAGE_BYTES = 5 * 1024 * 1024
export const ALLOWED_COVER_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

export const bookPayloadSchema = z.object({
  title: z.string().trim().min(1, 'Book title is required.').max(180, 'Title must be 180 characters or fewer.'),
  author: z.string().trim().min(1, 'Author name is required.').max(160, 'Author must be 160 characters or fewer.'),
  category: z.string().trim().min(1, 'Choose a category.').max(80, 'Category must be 80 characters or fewer.'),
  condition: z.enum(ALL_BOOK_CONDITIONS, { message: 'Choose a valid book condition.' }),
  sharingType: z.enum(SHARING_TYPES, { message: 'Choose a valid sharing type.' }).default('Borrow'),
  availabilityStatus: z.enum(['available', 'unavailable']).optional().default('available'),
  description: z.string().trim().max(4000, 'Description must be 4,000 characters or fewer.').default(''),
  additionalNotes: z.string().trim().max(1000, 'Additional notes must be 1,000 characters or fewer.').default(''),
  isbn: z.string().trim().max(24, 'ISBN must be 24 characters or fewer.').default(''),
  language: z.string().trim().max(80).default(''),
  publisher: z.string().trim().max(160).default(''),
  edition: z.string().trim().max(100).default(''),
  publicationYear: z.number().int().min(1000).max(2100).nullable().optional(),
  lendingDurationDays: z.number().int().min(1).max(365).nullable().optional(),
  coverImageUrl: z.string().url().max(2048).nullable().optional(),
})

export const bookUpdatePayloadSchema = bookPayloadSchema.extend({
  availabilityStatus: z.enum(['available', 'unavailable']).optional(),
})

export function extractUserCoverPath(coverImageUrl: string, userId: string): string | null {
  const storageBase = process.env.NEXT_PUBLIC_SUPABASE_URL
  let storageOrigin = ''
  let coverUrl: URL | null = null
  try {
    if (storageBase) storageOrigin = new URL(storageBase).origin
    coverUrl = new URL(coverImageUrl)
  } catch {
    return null
  }
  const expectedPath = `/storage/v1/object/public/book-covers/${userId}/`
  const validObjectName = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}-[A-Za-z0-9._-]{1,100}$/i
  const objectName = coverUrl.pathname.startsWith(expectedPath) ? coverUrl.pathname.slice(expectedPath.length) : ''
  if (
    !storageOrigin ||
    coverUrl.origin !== storageOrigin ||
    coverUrl.username ||
    coverUrl.password ||
    coverUrl.search ||
    coverUrl.hash ||
    !validObjectName.test(objectName)
  ) {
    return null
  }
  return `${userId}/${objectName}`
}

export function isValidUserCoverUrl(coverImageUrl: string, userId: string): boolean {
  return extractUserCoverPath(coverImageUrl, userId) !== null
}

export function cleanSearchTerm(value: string, maxLength = 80): string {
  return value
    .slice(0, maxLength)
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export type SupabaseErrorLike = {
  code?: string | null
  message?: string | null
  details?: string | null
  hint?: string | null
}

export function mapBookDatabaseError(
  error: SupabaseErrorLike | null | undefined,
  fallbackMessage: string,
): { status: number; error: string; code?: string } {
  const code = error?.code ?? undefined
  if (code === 'PGRST204' || code === '42703') {
    return {
      status: 503,
      code,
      error:
        'Database schema is missing required book columns (sharing_type / additional_notes). Apply migration 202612190001_books_sharing_type_notes_fair.sql.',
    }
  }
  if (code === '23514' || code === '22P02' || code === '23502' || code === '22001') {
    return {
      status: 400,
      code,
      error:
        process.env.NODE_ENV === 'development' && error?.message
          ? `Database constraint error: ${error.message}`
          : 'One or more book fields violate database constraints or length limits. Please check your input.',
    }
  }
  if (code === '23503') {
    return {
      status: 403,
      code,
      error: 'Your user profile record could not be linked to this book. Please complete your profile first.',
    }
  }
  if (code === '23505') {
    return {
      status: 409,
      code,
      error: 'A conflicting book record already exists.',
    }
  }
  if (code === '42501') {
    return {
      status: 403,
      code,
      error: 'You do not have permission to perform this action. Ensure your profile is complete and active.',
    }
  }
  return {
    status: 500,
    code,
    error: process.env.NODE_ENV === 'development' && error?.message ? error.message : fallbackMessage,
  }
}
