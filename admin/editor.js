'use strict'
const $=s=>document.querySelector(s)
const labels=['Название вкладки','Имя','Меню · Работы','Меню · Обо мне','Кнопка связи','Заголовок на обложке','Подпись на обложке','Кнопка перемешивания','Копирайт','Заголовок галереи','Все фотографии','Первая категория','Вторая категория','Заголовок биографии','О себе','Приглашение к съёмке','Ссылка Instagram','Ссылка Telegram','Электронная почта','Название Instagram','Название Telegram','Закрыть фото','Предыдущий кадр','Следующий кадр']
let base,data,tab=0,dirty=false,busy=false
const uploads=new Map()
function el(tag,parent,text){
 const node=document.createElement(tag)
 if(text!==undefined)node.textContent=text
 parent.append(node)
 return node
}
function change(){
 dirty=true
 $('#state').textContent='Есть неопубликованные изменения'
 $('#publish').disabled=false
}
function reset(){
 for(const u of uploads.values())URL.revokeObjectURL(u.url)
 uploads.clear()
 data=structuredClone(base)
 dirty=false
 $('#state').textContent='Нет изменений'
 $('#publish').disabled=true
 render()
}
function picker(replace){
 const input=document.createElement('input')
 input.type='file';input.multiple=!replace;input.accept='image/jpeg,image/png,image/webp'
 input.onchange=async()=>{
  busy=true;$('main').inert=true;$('header').inert=true
  let failed=0
  for(const file of input.files){
   try{
    const img=await createImageBitmap(file)
    const canvas=document.createElement('canvas'),scale=Math.min(1,2000/Math.max(img.width,img.height))
    canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale)
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);img.close()
    const blob=await new Promise(r=>canvas.toBlob(r,'image/jpeg',.9))
    const src=crypto.randomUUID()+'.jpg'
    uploads.set(src,{blob,url:URL.createObjectURL(blob)})
    if(replace){
     data.deck=data.deck.map(id=>id===replace.src?src:id)
     replace.src=src
    }else{
     data.photos.push({src,alt:'Фотография',category:0,gallery:tab===1})
     if(!tab)data.deck.push(src)
    }
    change()
   }catch{failed++}
  }
  busy=false;$('main').inert=false;$('header').inert=false;render()
  if(failed)$('#msg').textContent='Не удалось открыть файлов: '+failed+'. Используйте JPEG, PNG или WebP.'
  else if(!replace)$('#tiles').lastChild?.scrollIntoView({block:'center'})
 }
 input.click()
}
function move(id,delta){
 const a=tab?data.photos:data.deck
 const positions=a.map((p,i)=>!tab||p.gallery?i:-1).filter(i=>i>=0)
 const i=positions.findIndex(k=>(tab?a[k].src:a[k])===id)
 const x=positions[i],y=positions[i+delta]
 if(y===undefined)return
 ;[a[x],a[y]]=[a[y],a[x]]
 change();render()
 $('#tiles').children[i+delta].scrollIntoView({block:'nearest'})
}
function tile(p,i,total){
 const a=el('article',$('#tiles')),id=p.src
 const img=el('img',a);img.loading='lazy';img.src=uploads.get(id)?.url||'../'+id;img.alt=p.alt
 el('b',a,(i+1)+' / '+total+(!tab&&i<5?(i===2?' · Центр':' · Обложка'):''))
 const desc=el('input',a);desc.value=p.alt;desc.setAttribute('aria-label','Описание фото');desc.oninput=()=>{p.alt=desc.value;change()}
 const cat=el('select',a);cat.setAttribute('aria-label','Категория')
 data.text.slice(11,13).forEach(n=>el('option',cat,n))
 cat.selectedIndex=p.category;cat.onchange=()=>{p.category=cat.selectedIndex;change()}
 const label=el('label',a),box=el('input',label);box.type='checkbox'
 label.append(tab?' В карусели':' В галерее')
 box.checked=tab?data.deck.includes(id):p.gallery
 box.onchange=()=>{
  if(tab)data.deck=box.checked?[...data.deck,id]:data.deck.filter(x=>x!==id)
  else p.gallery=box.checked
  change()
 }
 const row=el('div',a);row.className='actions'
 function button(name,fn){const b=el('button',row,name);b.onclick=fn;return b}
 button('Раньше',()=>move(id,-1)).disabled=!i
 button('Позже',()=>move(id,1)).disabled=i===total-1
 if(!tab&&i>=5)button('В центр',()=>move(id,2-i))
 if(tab&&i)button('В начало',()=>move(id,-i))
 button('Заменить',()=>{
  if(!p.gallery||!data.deck.includes(id)||confirm('Заменить фото и в карусели, и в галерее? Чтобы изменить только один раздел, сначала снимите галочку у второго.'))picker(p)
 })
 button('Убрать',()=>{
  const shared=p.gallery&&data.deck.includes(id)
  if(!shared&&!confirm('Убрать фотографию с сайта? До публикации можно отменить все правки.'))return
  if(tab)p.gallery=false
  else data.deck=data.deck.filter(x=>x!==id)
  if(!shared)data.photos=data.photos.filter(x=>x!==p)
  change();render()
 }).className='danger'
}
function render(){
 document.querySelectorAll('nav button').forEach((b,i)=>{b.classList.toggle('active',i===tab);b.onclick=()=>{tab=i;render()}})
 $('#fields').replaceChildren();$('#tiles').replaceChildren();$('#msg').textContent=''
 $('#add').hidden=tab===2
 $('h1').textContent=['Карусель','Галерея','Тексты и контакты'][tab]
 $('#hint').textContent=['Первые пять снимков видны при открытии сайта. Третий — в центре. Остальные участвуют в перемешивании.','Меняйте порядок и категорию снимков. Галочка добавляет фото в карусель. Кнопка «Убрать» снимает его только с галереи.','Все поля обязательны. Проверьте длинные надписи в предпросмотре.'][tab]
 if(tab===2){
  data.text.forEach((value,i)=>{
   const long=i===14||i===15
   const label=el('label',$('#fields'),labels[i]);label.className='field'+(long?' wide':'')
   const input=el(long?'textarea':'input',label);input.value=value
   input.oninput=()=>{data.text[i]=input.value;change()}
  })
 }else{
  const arr=tab?data.photos.filter(p=>p.gallery):data.deck.map(id=>data.photos.find(p=>p.src===id))
  arr.forEach((p,i)=>tile(p,i,arr.length))
 }
}
function valid(){
 let message=''
 if(data.deck.length<5)message='В карусели нужно минимум пять фотографий.'
 else if(!data.photos.some(p=>p.gallery))message='Добавьте хотя бы одну фотографию в галерею.'
 else if(data.text.some(v=>!v.trim()))message='Заполните все поля в разделе «Тексты».'
 else if(!data.text.slice(16,18).every(v=>/^https:\/\/[^\s]+$/i.test(v)&&URL.canParse(v))||!/^\S+@\S+\.\S+$/.test(data.text[18]))message='Проверьте ссылки HTTPS и почту.'
 if(message)alert(message)
 return !message
}
$('#add').onclick=()=>picker()
$('#reset').onclick=()=>{if(!dirty||confirm('Сбросить все неопубликованные изменения?'))reset()}
$('#preview').onclick=()=>{
 if(!valid())return
 window.previewData=structuredClone(data)
 const url=id=>uploads.get(id)?.url||id
 previewData.deck=previewData.deck.map(url)
 previewData.photos.forEach(p=>p.src=url(p.src))
 $('iframe').src='../?preview'
 $('#view').showModal()
}
$('#back').onclick=()=>$('#view').close()
$('#view').onclose=()=>$('iframe').src='about:blank'
window.onbeforeunload=e=>{if(dirty||busy){e.preventDefault();e.returnValue=true}}
$('#publish').disabled=true
$('#publish').onclick=()=>{if(valid()){$('#error').textContent='';$('#auth').showModal()}}
$('#cancel').onclick=()=>$('#auth').close()
$('#auth').oncancel=e=>{if(busy)e.preventDefault()}
$('#auth').onclose=()=>$('#key').value=''
fetch('../portfolio.json',{cache:'no-store'}).then(r=>r.json()).then(d=>{
 base=d;reset();$('main').inert=false
}).catch(()=>$('#msg').textContent='Не удалось загрузить данные. Обновите страницу.')
async function publish(token){
 const stale='На GitHub уже есть новые правки. Сравните их в отдельной вкладке и обновите редактор.'
 async function api(path,body,method=body?'POST':'GET'){
  const r=await fetch('https://api.github.com/repos/psshamshin/kesha-portfolio/git/'+path,{
   method,cache:'no-store',redirect:'error',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:body?JSON.stringify(body):undefined
  })
  if(!r.ok)throw Error([401,403,404].includes(r.status)?'Проверьте токен и доступ Contents к репозиторию.':r.status===409||r.status===422?stale:'Ошибка GitHub '+r.status)
  return r.json()
 }
 const ref=await api('ref/heads/main')
 const head=await api('commits/'+ref.object.sha)
 const current=await api('trees/'+head.tree.sha)
 const file=current.tree.find(f=>f.path==='portfolio.json')
 if(!file)throw Error(stale)
 const remote=await api('blobs/'+file.sha)
 const saved=JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(remote.content),c=>c.charCodeAt(0))))
 if(JSON.stringify(saved)!==JSON.stringify(base))throw Error(stale)
 const tree=[{path:'portfolio.json',mode:'100644',type:'blob',content:JSON.stringify(data,null,2)+'\n'}]
 for(const p of data.photos){
  const u=uploads.get(p.src)
  if(!u)continue
  const content=await new Promise((resolve,reject)=>{
   const reader=new FileReader()
   reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(u.blob)
  })
  const blob=await api('blobs',{content,encoding:'base64'})
  tree.push({path:p.src,mode:'100644',type:'blob',sha:blob.sha})
 }
 for(const p of base.photos){
  if(/^[a-z0-9-]+\.jpg$/.test(p.src)&&!data.photos.some(x=>x.src===p.src))tree.push({path:p.src,mode:'100644',type:'blob',sha:null})
 }
 const next=await api('trees',{base_tree:head.tree.sha,tree})
 const commit=await api('commits',{message:'Update portfolio from editor',parents:[head.sha],tree:next.sha})
 await api('refs/heads/main',{sha:commit.sha,force:false},'PATCH')
}
$('#send').onclick=async()=>{
 const token=$('#key').value.trim()
 if(!token){$('#error').textContent='Введите токен GitHub.';return}
 $('#key').value=''
 busy=true;$('#send').disabled=$('#cancel').disabled=true
 $('#error').textContent='Сохраняем изменения…'
 try{
  await publish(token)
  base=structuredClone(data);dirty=false
  $('#publish').disabled=true;$('#state').textContent='Сохранено в GitHub'
  $('#auth').close()
  $('#msg').textContent='Изменения отправлены. GitHub Pages обновится после сборки. '
  const link=el('a',$('#msg'),'Открыть сайт');link.href='../';link.target='_blank'
 }catch(e){$('#error').textContent=e.message||'Не удалось сохранить. Проверьте соединение.'}
 finally{busy=false;$('#send').disabled=$('#cancel').disabled=false}
}
