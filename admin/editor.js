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
    if(replace && replace.gallery && data.deck.includes(replace.src)){
     const old=replace.src
     if(tab){
      data.photos.push({...replace,gallery:false})
      replace.src=src
     }else{
      data.photos.push({...replace,src,gallery:false})
      data.deck=data.deck.map(id=>id===old?src:id)
     }
    }else if(replace){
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
 const visible=positions.map(k=>a[k])
 visible.splice(i+delta,0,visible.splice(i,1)[0])
 positions.forEach((k,n)=>a[k]=visible[n])
 change();render()
 $('#tiles').children[i+delta].scrollIntoView({block:'nearest'})
}
function tile(p,i,total){
 const a=el('article',$('#tiles')),id=p.src
 const shot=el('div',a);shot.className='shot'
 const img=el('img',shot);img.loading='lazy';img.src=uploads.get(id)?.url||photoURL(id);img.alt=p.alt
 const grip=el('span',shot,'⠿');grip.className='grip';grip.title='Перетащить фотографию'
 shot.onpointerdown=e=>beginDrag(e,shot,img,id,i)
 el('b',a,(i+1)+' / '+total+(!tab&&i<5?(i===2?' · Центр':' · Обложка'):''))
 const desc=el('input',a);desc.value=p.alt;desc.setAttribute('aria-label','Описание фото');desc.oninput=()=>{p.alt=desc.value;change()}
 if(tab){
  const cat=el('select',a);cat.setAttribute('aria-label','Категория')
  data.text.slice(11,13).forEach(n=>el('option',cat,n))
  cat.selectedIndex=p.category;cat.onchange=()=>{p.category=cat.selectedIndex;change()}
 }
 const row=el('div',a);row.className='actions'
 function button(name,fn){const b=el('button',row,name);b.onclick=fn;return b}
 if(!tab&&i>=5)button('В центр',()=>move(id,2-i))
 if(tab&&i)button('В начало',()=>move(id,-i))
 if(tab&&!data.deck.includes(id))button('В карусель',()=>{
  data.deck.push(id);change();render()
 })
 button('Заменить',()=>picker(p))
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
 document.querySelectorAll('nav button').forEach(b=>{const i=Number(b.dataset.tab);b.classList.toggle('active',i===tab);b.onclick=()=>{tab=i;render()}})
 $('#fields').replaceChildren();$('#tiles').replaceChildren();$('#msg').textContent=''
 $('#sort').hidden=$('#add').hidden=tab===2
 $('h1').textContent=['Карусель','Галерея портфолио','Тексты и контакты'][tab]
 $('#add').textContent=tab?'Загрузить фото в галерею':'Загрузить фото в карусель'
 $('#hint').textContent=[
  'Веер фото на первом экране сайта. Сначала видны первые пять кадров, третий — в центре. Остальные появляются при перемешивании.',
  'Сетка работ под обложкой в разделе «'+data.text[9]+'». Здесь вы задаёте порядок фото и категории для фильтров. В карусель снимки попадают только по кнопке «В карусель».',
  'Здесь вы меняете подписи на обложке, меню и заголовки галереи, а также рассказ о себе и контакты внизу сайта.'
 ][tab]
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
const api='https://kesha-photo-data-183.urbangrouse8.chatgpt.site'
let session='',version=''
const photoURL=id=>id.length>30?api+'/photo/'+id:'../'+id
async function request(path,payload){
 const binary=payload instanceof Blob
 const headers={}
 if(session)headers.Authorization='Bearer '+session
 if(payload)headers['Content-Type']=binary?'image/jpeg':'application/json'
 const r=await fetch(api+path,{method:payload?'POST':'GET',headers,body:binary?payload:JSON.stringify(payload),cache:'no-store',redirect:'error'})
 if(!r.ok){
  if(r.status===401&&path!=='/login'){
   session=''
   $('#auth').showModal()
   $('#error').textContent='Сеанс завершён. Войдите снова и повторите публикацию.'
  }
  throw Error(({401:'Проверьте логин и пароль.',409:'Сайт уже изменился. Откройте свежую версию в другой вкладке и сравните правки.',429:'Слишком много попыток. Попробуйте через 10 минут.',413:'Файл слишком большой.'})[r.status]||'Не удалось выполнить запрос. Попробуйте ещё раз.')
 }
 return r.json()
}
$('#auth').oncancel=e=>e.preventDefault()
$('#auth').showModal()
$('#login').onsubmit=async e=>{
 e.preventDefault();$('#send').disabled=true;$('#error').textContent='Проверяем…'
 try{
  const result=await request('/login',Object.fromEntries(new FormData(e.target)))
  session=result.token
  if(!base){
   const state=await request('/data')
   version=state.version
   base=state.data||await fetch('../portfolio.json',{cache:'no-store'}).then(r=>r.json())
   reset()
  }
  e.target.reset();$('#auth').close();$('main').inert=false
 }catch(e){$('#error').textContent=e.message}
 finally{$('#send').disabled=false}
}
$('#logout').onclick=async()=>{
 if(dirty&&!confirm('Выйти без сохранения правок?'))return
 dirty=false
 try{await request('/logout',{})}finally{location.reload()}
}
$('#publish').onclick=async()=>{
 if(!valid()||!confirm('Опубликовать изменения на сайте?'))return
 busy=true;$('main').inert=true;$('header').inert=true
 $('#publish').textContent='Публикуем…'
 try{
  const next=structuredClone(data)
  for(const p of next.photos){
   const u=uploads.get(p.src)
   if(!u)continue
   if(!u.remote)u.remote=(await request('/photo',u.blob)).src
   next.deck=next.deck.map(id=>id===p.src?u.remote:id)
   p.src=u.remote
  }
  const state=await request('/save',{version,data:next})
  version=state.version;base=next;reset()
  $('#msg').textContent='Изменения опубликованы. '
  const link=el('a',$('#msg'),'Открыть сайт');link.href='../';link.target='_blank'
 }catch(e){$('#msg').textContent=e.message;if(session)alert(e.message)}
 finally{busy=false;$('main').inert=false;$('header').inert=false;$('#publish').textContent='Опубликовать'}
}

const tiles=$('#tiles')
$('#sort').onclick=()=>{
 const compact=tiles.classList.toggle('compact')
 $('#sort').setAttribute('aria-pressed',String(compact))
 $('#sort').textContent=compact?'Подробный вид':'Компактный вид'
}
let dragging=false
function beginDrag(e,shot,img,id,from){
 if(dragging||!e.isPrimary||e.button!==0)return
 if(e.pointerType==='touch'&&!tiles.classList.contains('compact')&&!e.target.closest('.grip'))return
 e.preventDefault()
 dragging=true
 const pid=e.pointerId,source=shot.parentElement
 shot.setPointerCapture(pid)
 let x=e.clientX,y=e.clientY,ghost,target,frame
 function update(){
  const top=$('header').getBoundingClientRect().bottom
  const speed=y<top+60?-Math.min(18,(top+60-y)/3):Math.min(18,Math.max(0,(y-innerHeight+75)/3))
  if(speed)window.scrollBy(0,speed)
  const hit=document.elementFromPoint(x,y)?.closest('#tiles article')
  if(target!==hit){
   target?.classList.remove('target')
   target=hit
   if(target!==source)target?.classList.add('target')
  }
 }
 function tick(){update();frame=requestAnimationFrame(tick)}
 function track(ev){
  if(ev.pointerId!==pid)return
  x=ev.clientX;y=ev.clientY
  if(!ghost){
   if(Math.hypot(x-e.clientX,y-e.clientY)<5)return
   ghost=img.cloneNode();ghost.loading='eager';ghost.className='floatPhoto'
   document.body.append(ghost);document.body.classList.add('dragging')
   source.classList.add('source');tick()
  }
  ghost.style.left=x+'px';ghost.style.top=y+'px'
 }
 function finish(ev){
  if(ev.pointerId!==undefined&&ev.pointerId!==pid)return
  if(ev.type==='pointerup'&&ghost){x=ev.clientX;y=ev.clientY;update()}
  cancelAnimationFrame(frame)
  const to=Array.from(tiles.children).indexOf(target)
  shot.onpointermove=shot.onpointerup=shot.onpointercancel=shot.onlostpointercapture=null
  window.removeEventListener('keydown',escape)
  window.removeEventListener('blur',finish)
  if(shot.hasPointerCapture(pid))shot.releasePointerCapture(pid)
  ghost?.remove();source.classList.remove('source');target?.classList.remove('target')
  document.body.classList.remove('dragging');dragging=false
  if(ev.type==='pointerup'&&to>=0&&to!==from)move(id,to-from)
 }
 function escape(ev){if(ev.key==='Escape')finish(ev)}
 shot.onpointermove=track
 shot.onpointerup=shot.onpointercancel=shot.onlostpointercapture=finish
 window.addEventListener('keydown',escape)
 window.addEventListener('blur',finish)
}
