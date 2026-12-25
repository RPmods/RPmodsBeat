/* The balances remain owned by the game profile. This panel explains and exposes its exchange. */
(()=>{'use strict';
 const d=document,labels={BC:'Beat Coins',BCR:'Beat Crystals',ES:'Echo Shards'};
 const dialog=d.createElement('dialog');dialog.id='rpbCurrencyGuide';dialog.className='rpb-currency-guide';
 dialog.innerHTML='<form method="dialog"><button class="secondary" aria-label="Cerrar">Cerrar</button></form><h2>Tus monedas</h2><div class="rpb-currency-details"><article><img src="dev/alpha035/assets/beat-coin.png" alt=""><h3>BC · Beat Coins</h3><p>Se ganan jugando y completando misiones. Compra cosméticos en la tienda o convierte 40 BC en 1 BCR.</p></article><article><img src="dev/alpha035/assets/beat-crystal.png" alt=""><h3>BCR · Beat Crystals</h3><p>Son los cristales de invocación. Una recompensa cuesta 1 BCR y diez recompensas cuestan 10 BCR.</p></article><article><img src="dev/alpha035/assets/echo-shards.png" alt=""><h3>ES · Echo Shards</h3><p>Puedes ganar 2 o 5 ES directamente. Los duplicados también dan fragmentos. Raro +1, épico +3, legendario +8 y exótico +20 ES.</p><p>Canjea 10 ES por 1 BCR. Por ejemplo, con 36 ES puedes hacer tres canjes y conservar 6 ES.</p></article></div><button type="button" class="primary" id="rpbExchangeShards">Canjear 10 ES por 1 BCR</button><p id="rpbExchangeStatus" role="status"></p>';
 d.body.append(dialog);
 const open=()=>{if(!dialog.open){out.textContent=count()+' canjes disponibles';dialog.showModal()}};
 const help=d.createElement('button');help.type='button';help.className='secondary rpb-currency-help';help.textContent='Monedas y canje';help.onclick=open;
 d.querySelector('#gacha .gacha-console')?.append(help);
 const shards=d.getElementById('rpbShardBalance')?.closest('.wallet');
 if(shards){shards.removeAttribute('data-page');shards.onclick=event=>{event.stopImmediatePropagation();open()};shards.setAttribute('aria-label','Echo Shards · ayuda y canje');}
 for(const [id,key] of [['walletCount','BC'],['rpbCrystalBalance','BCR'],['rpbShardBalance','ES']]){
  const button=d.getElementById(id)?.closest('.wallet');if(button)button.title=key+' · '+labels[key]+(key==='ES'?' · 10 ES = 1 BCR':'');
 }

 const exchange=d.getElementById('rpbExchangeShards'),out=d.getElementById('rpbExchangeStatus');
 function count(){
  const n=Math.floor((Number(window.CBGame?.profile()?.rpbGacha?.shards)||0)/10);
  exchange.disabled=n<1;
  exchange.textContent=n?'Canjear 10 ES por 1 BCR':'Faltan '+(10-(Number(window.CBGame?.profile()?.rpbGacha?.shards)||0))+' ES para un giro';
  exchange.title=n+' canjes disponibles';
  return n;
 }
 dialog.addEventListener('close',()=>{out.textContent=''});
 exchange.onclick=async()=>{
  if(exchange.disabled)return;
  const before=window.CBGame.profile();
  window.RPBCollection.exchangeShards();
  const after=window.CBGame.profile();
  if(after.tickets!==before.tickets+1){
   out.textContent=d.getElementById('gachaStatus').textContent||'Espera a que termine la operación.';
   return;
  }
  exchange.disabled=true;out.textContent='Guardando canje…';
  const ok=await (window.RPBAccountProfile?.settled?.()??true);
  const remaining=count();
  out.textContent=ok?'−10 ES · +1 BCR · '+remaining+' canjes disponibles':'Canje pendiente. Comprueba la sincronización de Mi cuenta.';
 };
})();
