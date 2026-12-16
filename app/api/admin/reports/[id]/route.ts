import {NextResponse} from 'next/server'
import {z} from 'zod'
import {createClient} from '@/lib/supabase/server'
export async function PATCH(request:Request,{params}:{params:Promise<{id:string}>}) {
 const {id}=await params
 if(!z.string().uuid().safeParse(id).success)return NextResponse.json({error:'Invalid report.'},{status:400})
 const input=z.object({status:z.enum(['reviewing','resolved','dismissed'])}).safeParse(await request.json().catch(()=>null))
 if(!input.success)return NextResponse.json({error:'Invalid report status.'},{status:400})
 const supabase=await createClient()
 if(!supabase)return NextResponse.json({error:'Library connection is not configured.'},{status:503})
 const {data:{user}}=await supabase.auth.getUser()
 if(!user)return NextResponse.json({error:'Sign in is required.'},{status:401})
 const {error}=await supabase.rpc('admin_update_report',{p_report_id:id,p_status:input.data.status})
 if(error)return NextResponse.json({error:'Report status could not be changed.'},{status:403})
 return NextResponse.json({updated:true})
}
