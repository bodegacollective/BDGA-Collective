/* Bodega Collective · intro de tarjetas (wallet) de la portada (antes dentro de index.html). */
/* Intro wallet stack: each navbar section is a card. Images go in WALLET[i].img later. */
(function(){
  var I=document.getElementById("intro");if(!I)return;
  var ARW='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
  var WALLET=[
    {k:"shop",t:"Shop",big:"Shop Now",sub:"Music · Film · Merch",nav:"shopnow",f:[["Section","Shop"],["Index","01"],["Type","Store"],["Access","Open"]],img:"img/tool-tee.jpg",pos:"50% 38%",
     g:"linear-gradient(155deg,#2a3f9a 0%,#121c55 45%,#060a1c 100%)",pat:"repeating-linear-gradient(115deg,rgba(255,255,255,.07) 0 2px,transparent 2px 16px)"},
    {k:"gallery",t:"Gallery",big:"Gallery",sub:"Collections",nav:"colllink",f:[["Section","Gallery"],["Index","02"],["Type","Photo"],["Access","Open"]],img:"img/r1-20.jpg",pos:"50% 62%",
     g:"linear-gradient(155deg,#b2512a 0%,#6b2410 50%,#1c0805 100%)",pat:"radial-gradient(circle at 72% 125%,rgba(255,196,140,.75),transparent 58%),radial-gradient(circle at 20% -20%,rgba(255,255,255,.25),transparent 50%)"},
    {k:"interactive",t:"Interactive",big:"Interactive",sub:"Tools & apps",nav:"intlink",f:[["Section","Tools"],["Index","03"],["Type","Apps"],["Access","Open"]],img:"img/tool-sampler.jpg",pos:"50% 42%",
     g:"linear-gradient(155deg,#5a2bc4 0%,#8d1f7c 50%,#14051f 100%)",pat:"conic-gradient(from 210deg at 70% 40%,rgba(0,255,220,.35),transparent 25%,rgba(255,0,180,.35) 50%,transparent 75%)"},
    {k:"events",t:"Events",big:"Events",sub:"Live & on the calendar",nav:"evlink",f:[["Section","Events"],["Index","04"],["Type","Calendar"],["Access","Open"]],img:"img/r2-12.jpg",pos:"50% 40%",
     g:"linear-gradient(155deg,#d36b12 0%,#7a2d06 50%,#1d0a02 100%)",pat:"repeating-radial-gradient(circle at 50% 140%,rgba(255,230,180,.22) 0 3px,transparent 3px 22px)"},
    {k:"collective",t:"Collective",big:"Collective",sub:"Who we are",nav:"aboutlink",f:[["Section","About"],["Index","05"],["Type","People"],["Access","Open"]],img:"img/r2-38.jpg",pos:"50% 45%",
     g:"linear-gradient(155deg,#3c4f45 0%,#16211c 50%,#050806 100%)",pat:"linear-gradient(rgba(255,255,255,.07) 1px,transparent 1px) 0 0/18px 18px,linear-gradient(90deg,rgba(255,255,255,.07) 1px,transparent 1px) 0 0/18px 18px"}
  ];
  var downAt=0,dealing=false,n=WALLET.length,sel=-1,hov=-1,cw=380,ch=243,strip=45,stubH=180;
  var fx=document.createElement("canvas");fx.id="wfx";fx.setAttribute("aria-hidden","true");I.insertBefore(fx,I.firstChild);
  var wl=document.createElement("div");wl.className="wl";wl.id="wallet";wl.setAttribute("role","list");wl.setAttribute("aria-label","Sections");
  var inner=document.createElement("div");inner.className="wl-in";wl.appendChild(inner);
  var hint=document.createElement("div");hint.className="whint";hint.textContent="Choose a card";
  var skip=document.createElement("button");skip.className="wskip";skip.type="button";skip.textContent="Skip";
  I.appendChild(wl);I.appendChild(hint);I.appendChild(skip);
  function hash(s){var h=2166136261;for(var i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
  function bars(s){var h=hash(s),o="";for(var i=0;i<54;i++){h=Math.imul(h^(h>>>15),2246822507)>>>0;var w=1+(h%3),gap=1+((h>>>4)%3);o+='<i style="width:'+w+'px;margin-right:'+gap+'px;transition-delay:'+(220+i*7)+'ms"></i>'}return o}
  var cards=WALLET.map(function(c,i){
    var b=document.createElement("button");b.type="button";b.className="wc";b.setAttribute("role","listitem");b.setAttribute("aria-label",c.big);
    b.style.setProperty("--g",c.g);b.style.setProperty("--pat",c.pat);b.style.setProperty("--i",i);b.style.zIndex=10+i;
    if(c.img){b.style.setProperty("--img","url(/"+c.img.replace(/^\//,"")+")");b.style.setProperty("--ipos",c.pos||"50% 50%");b.classList.add("hasimg")}
    b.innerHTML='<div class="cimg"></div><div class="ch"><span>'+c.t+'</span><i>0'+(i+1)+' / 0'+n+'</i></div><div class="tick"></div><div class="cb"><div><b>'+c.big+'</b><small>'+c.sub+'</small></div><i>BC '+(2400+i*137)+'</i></div>';
    b.addEventListener("pointerdown",function(e){if(e.button!==0||dealing)return;downAt=Date.now();act(i)});
    b.addEventListener("click",function(){if(Date.now()-downAt<900||dealing)return;act(i)});
    b.addEventListener("pointerenter",function(e){if(e.pointerType==="mouse"&&sel<0&&!dealing&&hov!==i){hov=i;lay()}});
    b.addEventListener("pointerleave",function(e){if(e.pointerType==="mouse"&&hov===i){hov=-1;lay()}});
    b.addEventListener("focus",function(){var kb=false;try{kb=b.matches(":focus-visible")}catch(x){}if(kb&&sel<0&&!dealing){hov=i;lay()}});
    b.addEventListener("blur",function(){if(hov===i){hov=-1;lay()}});
    inner.appendChild(b);return b});
  var stub=document.createElement("div");stub.className="ws";inner.appendChild(stub);
  function fill(i){var c=WALLET[i];
    stub.innerHTML='<div class="f">'+c.f.map(function(f,j){return'<div style="transition-delay:'+(160+j*55)+'ms"><span>'+f[0]+'</span><b>'+f[1]+'</b></div>'}).join("")+'</div><div class="bc">'+bars(c.k)+'</div><div class="code">BC-'+(2400+i*137)+'-'+c.k.slice(0,3).toUpperCase()+'-0'+(i+1)+'</div><button type="button" class="go">Enter '+c.t+ARW+'</button>';
    stub.querySelector(".go").onclick=function(e){e.stopPropagation();go(i)}}
  function measure(){cw=wl.clientWidth||380;ch=cw*.64;strip=cw*.118;stub.style.visibility="hidden";if(!stub.innerHTML)fill(0);stubH=stub.offsetHeight||180;stub.style.visibility=""}
  function lay(){
    var stackH=(n-1)*strip+ch+strip*.6,openH=ch-10+stubH+18+(n-2)*7+strip;wl.style.setProperty("--wh",Math.max(stackH,openH)+"px");
    var top0=Math.max(0,(Math.max(stackH,openH)-(sel<0?stackH:openH))/2);
    cards.forEach(function(b,i){var y,s=1,br=1,d=0,sat=1,clip=0;
      if(sel<0){y=i*strip;if(i===hov)y-=10;d=0;b.style.zIndex=10+i;b.classList.remove("sel")}
      else if(i===sel){y=0;d=0;b.style.zIndex=60;b.classList.add("sel")}
      else{var k=i<sel?i:i-1;y=ch-10+stubH+18+k*7;s=.9+k*.014;br=.38+k*.11;sat=.7;d=60+Math.abs(i-sel)*35;b.style.zIndex=20+k;b.classList.remove("sel");clip=ch-strip-(n-2-k)*7}
      b.style.setProperty("--y",(y+top0)+"px");b.style.setProperty("--s",s);b.style.setProperty("--b",br);b.style.setProperty("--sat",sat);b.style.setProperty("--d",d+"ms");b.style.setProperty("--clip",Math.max(0,clip)+"px");
      b.setAttribute("aria-expanded",i===sel);b.tabIndex=(sel<0||i===sel)?0:-1});
    stub.style.setProperty("--sy",(ch-10+top0)+"px");
  }
  function act(i){if(sel>=0)close();else open(i)}
  function open(i){fill(i);measure();sel=i;hov=-1;wl.classList.add("open");lay();try{cards[i].focus({preventScroll:true})}catch(e){}}
  function close(){var was=sel;sel=-1;wl.classList.remove("open");lay();if(was>=0)try{cards[was].focus({preventScroll:true})}catch(e){}}
  function go(i){var c=WALLET[i];wl.classList.add("leave");if(window.introEnter)window.introEnter();if(c.nav){var el=document.getElementById(c.nav);if(el)setTimeout(function(){el.click()},40)}}
  skip.onclick=function(){if(window.introEnter)window.introEnter()};
  wl.addEventListener("keydown",function(e){var f=cards.indexOf(document.activeElement);
    if(e.key==="Escape"&&sel>=0){e.preventDefault();close()}
    else if((e.key==="ArrowDown"||e.key==="ArrowUp")&&sel<0&&f>=0){e.preventDefault();var t=(f+(e.key==="ArrowDown"?1:-1)+n)%n;cards[t].focus()}
    else if(e.key==="Enter"&&sel>=0&&f===sel){e.preventDefault();go(sel)}});
  /* 3D float + pointer tilt */
  var tx=0,ty=0,cx=0,cy=0,run=false,t0=0;
  I.addEventListener("pointermove",function(e){tx=(e.clientY/innerHeight-.5)*-6;ty=(e.clientX/innerWidth-.5)*7});
  /* subtle background: slow drifting light + film grain */
  var g=fx.getContext("2d"),grain=document.createElement("canvas");grain.width=grain.height=160;
  (function(){var gx=grain.getContext("2d"),d=gx.createImageData(160,160);for(var i=0;i<d.data.length;i+=4){var v=Math.random()*255;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=7}gx.putImageData(d,0,0)})();
  var pat=null;
  function frame(ts){if(!run)return;requestAnimationFrame(frame);if(!t0)t0=ts;var t=(ts-t0)/1000;
    cx+=(tx-cx)*.05;cy+=(ty-cy)*.05;inner.style.transform="perspective(1400px) translateY("+(Math.sin(t*.9)*4).toFixed(2)+"px) rotateX("+cx.toFixed(2)+"deg) rotateY("+cy.toFixed(2)+"deg)";
    if(Math.floor(ts/50)%2)return;
    var W=fx.width=innerWidth,H=fx.height=innerHeight;g.fillStyle="#000";g.fillRect(0,0,W,H);
    var blobs=[[.5+Math.sin(t*.07)*.22,.42+Math.cos(t*.05)*.12,.55,"rgba(255,255,255,0.035)"],[.3+Math.cos(t*.04)*.2,.7+Math.sin(t*.06)*.1,.45,"rgba(120,140,255,0.025)"],[.72+Math.sin(t*.05+2)*.18,.25+Math.cos(t*.045)*.1,.4,"rgba(255,150,90,0.02)"]];
    blobs.forEach(function(b){var r=Math.max(W,H)*b[2],gr=g.createRadialGradient(b[0]*W,b[1]*H,0,b[0]*W,b[1]*H,r);gr.addColorStop(0,b[3]);gr.addColorStop(1,"rgba(0,0,0,0)");g.fillStyle=gr;g.fillRect(0,0,W,H)});
    if(!pat)pat=g.createPattern(grain,"repeat");g.save();g.translate(Math.random()*160,Math.random()*160);g.fillStyle=g.createPattern(grain,"repeat");g.fillRect(-160,-160,W+320,H+320);g.restore()}
  var dealT=[];
  function start(){dealT.forEach(clearTimeout);dealT=[];measure();sel=-1;hov=-1;wl.classList.remove("open","leave");lay();
    dealing=true;wl.classList.add("dealing");
    var fin=cards.map(function(b){return b.style.getPropertyValue("--y")}),off=innerHeight*.8+ch;
    cards.forEach(function(b,i){b.classList.remove("lit");b.style.transition="none";b.style.setProperty("--y",(parseFloat(fin[i])+off)+"px");b.style.setProperty("--rx","-32deg");b.style.setProperty("--s",.94)});
    void wl.offsetWidth;
    dealT.push(setTimeout(function(){cards.forEach(function(b,i){var dl=i*120;
      b.style.transition="transform 1.15s cubic-bezier(.15,1.05,.3,1) "+dl+"ms,filter .6s ease,clip-path .6s ease";
      b.style.setProperty("--y",fin[i]);b.style.setProperty("--rx","0deg");b.style.setProperty("--s",1);
      dealT.push(setTimeout(function(){b.classList.add("lit")},dl+650));
      dealT.push(setTimeout(function(){b.classList.remove("lit")},dl+1900))});
      dealT.push(setTimeout(function(){cards.forEach(function(b){b.style.transition=""});dealing=false;wl.classList.remove("dealing")},120*(n-1)+1200))},450));
    if(!run){run=true;t0=0;requestAnimationFrame(frame)}}
  function stop(){run=false}
  /* Collective text first, then the cards */
  var man=document.createElement("p");man.className="wman";man.setAttribute("aria-live","polite");I.appendChild(man);
  var manT=[];
  function manText(){var es=(typeof lang!=="undefined"&&lang==="es");
    return es?["Nº 001 — Sobre Bodega","Bodega Collective es una plataforma que reúne el trabajo de músicos, cineastas y diseñadores independientes. Cada disco, película y prenda de aquí está hecha por las personas que la venden."]
             :["Nº 001 — About Bodega","Bodega Collective is a platform that brings together the work of independent musicians, filmmakers and designers. Every record, film and piece of clothing here is made by the people who sell it."]}
  function manClear(){manT.forEach(clearTimeout);manT=[]}
  function manDone(){if(!I.classList.contains("man"))return;manClear();man.classList.add("gone");man.querySelectorAll(".w").forEach(function(w){w.classList.add("lit")});
    manT.push(setTimeout(function(){I.classList.remove("man");start()},650))}
  function manPlay(){manClear();var tx=manText(),red=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    man.classList.remove("gone");
    man.innerHTML='<small>'+tx[0]+'</small>'+tx[1].split(" ").map(function(w){return '<span class="w">'+w.replace(/[&<>]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;"}[c]})+'</span>'}).join(" ");
    /* cursiva solo como acento: la frase final */
    var wa=man.querySelectorAll(".w"),acc=5;for(var k=Math.max(0,wa.length-acc);k<wa.length;k++)wa[k].classList.add("i");
    I.classList.add("man");
    var ws=man.querySelectorAll(".w"),step=red?0:85,lead=red?0:500;
    ws.forEach(function(w,i){manT.push(setTimeout(function(){w.classList.add("lit")},lead+i*step))});
    manT.push(setTimeout(manDone,lead+ws.length*step+(red?2200:1400)))}
  man.addEventListener("click",manDone);
  window.addEventListener("bcreveal",manPlay);
  window.addEventListener("bcreset",function(){manClear();I.classList.remove("man");man.classList.remove("gone");dealT.forEach(clearTimeout);dealT=[];sel=-1;hov=-1;dealing=false;wl.classList.remove("open","dealing")});
  window.addEventListener("bcenter",function(){manClear();stop()});
  window.addEventListener("resize",function(){if(I.style.display==="none")return;measure();lay()});
  measure();lay();if(I.classList.contains("on")&&I.style.display!=="none")manPlay();
})();
