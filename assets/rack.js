(() => {
  const pads=document.querySelector('.sampler'), tape=document.querySelector('.listening');
  const switches=[...document.querySelectorAll('[data-rack]')];
  function load(which) {
    const listening=which==='listen';
    if(listening) document.dispatchEvent(new Event('pads-stop'));
    else document.querySelector('#stop').click();
    pads.hidden=listening; tape.hidden=!listening;
    if(!listening) document.dispatchEvent(new Event('pads-visible'));
    switches.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.rack===which)));
    const active=listening?tape:pads;
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)active.animate?.([{opacity:.4,transform:'translateY(14px) rotate(1deg)'},{opacity:1,transform:'none'}],{duration:310,easing:'ease-out'});
  }
  switches.forEach(b=>b.addEventListener('click',()=>{load(b.dataset.rack);if(b.classList.contains('inklink'))document.querySelector('.room').scrollIntoView({block:'start'})}));
  document.addEventListener('pads-play',()=>{if(!document.getElementById('drum').paused)document.querySelector('#stop').click()});
  const deepLink=()=>{if(location.hash==='#listen'){load('listen');document.querySelector('.room').scrollIntoView({block:'start'})}};
  window.addEventListener('hashchange',deepLink);
  deepLink();
})();
