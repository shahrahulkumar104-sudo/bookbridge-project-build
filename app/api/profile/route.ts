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
  const { data:{ user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error:'Sign in is required.' }, { status:401 })
  const parsed = profileSchema.safeParse(await request.json().catch(()=>null))
  if (!parsed.success) return NextResponse.json({ error:'Please check the required profile fields and phone numbers.' }, { status:400 })
  const p = parsed.data
  const { error } = await supabase.from('profiles').update({ full_name:p.fullName, country_code:p.countryCode, mobile_number:p.mobileNumber, whatsapp_number:p.whatsappNumber, city:p.city, state:p.state || null, country:p.country, bio:p.bio || null, is_profile_complete:true }).eq('id',user.id)
  if (error) return NextResponse.json({ error:'Your profile could not be saved. Please try again.' }, { status:400 })
  return NextResponse.json({ saved:true })
}
