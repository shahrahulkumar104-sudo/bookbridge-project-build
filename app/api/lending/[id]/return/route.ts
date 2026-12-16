import { NextResponse } from 'next/server'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const schema=z.object({relist:z.boolean().default(false)})
export async function POST(request:Request,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params
  if(!z.string().uuid().safeParse(id).success)return NextResponse.json({error:'Invalid lending record.'},{status:400})
  const parsed=schema.safeParse(await request.json().catch(()=>({})))
  if(!parsed.success)return NextResponse.json({error:'Invalid return confirmation.'},{status:400})
  const supabase=await createClient()
  if(!supabase)return NextResponse.json({error:'Library connection is not configured.'},{status:503})
  const {data:{user}}=await supabase.auth.getUser()
  if(!user)return NextResponse.json({error:'Sign in is required.'},{status:401})
  const {data,error}=await supabase.rpc('confirm_lending_return',{p_transaction_id:id,p_relist:parsed.data.relist})
  if(error)return NextResponse.json({error:'Return confirmation could not be recorded.'},{status:409})
  return NextResponse.json({status:data})
}
