import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const schema=z.object({action:z.enum(['reject','cancel'])})
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params
  if(!z.string().uuid().safeParse(id).success)return NextResponse.json({error:'Invalid request.'},{status:400})
  const input=schema.safeParse(await request.json().catch(()=>null))
  if(!input.success)return NextResponse.json({error:'Invalid request action.'},{status:400})
  const supabase=await createClient()
  if(!supabase)return NextResponse.json({error:'Library connection is not configured.'},{status:503})
  const {data:{user}}=await supabase.auth.getUser()
  if(!user)return NextResponse.json({error:'Sign in is required.'},{status:401})
  const {error}=await supabase.rpc('respond_to_borrow_request',{p_request_id:id,p_action:input.data.action})
  if(error)return NextResponse.json({error:'This request could not be updated. It may no longer be pending.'},{status:409})
  return NextResponse.json({updated:true})
}
