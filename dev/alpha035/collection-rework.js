/* The balances remain owned by the game profile. This panel explains and exposes its exchange. */
(()=>{'use strict';
 const d=document,labels={BC:'Beat Coins',BCR:'Beat Crystals',ES:'Echo Shards'};
 const dialog=d.createElement('dialog');dialog.id='rpbCurrencyGuide';dialog.className='rpb-currency-guide';
 dialog.innerHTML='<form method="dialog"><button class="secondary" aria-label="Cerrar">Cerrar</button></form><h2>Tus monedas</h2><div class="rpb-currency-details"><article><img src="dev/alpha035/assets/beat-coin.png" alt=""><h3>BC · Beat Coins</h3><p>Se ganan jugando y completando misiones. Compra cosméticos en la tienda o convierte 40 BC en 1 BCR.</p></article><article><img src="dev/alpha035/assets/beat-crystal.png" alt=""><h3>BCR · Beat Crystals</h3><p>Son los cristales de invocación. Una recompensa cuesta 1 BCR y diez recompensas cuestan 10 BCR.</p></article><article><img src="dev/alpha035/assets/echo-shards.png" alt=""><h3>ES · Echo Shards</h3><p>Recibes fragmentos cuando una invocación repite un objeto. Raro +1, épico +3, legendario +8 y exótico +20 ES.</p><p>Canjea 10 ES por 1 BCR. Por ejemplo, con 36 ES puedes hacer tres canjes y conservar 6 ES.</p></article></div><button type="button" class="primary" id="rpbExchangeShards">Canjear 10 ES por 1 BCR</button><p id="rpbExchangeStatus" role="status"></p>';
 d.body.append(dialog);
 const open=()=>{if(!dialog.open)dialog.showModal()};
 const help=d.createElement('button');help.type='button';help.className='secondary rpb-currency-help';help.textContent='Monedas y canje';help.onclick=open;
 d.querySelector('#gacha .gacha-console')?.append(help);
 const shards=d.getElementById('rpbShardBalance')?.closest('.wallet');
 if(shards){shards.removeAttribute('data-page');shards.onclick=event=>{event.stopImmediatePropagation();open()};shards.setAttribute('aria-label','Echo Shards · ayuda y canje');}
 for(const [id,key] of [['walletCount','BC'],['rpbCrystalBalance','BCR'],['rpbShardBalance','ES']]){
  const button=d.getElementById(id)?.closest('.wallet');if(button)button.title=key+' · '+labels[key]+(key==='ES'?' · 10 ES = 1 BCR':'');
 }
 d.getElementById('rpbExchangeShards').onclick=()=>{
  const before=window.CBGame?.profile();window.RPBCollection?.exchangeShards();
  const after=window.CBGame?.profile();
  d.getElementById('rpbExchangeStatus').textContent=after?.tickets>before?.tickets?'Canje registrado · +1 BCR':d.getElementById('gachaStatus').textContent;
 };
})();
