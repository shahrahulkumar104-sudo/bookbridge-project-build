import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const schema=z.object({status:z.enum(['available','unavailable','removed'])})
export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params
  if(!z.string().uuid().safeParse(id).success)return NextResponse.json({error:'Invalid book.'},{status:400})
  const input=schema.safeParse(await request.json().catch(()=>null))
  if(!input.success)return NextResponse.json({error:'Choose a valid availability status.'},{status:400})
  const supabase=await createClient()
  if(!supabase)return NextResponse.json({error:'Library connection is not configured.'},{status:503})
  const {data:{user}}=await supabase.auth.getUser()
  if(!user)return NextResponse.json({error:'Sign in is required.'},{status:401})
  const {error}=await supabase.rpc('set_book_availability',{p_book_id:id,p_status:input.data.status})
  if(error)return NextResponse.json({error:'This book cannot be updated while it has an active lending.'},{status:409})
  return NextResponse.json({updated:true})
}
