// Tela Playlists: lista de playlists, músicas de cada uma, coleção recente e nome do perfil.
'use strict';
const collectionPost=body=>PopReportAPI.request('/api/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
let collectionVersion=0;
let recentVersion=0;
async function loadRecent(){
  const version=++recentVersion;
  try{
    const songs=await api('/api/lista');
    if(version!==recentVersion)return;
    $('#recentSongs').innerHTML=songs.slice(0,4).map((x,i)=>row(libraryItem(x),i)).join('');
    $('#recentCollection').hidden=!songs.length;
  }catch{$('#recentCollection').hidden=true;}
}
async function loadLibrary() {
  const version=++collectionVersion;
  const status=(text,error=false)=>{ $('#libraryStatus').textContent=text; $('#libraryStatus').classList.toggle('error',error); };
  status('Carregando sua coleção…');
  try {
    const [songs,collection]=await Promise.all([api('/api/lista'),api('/api/collection')]);
    if(version!==collectionVersion)return;
    $('#displayName').value=collection.profile.name;
    let sel=collection.playlists.some(p=>String(p.id)===String(history.state?.playlistId))?String(history.state.playlistId):'';
    function open(id){
      sel=id;
      if(history.state?.screen==='library'){const next={...history.state,playlistId:id};history.replaceState(next,'',stateUrl(next));}
      render();window.scrollTo({top:0});
    }
    function render(){
      const playlist=collection.playlists.find(p=>String(p.id)===sel);
      $('#playlistBack').hidden=!playlist;
      $('#playlistDelete').hidden=!playlist;
      $('#playlistEdit').hidden=!playlist;
      $('#playlistEditForm').hidden=true;
      $('#playlistActions').hidden=!playlist;
      if(!playlist){
        $('#collectionTitle').textContent='Suas playlists';
        $('#playlistSummary').textContent='';
        $('#library').innerHTML=collection.playlists.length?`<div class="grid playlist-grid">${collection.playlists.map(p=>{
          const first=p.songIds.map(id=>songs.find(s=>String(s.id)===String(id))).find(s=>s?.image);
          const cover=first?.image?`<img class="cover" src="${esc(safeUrl(first.image))}" alt="" loading="lazy">`:`<div class="cover playlist-empty" aria-hidden="true">♪</div>`;
          return `<button type="button" class="card playlist-card" data-open="${esc(p.id)}">${cover}<h3>${esc(p.name)}</h3><p>${p.songIds.length} música${p.songIds.length===1?'':'s'}${p.totalArtists?` · ${p.totalArtists} artista${p.totalArtists===1?'':'s'}`:''}${p.durationMs?` · ${Math.max(1,Math.round(p.durationMs/60000))} min`:''}</p></button>`;}).join('')}</div>`:'';
        status(collection.playlists.length?'':'Você ainda não tem playlists. Toque em + Nova playlist.');
        return;
      }
      const selected=playlist.songIds.map(id=>songs.find(s=>String(s.id)===String(id))).filter(Boolean);
      $('#playlistSummary').textContent=playlist.description || '';
      $('#collectionTitle').textContent=playlist.name;
      $('#library').innerHTML=`<div class="tracks">${selected.map((x,i)=>row(libraryItem(x),i).replace(/<\/article>$/,`<button type="button" class="pill small" data-remove="${esc(x.id)}" aria-label="Remover ${esc(x.track)} da playlist">Remover</button></article>`)).join('')}</div>`;
      status(selected.length?`${selected.length} música${selected.length===1?'':'s'}.`:'Esta playlist ainda não tem músicas. Toque em + Adicionar mais músicas.');
    }
    $('#library').onclick=async ev=>{
      const rm=ev.target.closest('[data-remove]');
      if(rm){
        rm.disabled=true;
        try{await collectionPost({action:'removeTrack',playlistId:sel,trackId:rm.dataset.remove});await loadLibrary();}
        catch(e){rm.disabled=false;status(e.message,true);}
        return;
      }
      const card=ev.target.closest('[data-open]');if(card)open(card.dataset.open);
    };
    $('#playlistDelete').onclick=async()=>{
      const playlist=collection.playlists.find(p=>String(p.id)===sel);
      if(!playlist||!confirm(`Apagar a playlist “${playlist.name}”?`))return;
      try{
        await collectionPost({action:'deletePlaylist',playlistId:playlist.id});
        const next={...history.state,playlistId:''};history.replaceState(next,'',stateUrl(next));
        await loadLibrary();
      }catch(e){status(e.message,true);}
    };
    const plKeys=()=>{const p=collection.playlists.find(q=>String(q.id)===sel);return (p?p.songIds:[]).map(id=>songs.find(s=>String(s.id)===String(id))).filter(Boolean).map(x=>remember(libraryItem(x)));};
    $('#plPlayAll').onclick=()=>window.PopReportPlayer?.tocarLista(plKeys(),false);
    $('#plShuffle').onclick=()=>window.PopReportPlayer?.tocarLista(plKeys(),true);
    $('#plAddMore').onclick=()=>{window.PopReportPending=sel;};
    $('#playlistBack').onclick=()=>open('');
    // Editar nome e descrição (UPDATE no banco ou no navegador).
    $('#playlistEdit').onclick=()=>{
      const playlist=collection.playlists.find(p=>String(p.id)===sel);if(!playlist)return;
      const form=$('#playlistEditForm');
      $('#plEditName').value=playlist.name;$('#plEditDesc').value=playlist.description||'';$('#plEditMsg').textContent='';$('#plEditMsg').className='form-message';
      form.hidden=false;$('#plEditName').focus();
    };
    $('#plEditCancel').onclick=()=>{$('#playlistEditForm').hidden=true;};
    $('#plEditName').oninput=()=>{$('#plEditMsg').textContent='';};
    $('#playlistEditForm').onsubmit=async e=>{
      e.preventDefault();
      const name=$('#plEditName').value.trim(),description=$('#plEditDesc').value.trim(),msg=$('#plEditMsg'),button=e.currentTarget.querySelector('.primary');
      if(!name){msg.className='form-message error';msg.textContent='Dê um nome para a playlist.';$('#plEditName').focus();return;}
      button.disabled=true;msg.className='form-message';msg.textContent='Salvando…';
      try{await collectionPost({action:'updatePlaylist',playlistId:sel,name,description});await loadLibrary();}
      catch(err){msg.className='form-message error';msg.textContent=err.message;}
      finally{button.disabled=false;}
    };
    render();
  }catch(e){if(version===collectionVersion)status(e.message,true);}
}
async function collectionSubmit(form,message,body){
  const button=form.querySelector('button');button.disabled=true;message.textContent='Salvando…';
  try{await PopReportAPI.request('/api/collection',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});message.textContent='Salvo!';await loadLibrary();}
  catch(e){message.textContent=e.message;}
  finally{button.disabled=false;}
}
$('#profileForm').onsubmit=e=>{e.preventDefault();collectionSubmit(e.currentTarget,$('#profileMessage'),{action:'profile',name:$('#displayName').value.trim()});};

