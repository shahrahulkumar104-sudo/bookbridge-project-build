'use client'

import { FormEvent, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'

type InitialProfile = { full_name?:string; mobile_number?:string; whatsapp_number?:string; country_code?:string; city?:string; state?:string|null; country?:string; bio?:string; is_profile_complete?:boolean } | null
const dialingCodes = [{name:'India',code:'+91'},{name:'Nepal',code:'+977'},{name:'United States',code:'+1'},{name:'United Kingdom',code:'+44'},{name:'Australia',code:'+61'},{name:'Germany',code:'+49'},{name:'France',code:'+33'},{name:'Japan',code:'+81'}]

export function ProfileForm({ initial, destination }: { initial: InitialProfile; destination: string }) {
  const [same, setSame] = useState(initial?.whatsapp_number === initial?.mobile_number && Boolean(initial?.mobile_number))
  const [busy, setBusy] = useState(false)
  const submissionInProgress = useRef(false)
  const [error, setError] = useState('')
  const router = useRouter()
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submissionInProgress.current) return

    const form = event.currentTarget
    const data = new FormData(form)
    setError('')
    const countryCode = String(data.get('countryCode') || '').trim()
    const clean = (value: FormDataEntryValue | null) => String(value || '').replace(/[^0-9]/g, '')
    const mobile = clean(data.get('mobile'))
    const whatsapp = same ? mobile : clean(data.get('whatsapp'))
    if (!/^\+(?:\d{1,3})$/.test(countryCode)) {
      setError('Select a valid country calling code.')
      return
    }
    const callingCodeLength = countryCode.replace(/\D/g, '').length
    if (mobile.length < 7 || mobile.length + callingCodeLength > 15 || whatsapp.length < 7 || whatsapp.length + callingCodeLength > 15) {
      setError('Enter phone numbers with 7 to 15 digits, including the country calling code.')
      return
    }

    submissionInProgress.current = true
    setBusy(true)
    try {
      const response = await fetch('/api/profile', {
        method:'PUT',
        headers:{ 'Content-Type':'application/json' },
        body:JSON.stringify({
          fullName:data.get('fullName'),
          countryCode,
          mobileNumber:`${countryCode}${mobile}`,
          whatsappNumber:`${countryCode}${whatsapp}`,
          city:data.get('city'),
          state:data.get('state'),
          country:data.get('country'),
          bio:data.get('bio'),
        }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || result.saved !== true) {
        setError(result.error || 'Your profile could not be saved. Please try again.')
        return
      }
      router.replace(destination)
      router.refresh()
    } catch {
      setError('We could not reach the library. Check your connection and try again.')
    } finally {
      submissionInProgress.current = false
      setBusy(false)
    }
  }
  const storedNumber = (value?: string) => value?.startsWith(initial?.country_code || '') ? value.slice((initial?.country_code || '').length) : value || ''
  return <form className="auth-card" onSubmit={submit}>
    {error && <p role="alert" style={{ color:'#8b392e' }}>{error}</p>}
    <label htmlFor="fullName">Full name *</label><input id="fullName" name="fullName" required maxLength={120} defaultValue={initial?.full_name || ''}/>
    <label htmlFor="countryCode">Country calling code *</label><input id="countryCode" name="countryCode" required pattern="\+[0-9]{1,3}" maxLength={4} list="country-code-options" placeholder="+91" defaultValue={initial?.country_code || ''}/><datalist id="country-code-options">{dialingCodes.map((item)=><option key={item.name} value={item.code}>{item.name}</option>)}</datalist>
    <label htmlFor="mobile">Mobile number *</label><input id="mobile" name="mobile" type="tel" required minLength={7} maxLength={18} defaultValue={storedNumber(initial?.mobile_number)}/>
    <label htmlFor="whatsapp">WhatsApp number *</label><input id="whatsapp" name="whatsapp" type="tel" required minLength={7} maxLength={18} defaultValue={storedNumber(initial?.whatsapp_number)} disabled={same}/>
    <label style={{ display:'flex',alignItems:'center',gap:9,fontWeight:500 }}><input type="checkbox" checked={same} onChange={(event)=>setSame(event.target.checked)}/> My WhatsApp number is the same as my mobile number.</label>
    <label htmlFor="city">City *</label><input id="city" name="city" required maxLength={120} defaultValue={initial?.city || ''}/>
    <label htmlFor="state">State / Province</label><input id="state" name="state" maxLength={120} defaultValue={initial?.state || ''}/>
    <label htmlFor="country">Country *</label><input id="country" name="country" required maxLength={120} defaultValue={initial?.country || ''}/>
    <label htmlFor="bio">Short bio (optional)</label><textarea id="bio" name="bio" rows={3} maxLength={500} defaultValue={initial?.bio || ''}/>
    <button className="button button-primary" type="submit" disabled={busy}>{busy ? 'Saving profile…' : 'Save and continue'}</button>
  </form>
}
