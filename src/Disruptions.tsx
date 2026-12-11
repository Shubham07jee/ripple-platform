import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertTriangle, Clock3, Edit3, Loader2, Plus, RefreshCw, Search, X } from 'lucide-react'
import { supabase } from './lib/supabase'
import { useRippleAuth } from './auth/AuthContext'
import './disruptions.css'

type AssetType = 'supplier' | 'facility' | 'material' | 'route'
type Asset = { id: string; name: string; code?: string | null; city?: string | null }
type Disruption = {
  id: string; name: string; disruption_type: string; affected_entity_type: AssetType
  affected_entity_id: string; severity: string; description: string | null
  starts_at: string; ends_at: string | null; status: string; created_at: string
}
const types = ['supplier_failure','facility_shutdown','transport_delay','material_shortage','natural_disaster','quality_issue','other']
const labels: Record<string,string> = { supplier_failure:'Supplier failure', facility_shutdown:'Facility shutdown', transport_delay:'Transport delay', material_shortage:'Material shortage', natural_disaster:'Natural disaster', quality_issue:'Quality issue', other:'Other' }
const empty = { name:'', disruption_type:'supplier_failure', affected_entity_type:'supplier' as AssetType, affected_entity_id:'', severity:'medium', description:'', starts_at:new Date().toISOString().slice(0,16), ends_at:'', status:'active' }

