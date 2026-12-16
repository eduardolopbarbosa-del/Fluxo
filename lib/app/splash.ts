// Abertura do app: aparece na hora (primeiro pedaço da resposta) enquanto os dados carregam.
export const SPLASH = `<div id="splash" aria-hidden="true"><div class="sp-logo"><svg width="46" height="46" viewBox="0 0 24 24" fill="none"><path class="sp-path" d="M4 16c3-6 6 2 9-4s5-2 7-6" stroke="#fff" stroke-width="2.6" stroke-linecap="round" pathLength="1"/></svg></div><div class="sp-name">Fluxo</div></div>
<style>
#splash{position:fixed;inset:0;z-index:9999;background:#0B0D12;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;transition:opacity .45s ease,visibility .45s;font-family:Manrope,system-ui,-apple-system,sans-serif}
#splash.out{opacity:0;visibility:hidden}
#splash .sp-logo{width:92px;height:92px;border-radius:26px;background:#3D6BFF;display:grid;place-items:center;box-shadow:0 0 0 0 rgba(61,107,255,.45),0 18px 50px rgba(61,107,255,.35);animation:spIn .6s cubic-bezier(.2,1.3,.4,1) both,spGlow 1.8s ease-in-out .6s infinite}
#splash .sp-path{stroke-dasharray:1;stroke-dashoffset:1;animation:spDraw .9s cubic-bezier(.6,0,.2,1) .25s both}
#splash .sp-name{color:#F2F4F8;font-size:26px;font-weight:800;letter-spacing:-.02em;opacity:0;animation:spText .5s ease-out .55s forwards}
#splash.out .sp-logo{transform:scale(1.08);transition:transform .45s ease}
@keyframes spIn{from{opacity:0;transform:scale(.6)}}
@keyframes spDraw{0%{opacity:0;stroke-dashoffset:1}1%{opacity:1}100%{opacity:1;stroke-dashoffset:0}}
@keyframes spText{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
@keyframes spGlow{0%,100%{box-shadow:0 0 0 0 rgba(61,107,255,.35),0 18px 50px rgba(61,107,255,.35)}50%{box-shadow:0 0 0 14px rgba(61,107,255,0),0 18px 50px rgba(61,107,255,.5)}}
@media(prefers-reduced-motion:reduce){#splash *{animation:none!important}#splash .sp-path{stroke-dashoffset:0}#splash .sp-name{opacity:1}}
</style>
<script>window.__splashT=performance.now()</script>`;

// Tira a abertura depois que o app desenhou (mínimo de ~1,1 s para a animação aparecer inteira).
export const SPLASH_OUT = `<script>(function(){var s=document.getElementById('splash');if(!s)return;var w=Math.max(0,1100-(performance.now()-(window.__splashT||0)));setTimeout(function(){s.classList.add('out');setTimeout(function(){s.remove()},500)},w)})()</script>`;
