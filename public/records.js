const aliases = new Map(Object.entries({
  adres:'Address',addr:'Address',stat:'State','the name of the father':"Father’s name",
  'the date of registration':'Registration date',name:'Full name',mobile:'Mobile phone',
  'e-mail':'Email'
}))

export function parseRecords(data){
  const records=[]
  const messages=Array.isArray(data.messages)?data.messages.filter(m=>typeof m==='string'&&m.trim()):[]
  for(const message of messages.length?messages:[data.response]){
    if(typeof message!=='string') continue
    let fields=[]
    const finish=()=>{
      if(fields.length) records.push(fields)
      fields=[]
    }
    for(const line of message.split(/\r?\n/)){
      if(!line.trim()){finish();continue}
      const match=line.replace(/^[^\p{L}\p{N}]+/u,'').match(/^([\p{L}][\p{L}\p{M}\d ._()'’/#-]{0,64})[:：]\s*(.+)$/u)
      if(!match || !match[2].trim() || /^(https?|ftp)$/i.test(match[1])) continue
      const key=match[1].trim().toLowerCase()
      // Bot footers can appear alone or alongside customer fields.
      if(/^(?:(?:backup|mirror|telegram)\s+)?bot(?:\s+mirror)?$|^(?:bot\s+)?mirrors?(?:\s*\(.*\))?$/.test(key)) continue
      const label=aliases.get(key)??key[0].toUpperCase()+key.slice(1)
      fields.push([label,match[2].trim()])
    }
    finish()
  }
  return records
}

export class Records {
  items=[]
  index=0
  cursor=null
  seen=new Set()
  get more(){return this.index+1<this.items.length||!!this.cursor}
  append(data){
    const records=parseRecords(data)
    const next=data.pagination?.nextCursor
    this.cursor=typeof next==='string'&&next.trim()&&!this.seen.has(next)?next:null
    if(this.cursor) this.seen.add(this.cursor)
    this.items.push(...records)
    return records.length
  }
  async next(fetchPage){
    if(this.index+1<this.items.length){this.index++;return}
    if(!this.cursor)return
    const count=this.append(await fetchPage(this.cursor))
    if(count && this.items.length>count) this.index++
    return count
  }
}