export default function Disruptions() {
  const { workspace, user, role } = useRippleAuth()
  const [rows,setRows] = useState<Disruption[]>([])
  const [assets,setAssets] = useState<Record<AssetType,Asset[]>>({supplier:[],facility:[],material:[],route:[]})
  const [form,setForm] = useState(empty)
  const [editing,setEditing] = useState<string|null>(null)
  const [modal,setModal] = useState(false)
  const [loading,setLoading] = useState(true)
  const [saving,setSaving] = useState(false)
  const [error,setError] = useState('')
  const [notice,setNotice] = useState('')
  const [search,setSearch] = useState('')
  const [filter,setFilter] = useState('all')
  const canEdit = ['owner','admin','analyst'].includes(role)

  const load = useCallback(async () => {
    setLoading(true); setError('')
    const [d,s,f,m,r] = await Promise.all([
      supabase.from('disruptions').select('*').eq('organization_id',workspace.id).order('created_at',{ascending:false}),
      supabase.from('suppliers').select('id,name,code,city').eq('organization_id',workspace.id).neq('status','archived').order('name'),
      supabase.from('facilities').select('id,name,code,city').eq('organization_id',workspace.id).neq('status','archived').order('name'),
      supabase.from('materials').select('id,name,sku,category').eq('organization_id',workspace.id).neq('status','archived').order('name'),
      supabase.from('routes').select('id,name,code,transport_mode').eq('organization_id',workspace.id).neq('status','archived').order('name'),
    ])
    if(d.error) setError(d.error.message); else setRows((d.data ?? []) as Disruption[])
    if(s.error || f.error || m.error || r.error) setError(v=>v || s.error?.message || f.error?.message || m.error?.message || r.error?.message || 'Could not load network assets.')
    setAssets({supplier:s.data??[],facility:f.data??[],material:m.data??[],route:r.data??[]})
    setLoading(false)
  },[workspace.id])
  useEffect(()=>{ void load() },[load])

  const visible = useMemo(()=>rows.filter(x=>(filter==='all'||x.status===filter) && `${x.name} ${x.disruption_type} ${x.severity} ${x.status}`.toLowerCase().includes(search.toLowerCase())),[rows,filter,search])
  const assetName = (x:Disruption) => assets[x.affected_entity_type]?.find(a=>a.id===x.affected_entity_id)?.name ?? 'Asset unavailable'
  function openNew(){setEditing(null);setForm({...empty,starts_at:new Date().toISOString().slice(0,16)});setError('');setNotice('');setModal(true)}
  function openEdit(x:Disruption){setEditing(x.id);setForm({name:x.name,disruption_type:x.disruption_type,affected_entity_type:x.affected_entity_type,affected_entity_id:x.affected_entity_id,severity:x.severity,description:x.description??'',starts_at:new Date(x.starts_at).toISOString().slice(0,16),ends_at:x.ends_at?new Date(x.ends_at).toISOString().slice(0,16):'',status:x.status});setError('');setNotice('');setModal(true)}
  async function save(e:FormEvent<HTMLFormElement>){e.preventDefault();setSaving(true);setError('')
    if(!form.name.trim()||!form.affected_entity_id){setError('Enter a name and select an affected asset.');setSaving(false);return}
    const start=new Date(form.starts_at);const end=form.ends_at?new Date(form.ends_at):null
    if(Number.isNaN(start.getTime())||(end&&end<start)){setError('End time must be after the start time.');setSaving(false);return}
    const payload={organization_id:workspace.id,name:form.name.trim(),disruption_type:form.disruption_type,affected_entity_type:form.affected_entity_type,affected_entity_id:form.affected_entity_id,severity:form.severity,description:form.description.trim()||null,starts_at:start.toISOString(),ends_at:end?.toISOString()??null,status:form.status}
    const result=editing?await supabase.from('disruptions').update(payload).eq('id',editing).eq('organization_id',workspace.id):await supabase.from('disruptions').insert({...payload,created_by:user.id})
    if(result.error)setError(result.error.message);else{setModal(false);setNotice(editing?'Disruption updated.':'Disruption created.');await load()}
    setSaving(false)
  }
  async function setStatus(x:Disruption,status:string){setError('');setNotice('');const result=await supabase.from('disruptions').update({status,ends_at:status==='resolved'?new Date().toISOString():x.ends_at}).eq('id',x.id).eq('organization_id',workspace.id);if(result.error)setError(result.error.message);else{setNotice(`Disruption marked ${status}.`);await load()}}
  const counts={active:rows.filter(x=>x.status==='active').length,critical:rows.filter(x=>x.severity==='critical'&&x.status==='active').length,resolved:rows.filter(x=>x.status==='resolved').length}
  return <section className="disruptions-module">
    <div className="dm-stats"><div><strong>{rows.length}</strong><span>Total disruptions</span></div><div><strong>{counts.active}</strong><span>Active</span></div><div><strong>{counts.critical}</strong><span>Critical active</span></div><div><strong>{counts.resolved}</strong><span>Resolved</span></div></div>
    <div className="dm-panel">
      <div className="dm-toolbar"><div><h2>Disruption register</h2><p>Workspace records linked to your supply network.</p></div><div className="dm-actions"><button className="dm-secondary" onClick={()=>void load()}><RefreshCw size={15}/> Refresh</button>{canEdit&&<button className="dm-primary" onClick={openNew}><Plus size={16}/> New disruption</button>}</div></div>
      {notice&&<div className="dm-notice">{notice}</div>}{error&&<div className="dm-error">{error}</div>}
      <div className="dm-filters"><label><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search disruptions"/></label><select value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All statuses</option><option value="draft">Draft</option><option value="active">Active</option><option value="resolved">Resolved</option><option value="cancelled">Cancelled</option></select></div>
      {loading?<div className="dm-empty"><Loader2 className="dm-spin"/> Loading disruptions…</div>:visible.length===0?<div className="dm-empty"><AlertTriangle size={24}/><strong>{rows.length?'No matching disruptions':'No disruptions recorded yet'}</strong><span>{rows.length?'Try changing your search or status filter.':'Create a disruption to begin tracking an operational issue.'}</span>{canEdit&&<button className="dm-primary" onClick={openNew}><Plus size={15}/> Create first disruption</button>}</div>:
      <div className="dm-table-wrap"><table className="dm-table"><thead><tr><th>Disruption</th><th>Affected asset</th><th>Severity</th><th>Status</th><th>Start time</th><th>Actions</th></tr></thead><tbody>{visible.map(x=><tr key={x.id}><td><strong>{x.name}</strong><small>{labels[x.disruption_type]??x.disruption_type.replaceAll('_',' ')}</small></td><td>{assetName(x)}<small>{x.affected_entity_type}</small></td><td><span className={`dm-pill dm-${x.severity}`}>{x.severity}</span></td><td><span className={`dm-pill dm-${x.status}`}>{x.status}</span></td><td>{new Date(x.starts_at).toLocaleString()}</td><td><div className="dm-row-actions">{canEdit&&<button title="Edit disruption" onClick={()=>openEdit(x)}><Edit3 size={15}/></button>}{canEdit&&x.status!=='resolved'&&x.status!=='cancelled'&&<button onClick={()=>void setStatus(x,'resolved')}>Resolve</button>}</div></td></tr>)}</tbody></table></div>}
      <div className="dm-foot"><Clock3 size={14}/> Disruption records are scoped to this workspace by Supabase Row Level Security.</div>
    </div>
    {modal&&<div className="dm-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(false)}}><form className="dm-modal" onSubmit={save}><div className="dm-modal-head"><div><span>SUPPLY CHAIN EVENT</span><h2>{editing?'Edit disruption':'New disruption'}</h2></div><button type="button" onClick={()=>setModal(false)} aria-label="Close"><X size={19}/></button></div>
      {error&&<div className="dm-error">{error}</div>}
      <label>Disruption name<input required maxLength={140} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Supplier production delay"/></label>
      <div className="dm-form-grid"><label>Disruption type<select value={form.disruption_type} onChange={e=>setForm({...form,disruption_type:e.target.value})}>{types.map(t=><option key={t} value={t}>{labels[t]}</option>)}</select></label><label>Severity<select value={form.severity} onChange={e=>setForm({...form,severity:e.target.value})}>{['low','medium','high','critical'].map(v=><option key={v}>{v}</option>)}</select></label></div>
      <div className="dm-form-grid"><label>Affected asset type<select value={form.affected_entity_type} onChange={e=>setForm({...form,affected_entity_type:e.target.value as AssetType,affected_entity_id:''})}>{(['supplier','facility','material','route'] as AssetType[]).map(t=><option key={t} value={t}>{t[0].toUpperCase()+t.slice(1)}</option>)}</select></label><label>Affected asset<select required value={form.affected_entity_id} onChange={e=>setForm({...form,affected_entity_id:e.target.value})}><option value="">Select asset</option>{assets[form.affected_entity_type].map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label></div>
      <label>Description<textarea rows={3} maxLength={2000} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Describe what happened and any known operational context."/></label>
      <div className="dm-form-grid"><label>Start time<input type="datetime-local" required value={form.starts_at} onChange={e=>setForm({...form,starts_at:e.target.value})}/></label><label>Expected / actual end<input type="datetime-local" value={form.ends_at} onChange={e=>setForm({...form,ends_at:e.target.value})}/></label></div>
      <label>Status<select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}>{['draft','active','resolved','cancelled'].map(v=><option key={v}>{v}</option>)}</select></label>
      <div className="dm-modal-actions"><button type="button" className="dm-secondary" onClick={()=>setModal(false)}>Cancel</button><button className="dm-primary" disabled={saving}>{saving?<><Loader2 className="dm-spin" size={15}/> Saving…</>:'Save disruption'}</button></div>
    </form></div>}
  </section>
}
