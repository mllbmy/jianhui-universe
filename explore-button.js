export function bindExploreButton(){
 const button=document.querySelector('#enter-universe');
 const field=document.createElement('span');field.className='button-dust';field.setAttribute('aria-hidden','true');
 for(let i=0;i<28;i++){const star=document.createElement('i');star.style.setProperty('--x',`${(i*37)%100}%`);star.style.setProperty('--y',`${(i*61)%100}%`);star.style.setProperty('--delay',`${-i*.31}s`);star.style.setProperty('--life',`${2.4+(i%6)*.31}s`);field.append(star);}button.prepend(field);
 button.addEventListener('pointermove',event=>{const b=button.getBoundingClientRect(),x=(event.clientX-b.left)/b.width,y=(event.clientY-b.top)/b.height;button.style.setProperty('--mx',`${x*100}%`);button.style.setProperty('--my',`${y*100}%`);button.style.setProperty('--rx',`${(y-.5)*-9}deg`);button.style.setProperty('--ry',`${(x-.5)*12}deg`);});
 button.addEventListener('pointerleave',()=>{button.style.setProperty('--rx','0deg');button.style.setProperty('--ry','0deg');});
}
