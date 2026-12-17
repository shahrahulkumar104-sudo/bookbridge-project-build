import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const profileSchema = z.object({
  fullName:z.string().trim().min(2).max(120),
  countryCode:z.string().regex(/^\+(?:\d{1,3})$/),
  mobileNumber:z.string().regex(/^\+\d{7,15}$/),
  whatsappNumber:z.string().regex(/^\+\d{7,15}$/),
  city:z.string().trim().min(1).max(120), state:z.string().trim().max(120).nullable().optional(),
  country:z.string().trim().min(1).max(120), bio:z.string().trim().max(500).nullable().optional(),
}).refine((profile)=>profile.mobileNumber.startsWith(profile.countryCode) && profile.whatsappNumber.startsWith(profile.countryCode), { message:'Phone number must match the selected country code.' })

export async function PUT(request: Request) {
  const supabase = await createClient()
  if (!supabase) return NextResponse.json({ error:'Library connection is not configured.' }, { status:503 })

  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) return NextResponse.json({ error:'Sign in is required.' }, { status:401 })

  const parsed = profileSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error:'Please check the required profile fields and phone numbers.' }, { status:400 })

  const profile = parsed.data
  const { data: savedProfile, error } = await supabase.from('profiles').upsert({
    id: user.id,
    full_name: profile.fullName,
    email: user.email ?? null,
    country_code: profile.countryCode,
    mobile_number: profile.mobileNumber,
    whatsapp_number: profile.whatsappNumber,
    city: profile.city,
    state: profile.state || null,
    country: profile.country,
    bio: profile.bio || null,
    is_profile_complete: true,
  }, { onConflict:'id' }).select('id,is_profile_complete').single()

  if (error || savedProfile?.id !== user.id || !savedProfile.is_profile_complete) {
    if (error?.code === '42501') {
      return NextResponse.json({ error:'Your profile could not be saved because the database permissions are not configured correctly.' }, { status:500 })
    }
    if (error?.code === 'PGRST204' || error?.code === '42703') {
      return NextResponse.json({ error:'The profile database needs its latest schema update before your details can be saved.' }, { status:503 })
    }
    return NextResponse.json({ error:'Your profile could not be saved. Please try again.' }, { status:500 })
  }

  return NextResponse.json({ saved:true })
}
